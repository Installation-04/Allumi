import { randomUUID } from 'node:crypto';
import { beforeAll,afterAll,it,expect } from 'vitest';
import type pg from 'pg';
import { createProject,createProjectBudget,getProjectBudget,listProjectBudgets,updateProjectBudget,setProjectArchived,assignProjectEntry,projectBudgetComparison,projectBudgetCsv } from '@/modules/projects';
import { postManualEntry,reverseEntry,createFiscalYear,lockPeriod,todayIso } from '@/modules/ledger';
import { owner } from './helpers';
import { W,seedWorld,appClient,inContext,asOwnerA,sqlstate } from './world';
let db:pg.Client,app:pg.Client;
const a={userId:W.userOwnerA,companyId:W.companyA},b={userId:W.userOwnerB,companyId:W.companyB},reader={...a,userId:W.userReader},accountant={...a,userId:W.userAccountant};
const input={name:'Plan de référence',from:'2026-03-01',to:'2026-03-31',revenueCents:300000n,expenseCents:50000n};
const project=(code:string)=>createProject(a,{code,name:code,description:''});
const post=(date:string,debit:string,credit:string,cents:bigint)=>postManualEntry(a,{date,kind:'MANUAL',memo:'PRIVATE-BUDGET-MEMO',lines:[{accountId:debit,debitCents:cents,creditCents:0n,description:'PRIVATE-BUDGET-LINE'},{accountId:credit,debitCents:0n,creditCents:cents}]});
const financial=async()=>(await db.query('SELECT (SELECT jsonb_agg(e ORDER BY id) FROM journal_entry e) AS entries,(SELECT jsonb_agg(l ORDER BY id) FROM journal_line l) AS lines,(SELECT count(*) FROM budget)::text AS company_budgets')).rows;
beforeAll(async()=>{db=await owner();await seedWorld(db);app=await appClient();await db.query("INSERT INTO number_sequence(company_id,key,next_value,prefix,padding) VALUES($1,'JOURNAL_ENTRY',1,'J-',5)",[W.companyA]);});
afterAll(async()=>{await app?.end();await db?.end();});
it('creates audited optional targets, keeps fixed periods and never writes to the ledger or company budgets',async()=>{
 const p=await project('BASE115'),before=await financial(),id=await createProjectBudget(a,p,{...input,revenueCents:null,expenseCents:0n});
 expect(await getProjectBudget(reader,p,id)).toMatchObject({name:input.name,from:input.from,to:input.to,revenueTargetCents:null,expenseTargetCents:0n,revision:1,count:0});
 expect(projectBudgetComparison(await getProjectBudget(a,p,id))[2]!.target).toBeNull();
 await updateProjectBudget(a,p,id,1,{name:'Plan revu',revenueCents:0n,expenseCents:0n});
 expect(projectBudgetComparison(await getProjectBudget(reader,p,id))[2]).toMatchObject({target:0n,actual:0n,difference:0n});
 await expect(updateProjectBudget(a,p,id,1,{name:'Écrasement',revenueCents:1n,expenseCents:1n})).rejects.toMatchObject({key:'projectBudget.stale'});
 await expect(updateProjectBudget(a,p,id,2,{name:'Plan revu',revenueCents:0n,expenseCents:0n})).rejects.toMatchObject({key:'projectBudget.noChange'});
 expect((await db.query("SELECT count(*)::int AS n FROM audit_log WHERE entity_type='project_budget' AND entity_id=$1",[id])).rows[0].n).toBe(2);expect(await financial()).toEqual(before);
});
it('compares exact posted actuals at inclusive dates with inherited reversals and separate unclassified credit notes',async()=>{
 const p=await project('ACTUAL115'),sale=await post('2026-03-01',W.bank,W.sales,250000n),expense=await post('2026-03-31',W.expenses,W.bank,35000n),old=await post('2026-02-28',W.bank,W.sales,10000n),counter=await reverseEntry(a,old.id,{date:'2026-03-15'});
 await post('2026-03-15',W.sales,W.bank,500n);
 for(const e of [sale,expense,old])await assignProjectEntry(a,p,e.id,0,false,true);
 const id=await createProjectBudget(a,p,input),r=await getProjectBudget(reader,p,id);
 expect(r).toMatchObject({revenueCents:240000n,expenseCents:35000n,count:3,actualTo:'2026-03-31'});expect(projectBudgetComparison(r)[2]).toMatchObject({target:250000n,actual:205000n,difference:-45000n});
 expect(projectBudgetCsv(r,'en',k=>k)).toContain('contribution,2500.00,2050.00,-450.00');expect(JSON.stringify(r,(_,v)=>typeof v==='bigint'?String(v):v)).not.toContain('PRIVATE');
 const q=await project('MOVE115');await assignProjectEntry(a,q,old.id,1,false,true);expect((await getProjectBudget(reader,p,id)).revenueCents).toBe(250000n);
 expect((await db.query('SELECT reverses_entry_id FROM journal_entry WHERE id=$1',[counter.id])).rows[0].reverses_entry_id).toBe(old.id);
});
it('excludes all future entries and keeps full-period targets without proration',async()=>{
 const p=await project('FUTURE115'),year=Number(todayIso().slice(0,4))+1,from=`${year}-01-01`,to=`${year}-12-31`;
 await createFiscalYear(a,{containing:from});const e=await post(`${year}-06-15`,W.bank,W.sales,999999n);await assignProjectEntry(a,p,e.id,0,false,true);
 const id=await createProjectBudget(a,p,{...input,from,to}),r=await getProjectBudget(reader,p,id);expect(r).toMatchObject({actualTo:null,revenueCents:0n,expenseCents:0n,count:0,revenueTargetCents:300000n});expect(projectBudgetComparison(r)[0]!.difference).toBe(-300000n);
});
it('clips a partially future period at today while retaining the full target',async()=>{
 const from=todayIso(),to=new Date(Date.parse(from+'T00:00:00Z')+86400000).toISOString().slice(0,10);
 for(const date of [from,to])if(!(await db.query('SELECT id FROM fiscal_year WHERE company_id=$1 AND $2::date BETWEEN start_date AND end_date',[W.companyA,date])).rowCount)await createFiscalYear(a,{containing:date});
 const p=await project('CUTOFF115'),now=await post(from,W.bank,W.sales,101n),future=await post(to,W.bank,W.sales,999n);
 for(const e of [now,future])await assignProjectEntry(a,p,e.id,0,false,true);
 const id=await createProjectBudget(a,p,{...input,from,to}),r=await getProjectBudget(reader,p,id);expect(r).toMatchObject({actualTo:from,count:1,revenueCents:101n,revenueTargetCents:300000n});expect(projectBudgetComparison(r)[0]!.difference).toBe(-299899n);
});
it('isolates tenants and project routes and applies modular Accounting independently of directories',async()=>{
 const p=await project('ACCESS115'),q=await project('WRONG115'),id=await createProjectBudget(a,p,input);
 for(const [who,projectId] of [[b,p],[a,q]] as const)await expect(getProjectBudget(who,projectId,id)).rejects.toMatchObject({key:'projectBudget.notFound'});
 await expect(createProjectBudget(b,p,input)).rejects.toMatchObject({key:'project.notFound'});await expect(updateProjectBudget(reader,p,id,1,{...input})).rejects.toMatchObject({key:'forbidden'});
 await db.query("UPDATE membership SET role='USER',module_access='{\"accounting\":\"write\",\"contacts\":\"none\",\"sales\":\"none\",\"taxes\":\"none\",\"audit\":\"none\"}' WHERE company_id=$1 AND user_id=$2",[W.companyA,W.userAccountant]);
 try{await updateProjectBudget(accountant,p,id,1,{...input,name:'Comptabilité seule'});expect((await getProjectBudget(accountant,p,id)).name).toBe('Comptabilité seule');await db.query("UPDATE membership SET module_access='{\"accounting\":\"none\"}' WHERE company_id=$1 AND user_id=$2",[W.companyA,W.userAccountant]);await expect(getProjectBudget(accountant,p,id)).rejects.toMatchObject({key:'forbidden'});expect((await inContext(app,{userId:W.userAccountant,companyId:W.companyA},()=>app.query('SELECT * FROM project_budget'))).rowCount).toBe(0);}finally{await db.query("UPDATE membership SET role='ACCOUNTANT',module_access='{}' WHERE company_id=$1 AND user_id=$2",[W.companyA,W.userAccountant]);}
});
it('rejects duplicate scenarios, unsafe inputs and simultaneous stale edits',async()=>{
 const p=await project('RACE115'),results=await Promise.allSettled([1,2].map(()=>createProjectBudget(a,p,input)));expect(results.filter(x=>x.status==='fulfilled')).toHaveLength(1);expect(results.find(x=>x.status==='rejected')).toMatchObject({reason:{key:'projectBudget.duplicate'}});
 const id=(results.find(x=>x.status==='fulfilled') as PromiseFulfilledResult<string>).value,edits=await Promise.allSettled(['Premier','Second'].map(name=>updateProjectBudget(a,p,id,1,{...input,name})));expect(edits.filter(x=>x.status==='fulfilled')).toHaveLength(1);expect(edits.find(x=>x.status==='rejected')).toMatchObject({reason:{key:'projectBudget.stale'}});
 for(const x of [{...input,name:'bad\nname'},{...input,to:'2027-03-02'},{...input,revenueCents:-1n}])await expect(createProjectBudget(a,p,x)).rejects.toMatchObject({key:'projectBudget.invalid'});
});
it('keeps archived budgets readable, blocks changes and serializes archival with creation',async()=>{
 const p=await project('ARCH115'),id=await createProjectBudget(a,p,input);await setProjectArchived(a,p,1,true,true);expect((await getProjectBudget(reader,p,id)).projectStatus).toBe('ARCHIVED');
 await expect(createProjectBudget(a,p,{...input,name:'Other'})).rejects.toMatchObject({key:'project.archived'});await expect(updateProjectBudget(a,p,id,1,{...input,name:'Changed'})).rejects.toMatchObject({key:'project.archived'});
 const q=await project('ARCHRACE115'),lock=await owner();await lock.query('BEGIN');try{await lock.query("UPDATE project SET status='ARCHIVED',revision=revision+1 WHERE id=$1",[q]);const pending=createProjectBudget(a,q,input).then(()=>true,()=>false);await lock.query('COMMIT');expect(await pending).toBe(false);}finally{await lock.query('ROLLBACK');await lock.end();}
});
it('allows planning in locked periods without reopening or changing financial data',async()=>{
 const p=await project('LOCK115'),e=await post('2026-01-15',W.bank,W.sales,123n);await assignProjectEntry(a,p,e.id,0,false,true);const period=(await db.query('SELECT id FROM fiscal_period WHERE company_id=$1 AND period_number=1',[W.companyA])).rows[0].id;await lockPeriod(a,period);const before=await financial(),id=await createProjectBudget(a,p,{...input,from:'2026-01-01',to:'2026-01-31'});await updateProjectBudget(a,p,id,1,{...input,revenueCents:0n});expect((await getProjectBudget(reader,p,id)).revenueCents).toBe(123n);expect((await db.query('SELECT status FROM fiscal_period WHERE id=$1',[period])).rows[0].status).toBe('LOCKED');expect(await financial()).toEqual(before);
});
it('guards dates, cents, revisions, identity and no-delete history at the SQL boundary',async()=>{
 const p=await project('SQL115'),id=await createProjectBudget(a,p,input);
 for(const sql of ['DELETE FROM project_budget WHERE id=$1',"UPDATE project_budget SET end_date=end_date+1,revision=revision+1 WHERE id=$1",'UPDATE project_budget SET project_id=gen_random_uuid(),revision=revision+1 WHERE id=$1','UPDATE project_budget SET revision=revision+1 WHERE id=$1'])expect(await sqlstate(()=>inContext(app,asOwnerA,()=>app.query(sql,[id])))).toMatch(/AL004|42501/);
 for(const sql of ["UPDATE project_budget SET name=E'bad\\nname',revision=revision+1 WHERE id=$1","UPDATE project_budget SET name=U&'\\00A0',revision=revision+1 WHERE id=$1",'UPDATE project_budget SET revenue_target_cents=-1,revision=revision+1 WHERE id=$1','UPDATE project_budget SET expense_target_cents=100000000000001,revision=revision+1 WHERE id=$1'])expect(await sqlstate(()=>inContext(app,asOwnerA,()=>app.query(sql,[id])))).toBe('23514');
 expect(await sqlstate(()=>inContext(app,asOwnerA,()=>app.query("INSERT INTO project_budget(id,company_id,project_id,name,start_date,end_date,updated_at) VALUES($1,$2,$3,'Invalid period','2026-01-01','2027-01-02',now())",[randomUUID(),W.companyA,p])))).toBe('23514');
});
it('paginates literal scenario searches with consistent totals and no read-side audit',async()=>{
 const p=await project('PAGE115');await inContext(app,asOwnerA,()=>app.query("INSERT INTO project_budget(id,company_id,project_id,name,start_date,end_date,updated_at) SELECT gen_random_uuid(),$1,$2,'CAP115 %_ '||lpad(n::text,3,'0'),'2026-03-01','2026-03-31',now() FROM generate_series(1,51)n",[W.companyA,p]),{commit:true});
 const audit=(await db.query('SELECT count(*)::text AS n FROM audit_log')).rows[0].n,r=await listProjectBudgets(reader,p,{q:'%_'}),last=await listProjectBudgets(reader,p,{q:'%_',page:'999'});expect(r).toMatchObject({count:51,page:1,pages:2});expect(r.rows).toHaveLength(50);expect(last).toMatchObject({page:2,pages:2});expect(last.rows).toHaveLength(1);expect(new Set([...r.rows,...last.rows].map(x=>x.id)).size).toBe(51);expect((await db.query('SELECT count(*)::text AS n FROM audit_log')).rows[0].n).toBe(audit);await expect(listProjectBudgets(a,p,{q:['a','b']})).rejects.toMatchObject({key:'projectBudget.filters'});
});
