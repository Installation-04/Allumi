import { beforeAll,afterAll,it,expect } from 'vitest';
import type pg from 'pg';
import { createProject,createProjectBudget,getProjectBudget,updateProjectBudget,updateProjectBudgetTime,setProjectArchived,projectBudgetValuation,projectBudgetValueCsv } from '@/modules/projects';
import { createTimeEntry } from '@/modules/time';
import { todayIso } from '@/modules/ledger';
import { owner } from './helpers';
import { W,seedWorld,appClient,inContext,asOwnerA,sqlstate } from './world';
let db:pg.Client,app:pg.Client;
const a={companyId:W.companyA,userId:W.userOwnerA},b={companyId:W.companyB,userId:W.userOwnerB},reader={...a,userId:W.userReader},writer={...a,userId:W.userAccountant};
const input={name:'Plan tarif',from:'2026-03-01',to:'2026-03-31',revenueCents:10000n,expenseCents:5000n};
const targets={billableMinutes:180n,nonBillableMinutes:60n};
const project=(code:string)=>createProject(a,{code,name:code,description:''});
const snapshot=async()=>(await db.query('SELECT (SELECT jsonb_agg(e ORDER BY id) FROM journal_entry e) AS entries,(SELECT jsonb_agg(l ORDER BY id) FROM journal_line l) AS lines,(SELECT jsonb_agg(t ORDER BY id) FROM time_entry t) AS times,(SELECT jsonb_agg(s ORDER BY id) FROM sales_document s) AS sales,(SELECT jsonb_agg(c ORDER BY company_id) FROM contract_template c) AS contracts,(SELECT count(*) FROM budget)::text AS company_budgets')).rows;
beforeAll(async()=>{db=await owner();await seedWorld(db);app=await appClient();});afterAll(async()=>{await app?.end();await db?.end();});
it('keeps indicative value separate from posted revenue, excludes non-billable time and audits only planning edits',async()=>{
 const p=await project('VALUE117'),id=await createProjectBudget(a,p,input);
 for(const [minutes,usage]of [[150,'BILLABLE'],[999,'NON_BILLABLE']]as const)await createTimeEntry(a,{projectId:p,project:'',date:'2026-03-01',minutes,usage,person:'PRIVATE-PERSON',task:'PRIVATE-TASK',notes:'PRIVATE-NOTES'});
 const before=await snapshot();expect((await getProjectBudget(reader,p,id)).hourlyRateCents).toBeNull();await updateProjectBudgetTime(a,p,id,1,{...targets,hourlyRateCents:10000n});const r=await getProjectBudget(reader,p,id);
 expect(r).toMatchObject({hourlyRateCents:10000n,revenueTargetCents:10000n,expenseTargetCents:5000n,revenueCents:0n,expenseCents:0n,billableMinutes:150n,nonBillableMinutes:999n,revision:2});expect(projectBudgetValuation(r)).toEqual({plannedCents:30000n,actualCents:25000n,differenceCents:-5000n});
 expect(projectBudgetValueCsv(r,'en',k=>k)).not.toContain('PRIVATE');expect(await snapshot()).toEqual(before);expect((await db.query("SELECT count(*)::int AS n FROM audit_log WHERE entity_type='project_budget' AND entity_id=$1",[id])).rows[0].n).toBe(2);
});
it('rounds the aggregate once rather than pricing each entry, consistently with PostgreSQL rounding',async()=>{
 const p=await project('ROUND117'),id=await createProjectBudget(a,p,input);
 for(let i=0;i<2;i++)await createTimeEntry(a,{projectId:p,project:'',date:'2026-03-01',minutes:1,usage:'BILLABLE',person:'PRIVATE',task:'PRIVATE',notes:''});
 await updateProjectBudgetTime(a,p,id,1,{billableMinutes:1n,nonBillableMinutes:0n,hourlyRateCents:101n});const r=await getProjectBudget(reader,p,id);expect(r.billableMinutes).toBe(2n);expect(projectBudgetValuation(r)).toEqual({plannedCents:2n,actualCents:3n,differenceCents:1n});
 const sql=await db.query("SELECT round(sum(t.minutes)::numeric*b.hourly_rate_cents/60)::text AS amount FROM project_budget b JOIN time_entry t ON t.company_id=b.company_id AND t.project_id=b.project_id WHERE b.id=$1 AND t.usage='BILLABLE' AND t.work_date BETWEEN b.start_date AND b.end_date GROUP BY b.hourly_rate_cents",[id]);expect(sql.rows[0].amount).toBe('3');
});
it('preserves omitted rates and monetary targets while allowing zero and clearing an explicit rate',async()=>{
 const p=await project('KEEP117'),id=await createProjectBudget(a,p,input);await updateProjectBudgetTime(a,p,id,1,{...targets,hourlyRateCents:101n});await updateProjectBudgetTime(a,p,id,2,{...targets,billableMinutes:1n});await updateProjectBudget(a,p,id,3,{...input,name:'Plan revu'});
 expect((await getProjectBudget(reader,p,id)).hourlyRateCents).toBe(101n);await updateProjectBudgetTime(a,p,id,4,{...targets,hourlyRateCents:0n});let r=await getProjectBudget(reader,p,id);expect(projectBudgetValuation(r).actualCents).toBe(0n);
 await updateProjectBudgetTime(a,p,id,5,{...targets,hourlyRateCents:null});r=await getProjectBudget(reader,p,id);expect(projectBudgetValuation(r).actualCents).toBeNull();await expect(updateProjectBudgetTime(a,p,id,6,{...targets,hourlyRateCents:null})).rejects.toMatchObject({key:'projectBudget.noChange'});
});
it('shares revisions across rate, time and financial edits so stale decisions cannot overwrite current targets',async()=>{
 const p=await project('RACE117'),id=await createProjectBudget(a,p,input),outcomes=await Promise.allSettled([updateProjectBudgetTime(a,p,id,1,{...targets,hourlyRateCents:100n}),updateProjectBudget(a,p,id,1,{...input,name:'Plan concurrent'})]);expect(outcomes.filter(r=>r.status==='fulfilled')).toHaveLength(1);expect(outcomes.find(r=>r.status==='rejected')).toMatchObject({reason:{key:'projectBudget.stale'}});
 await expect(updateProjectBudgetTime(a,p,id,1,{...targets,hourlyRateCents:200n})).rejects.toMatchObject({key:'projectBudget.stale'});
});
it('enforces the rate bounds, shared guard and no-delete rule in SQL',async()=>{
 const p=await project('SQL117'),id=await createProjectBudget(a,p,input);
 for(const rate of [-1n,100000000000001n]){await expect(updateProjectBudgetTime(a,p,id,1,{...targets,hourlyRateCents:rate})).rejects.toMatchObject({key:'projectBudget.invalid'});expect(await sqlstate(()=>inContext(app,asOwnerA,()=>app.query('UPDATE project_budget SET hourly_rate_cents=$2,revision=revision+1 WHERE id=$1',[id,rate.toString()])))).toBe('23514');}
 expect(await sqlstate(()=>inContext(app,asOwnerA,()=>app.query('UPDATE project_budget SET hourly_rate_cents=1 WHERE id=$1',[id])))).toBe('AL004');await updateProjectBudgetTime(a,p,id,1,{...targets,hourlyRateCents:100000000000000n});expect((await getProjectBudget(reader,p,id)).hourlyRateCents).toBe(100000000000000n);
 expect(await sqlstate(()=>inContext(app,asOwnerA,()=>app.query('DELETE FROM project_budget WHERE id=$1',[id])))).toMatch(/42501|AL004/);
});
it('keeps Accounting modular and read-only capped, with tenant and project isolation',async()=>{
 const p=await project('ACCESS117'),q=await project('OTHER117'),id=await createProjectBudget(a,p,input);await expect(updateProjectBudgetTime(reader,p,id,1,{...targets,hourlyRateCents:100n})).rejects.toMatchObject({key:'forbidden'});await expect(getProjectBudget(b,p,id)).rejects.toMatchObject({key:'projectBudget.notFound'});await expect(getProjectBudget(a,q,id)).rejects.toMatchObject({key:'projectBudget.notFound'});
 await db.query("UPDATE membership SET role='USER',module_access='{\"accounting\":\"write\",\"contacts\":\"none\",\"sales\":\"none\",\"taxes\":\"none\",\"audit\":\"none\"}' WHERE company_id=$1 AND user_id=$2",[W.companyA,W.userAccountant]);
 try{await updateProjectBudgetTime(writer,p,id,1,{...targets,hourlyRateCents:100n});expect((await getProjectBudget(writer,p,id)).hourlyRateCents).toBe(100n);await db.query("UPDATE membership SET module_access='{\"accounting\":\"none\"}' WHERE company_id=$1 AND user_id=$2",[W.companyA,W.userAccountant]);await expect(getProjectBudget(writer,p,id)).rejects.toMatchObject({key:'forbidden'});expect((await inContext(app,{...a,userId:W.userAccountant},()=>app.query('SELECT hourly_rate_cents FROM project_budget'))).rowCount).toBe(0);}finally{await db.query("UPDATE membership SET role='ACCOUNTANT',module_access='{}' WHERE company_id=$1 AND user_id=$2",[W.companyA,W.userAccountant]);}
});
it('keeps archived and future estimates readable without prorating the planned value',async()=>{
 const p=await project('FUT117'),year=Number(todayIso().slice(0,4))+1,id=await createProjectBudget(a,p,{...input,from:`${year}-01-01`,to:`${year}-12-31`});await updateProjectBudgetTime(a,p,id,1,{...targets,hourlyRateCents:10000n});await setProjectArchived(a,p,1,true,true);const r=await getProjectBudget(reader,p,id);expect(r.actualTo).toBeNull();expect(projectBudgetValuation(r)).toEqual({plannedCents:30000n,actualCents:0n,differenceCents:-30000n});await expect(updateProjectBudgetTime(a,p,id,2,{...targets,hourlyRateCents:0n})).rejects.toMatchObject({key:'project.archived'});
});
