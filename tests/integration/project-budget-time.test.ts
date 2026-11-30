import { beforeAll,afterAll,it,expect } from 'vitest';
import type pg from 'pg';
import { createProject,createProjectBudget,getProjectBudget,updateProjectBudget,updateProjectBudgetTime,setProjectArchived,projectBudgetTimeComparison,assignProjectEntry } from '@/modules/projects';
import { createTimeEntry,updateTimeEntry } from '@/modules/time';
import { todayIso,postManualEntry } from '@/modules/ledger';
import { owner } from './helpers';
import { W,seedWorld,appClient,inContext,asOwnerA,sqlstate } from './world';
let db:pg.Client,app:pg.Client;
const a={companyId:W.companyA,userId:W.userOwnerA},b={companyId:W.companyB,userId:W.userOwnerB},reader={...a,userId:W.userReader},writer={...a,userId:W.userAccountant};
const input={name:'Plan temps',from:'2026-03-01',to:'2026-03-31',revenueCents:10000n,expenseCents:5000n};
const project=(code:string)=>createProject(a,{code,name:'Projet temps '+code,description:''});
const time=(projectId:string|null,minutes:number,usage:'BILLABLE'|'NON_BILLABLE',date='2026-03-01')=>createTimeEntry(a,{projectId,project:'Projet temps',date,minutes,usage,person:'PRIVATE-PERSON',task:'PRIVATE-TASK',notes:'PRIVATE-NOTES'});
const financial=async()=>(await db.query('SELECT (SELECT jsonb_agg(e ORDER BY id) FROM journal_entry e) AS entries,(SELECT jsonb_agg(l ORDER BY id) FROM journal_line l) AS lines,(SELECT count(*) FROM budget)::text AS company_budgets')).rows;
beforeAll(async()=>{db=await owner();await seedWorld(db);app=await appClient();});
afterAll(async()=>{await app?.end();await db?.end();});
it('aggregates only linked dated entries by usage and keeps planning independent of money and the ledger',async()=>{
 const p=await project('TIME116'),q=await project('OTHER116'),id=await createProjectBudget(a,p,input),before=await financial();
 for(const [projectId,minutes,usage,date] of [[p,120,'BILLABLE','2026-03-01'],[p,30,'BILLABLE','2026-03-31'],[p,45,'NON_BILLABLE','2026-03-15'],[p,999,'BILLABLE','2026-02-28'],[p,999,'BILLABLE','2026-04-01'],[null,999,'BILLABLE','2026-03-01'],[q,999,'BILLABLE','2026-03-01']] as const)await time(projectId,minutes,usage,date);
 expect(await getProjectBudget(reader,p,id)).toMatchObject({billableTargetMinutes:null,nonBillableTargetMinutes:null,billableMinutes:150n,nonBillableMinutes:45n,timeCount:3});
 await updateProjectBudgetTime(a,p,id,1,{billableMinutes:180n,nonBillableMinutes:60n});const r=await getProjectBudget(reader,p,id);
 expect(r).toMatchObject({revision:2,revenueTargetCents:10000n,expenseTargetCents:5000n,billableTargetMinutes:180n,nonBillableTargetMinutes:60n});expect(projectBudgetTimeComparison(r)[2]).toMatchObject({target:240n,actual:195n,difference:-45n});
 expect(JSON.stringify(r,(_,v)=>typeof v==='bigint'?String(v):v)).not.toContain('PRIVATE');expect(await financial()).toEqual(before);
 expect((await db.query("SELECT count(*)::int AS n FROM audit_log WHERE entity_type='project_budget' AND entity_id=$1",[id])).rows[0].n).toBe(2);
});
it('shares the scenario revision across time and monetary edits without overwriting either set of targets',async()=>{
 const p=await project('REV116'),id=await createProjectBudget(a,p,input);
 const results=await Promise.allSettled([updateProjectBudgetTime(a,p,id,1,{billableMinutes:90n,nonBillableMinutes:0n}),updateProjectBudget(a,p,id,1,{...input,revenueCents:20000n})]);
 expect(results.filter(r=>r.status==='fulfilled')).toHaveLength(1);expect(results.find(r=>r.status==='rejected')).toMatchObject({reason:{key:'projectBudget.stale'}});
 let r=await getProjectBudget(a,p,id);await updateProjectBudgetTime(a,p,id,r.revision,{billableMinutes:0n,nonBillableMinutes:null});r=await getProjectBudget(a,p,id);await updateProjectBudget(a,p,id,r.revision,{...input,name:'Plan revu'});
 r=await getProjectBudget(reader,p,id);expect(r).toMatchObject({billableTargetMinutes:0n,nonBillableTargetMinutes:null,revenueTargetCents:10000n});expect(projectBudgetTimeComparison(r)[2]!.target).toBeNull();
 await expect(updateProjectBudgetTime(a,p,id,r.revision,{billableMinutes:0n,nonBillableMinutes:null})).rejects.toMatchObject({key:'projectBudget.noChange'});
});
it('uses current links and exact totals beyond one page, without returning the time log or read-side audit',async()=>{
 const p=await project('PAGE116'),id=await createProjectBudget(a,p,input);
 await inContext(app,asOwnerA,()=>app.query("INSERT INTO time_entry(id,company_id,project_id,work_date,project,person,task,notes,usage,minutes,updated_at) SELECT gen_random_uuid(),$1,$2,'2026-03-01','Projet temps PAGE116','PRIVATE','PRIVATE','PRIVATE',CASE WHEN n%2=0 THEN 'BILLABLE' ELSE 'NON_BILLABLE' END,1,now() FROM generate_series(1,52)n",[W.companyA,p]),{commit:true});
 const audit=(await db.query('SELECT count(*)::text AS n FROM audit_log')).rows[0].n,r=await getProjectBudget(reader,p,id);expect(r).toMatchObject({billableMinutes:26n,nonBillableMinutes:26n,timeCount:52});expect((await db.query('SELECT count(*)::text AS n FROM audit_log')).rows[0].n).toBe(audit);
 const entry=await time(p,90,'BILLABLE');await updateTimeEntry(a,entry,1,{date:'2026-03-01',projectId:null,project:'Projet temps PAGE116',minutes:90,usage:'BILLABLE',person:'PRIVATE',task:'PRIVATE',notes:''},true);expect((await getProjectBudget(reader,p,id)).timeCount).toBe(52);
});
it('enforces Accounting permissions, read-only caps, tenant/project scope and SQL RLS',async()=>{
 const p=await project('ACCESS116'),q=await project('WRONG116'),id=await createProjectBudget(a,p,input);
 for(const [who,projectId] of [[b,p],[a,q]] as const)await expect(updateProjectBudgetTime(who,projectId,id,1,{billableMinutes:0n,nonBillableMinutes:0n})).rejects.toMatchObject({key:who===b?'project.notFound':'projectBudget.notFound'});
 await expect(updateProjectBudgetTime(reader,p,id,1,{billableMinutes:0n,nonBillableMinutes:0n})).rejects.toMatchObject({key:'forbidden'});
 await db.query("UPDATE membership SET role='USER',module_access='{\"accounting\":\"write\",\"contacts\":\"none\",\"sales\":\"none\",\"taxes\":\"none\",\"audit\":\"none\"}' WHERE company_id=$1 AND user_id=$2",[W.companyA,W.userAccountant]);
 try{await updateProjectBudgetTime(writer,p,id,1,{billableMinutes:90n,nonBillableMinutes:0n});expect((await getProjectBudget(writer,p,id)).billableTargetMinutes).toBe(90n);await db.query("UPDATE membership SET module_access='{\"accounting\":\"none\"}' WHERE company_id=$1 AND user_id=$2",[W.companyA,W.userAccountant]);await expect(getProjectBudget(writer,p,id)).rejects.toMatchObject({key:'forbidden'});expect((await inContext(app,{...a,userId:W.userAccountant},()=>app.query('SELECT billable_target_minutes FROM project_budget'))).rowCount).toBe(0);}finally{await db.query("UPDATE membership SET role='ACCOUNTANT',module_access='{}' WHERE company_id=$1 AND user_id=$2",[W.companyA,W.userAccountant]);}
});
it('keeps archived comparisons readable and rejects all target edits on archived projects',async()=>{
 const p=await project('ARCH116'),id=await createProjectBudget(a,p,input);await updateProjectBudgetTime(a,p,id,1,{billableMinutes:90n,nonBillableMinutes:0n});await setProjectArchived(a,p,1,true,true);
 expect((await getProjectBudget(reader,p,id)).billableTargetMinutes).toBe(90n);await expect(updateProjectBudgetTime(a,p,id,2,{billableMinutes:0n,nonBillableMinutes:0n})).rejects.toMatchObject({key:'project.archived'});
 expect(await sqlstate(()=>inContext(app,asOwnerA,()=>app.query('UPDATE project_budget SET billable_target_minutes=0,revision=revision+1 WHERE id=$1',[id])))).toBe('AL004');
});
it('checks target bounds and revisions in SQL as well as the domain',async()=>{
 const p=await project('SQL116'),id=await createProjectBudget(a,p,input);
 for(const value of [-1n,60000001n]){await expect(updateProjectBudgetTime(a,p,id,1,{billableMinutes:value,nonBillableMinutes:null})).rejects.toMatchObject({key:'projectBudget.invalid'});expect(await sqlstate(()=>inContext(app,asOwnerA,()=>app.query('UPDATE project_budget SET billable_target_minutes=$2,revision=revision+1 WHERE id=$1',[id,value.toString()])))).toBe('23514');}
 expect(await sqlstate(()=>inContext(app,asOwnerA,()=>app.query('UPDATE project_budget SET non_billable_target_minutes=1 WHERE id=$1',[id])))).toBe('AL004');
 await updateProjectBudgetTime(a,p,id,1,{billableMinutes:60000000n,nonBillableMinutes:0n});expect((await getProjectBudget(reader,p,id)).billableTargetMinutes).toBe(60000000n);
});
it('keeps whole-period targets for future scenarios and clips actual time at today',async()=>{
 const p=await project('FUT116'),year=Number(todayIso().slice(0,4))+1,id=await createProjectBudget(a,p,{...input,from:`${year}-01-01`,to:`${year}-12-31`});await updateProjectBudgetTime(a,p,id,1,{billableMinutes:180n,nonBillableMinutes:60n});let r=await getProjectBudget(reader,p,id);expect(r).toMatchObject({actualTo:null,timeCount:0,billableMinutes:0n});expect(projectBudgetTimeComparison(r)[2]!.difference).toBe(-240n);
 const from=todayIso(),to=new Date(Date.parse(from+'T00:00:00Z')+86400000).toISOString().slice(0,10),current=await createProjectBudget(a,p,{...input,from,to});await time(p,120,'BILLABLE',from);await updateProjectBudgetTime(a,p,current,1,{billableMinutes:180n,nonBillableMinutes:0n});r=await getProjectBudget(reader,p,current);expect(r).toMatchObject({actualTo:from,timeCount:1,billableMinutes:120n});expect(projectBudgetTimeComparison(r)[0]!.difference).toBe(-60n);
});
it('keeps both monetary and duration actuals exact when the same project has several entries of each kind',async()=>{
 await db.query("INSERT INTO number_sequence(company_id,key,next_value,prefix,padding) VALUES($1,'JOURNAL_ENTRY',1,'J-',5)",[W.companyA]);
 const p=await project('COMBINED116'),id=await createProjectBudget(a,p,input);
 for(const [debit,credit,cents]of [[W.bank,W.sales,10000n],[W.expenses,W.bank,2000n]] as const){const e=await postManualEntry(a,{date:'2026-03-10',kind:'MANUAL',memo:'PRIVATE',lines:[{accountId:debit,debitCents:cents,creditCents:0n},{accountId:credit,debitCents:0n,creditCents:cents}]});await assignProjectEntry(a,p,e.id,0,false,true);}
 await time(p,150,'BILLABLE');await time(p,45,'NON_BILLABLE');
 expect(await getProjectBudget(reader,p,id)).toMatchObject({revenueCents:10000n,expenseCents:2000n,count:2,billableMinutes:150n,nonBillableMinutes:45n,timeCount:2});
});
