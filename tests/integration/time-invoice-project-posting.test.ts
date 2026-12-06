import { beforeAll,afterAll,it,expect } from 'vitest';
import type pg from 'pg';
import { createProject,previewProjectTimeInvoice,createProjectTimeInvoice,createProjectBudget,getProjectBudget,getProjectFinance,assignProjectEntry,setProjectArchived } from '@/modules/projects';
import { createTimeEntry } from '@/modules/time';
import { getDraft,getInvoice,postInvoice,voidInvoice,saveDraft } from '@/modules/sales';
import { owner } from './helpers';
import { W,seedWorld,appClient,inContext,asOwnerA,asOwnerB,sqlstate } from './world';
let db:pg.Client,app:pg.Client;
const actor={companyId:W.companyA,userId:W.userOwnerA},writer={...actor,userId:W.userAccountant};
const range={from:'2026-03-01',to:'2026-04-30',page:1};
async function setup(code:string){
 const project=await createProject(actor,{code,name:code,description:'',customerId:W.customer});
 const id=await createTimeEntry(actor,{projectId:project,project:'',date:'2026-03-01',person:'Fictional person',task:'Services',notes:'',minutes:150,usage:'BILLABLE'});
 const preview=await previewProjectTimeInvoice(actor,project,{projectRevision:1,entries:[{id,revision:1}],from:range.from,to:'2026-03-31',issueDate:'2026-03-31',dueDate:'2026-04-30',hourlyRateCents:10000n,accountId:W.sales,taxCodeId:W.taxCodeStandard,description:'Services'});
 const r=await createProjectTimeInvoice(actor,project,preview.reviewToken!,true),draft=(await getDraft(actor,r.invoiceId))!;
 return {project,draft};
}
const snapshot=async()=>(await db.query('SELECT (SELECT jsonb_agg(e ORDER BY id) FROM journal_entry e) AS entries,(SELECT jsonb_agg(l ORDER BY id) FROM journal_line l) AS lines,(SELECT jsonb_agg(d ORDER BY id) FROM sales_document d) AS documents,(SELECT jsonb_agg(a ORDER BY id) FROM project_entry_assignment a) AS assignments,(SELECT jsonb_agg(n ORDER BY company_id,key) FROM number_sequence n) AS sequences,(SELECT jsonb_agg(s ORDER BY id) FROM project_time_invoice_source s) AS sources,(SELECT jsonb_agg(a ORDER BY id) FROM audit_log a) AS audit')).rows;
beforeAll(async()=>{db=await owner();await seedWorld(db);await db.query("UPDATE account SET system_key='ACCOUNTS_RECEIVABLE' WHERE id=$1",[W.receivable]);await db.query("INSERT INTO number_sequence(company_id,key,next_value,prefix,padding) VALUES ($1,'JOURNAL_ENTRY',1,'J-',5),($1,'INVOICE',1,'F-',5)",[W.companyA]);app=await appClient();});
afterAll(async()=>{await app?.end();await db?.end();});
it('classifies the original posting once, updates financials/budgets and inherits reversal on its own date',async()=>{
 const f=await setup('AUTO121'),budget=await createProjectBudget(actor,f.project,{name:'Spring',from:range.from,to:range.to,revenueCents:50000n,expenseCents:0n});
 expect((await getProjectFinance(actor,f.project,range)).count).toBe(0);
 expect((await db.query('SELECT count(*)::int AS n FROM project_entry_assignment')).rows[0].n).toBe(0);
 await postInvoice(actor,f.draft.id,f.draft.revision,'2026-03-31');const invoice=(await getInvoice(actor,f.draft.id))!;
 const assignment=(await db.query('SELECT id,project_id,revision FROM project_entry_assignment WHERE entry_id=$1',[invoice.journalEntryId])).rows[0];expect(assignment).toMatchObject({project_id:f.project,revision:1});
 expect(await getProjectFinance(actor,f.project,range)).toMatchObject({count:1,revenue:25000n,expenses:0n});expect(await getProjectBudget(actor,f.project,budget)).toMatchObject({revenueCents:25000n,expenseCents:0n,count:1});
 const before=await snapshot();await postInvoice(actor,f.draft.id,f.draft.revision,'2026-03-31');expect(await snapshot()).toEqual(before);
 expect((await db.query("SELECT actor_user_id FROM audit_log WHERE entity_type='project_entry_assignment' AND entity_id=$1",[assignment.id])).rows).toEqual([{actor_user_id:actor.userId}]);
 await voidInvoice(actor,f.draft.id,'2026-04-01','Fictional reversal');expect(await getProjectFinance(actor,f.project,range)).toMatchObject({count:2,revenue:0n,expenses:0n});expect(await getProjectFinance(actor,f.project,{...range,to:'2026-03-31'})).toMatchObject({count:1,revenue:25000n});expect(await getProjectBudget(actor,f.project,budget)).toMatchObject({revenueCents:0n,count:2});
 expect((await db.query('SELECT count(*)::int AS n FROM project_entry_assignment WHERE entry_id=$1',[invoice.journalEntryId])).rows[0].n).toBe(1);
});
it('rolls back the entire posting when the original project is archived, then posts after reactivation',async()=>{
 const f=await setup('ARCHIVE121');await setProjectArchived(actor,f.project,1,true,true);const before=await snapshot();await expect(postInvoice(actor,f.draft.id,f.draft.revision,'2026-03-31')).rejects.toMatchObject({key:'AL004'});expect(await snapshot()).toEqual(before);
 await setProjectArchived(actor,f.project,2,false,true);await postInvoice(actor,f.draft.id,f.draft.revision,'2026-03-31');expect(await getProjectFinance(actor,f.project,range)).toMatchObject({count:1,revenue:25000n});
});
it('does not broaden Sales-only, Accounting-only or read-only permissions and isolates foreign tenants',async()=>{
 const f=await setup('RIGHTS121');
 try{for(const [role,access] of [['USER',{sales:'write',accounting:'none'}],['USER',{sales:'none',accounting:'write'}],['USER',{sales:'write',accounting:'read'}],['READ_ONLY',{sales:'write',accounting:'write'}]] as const){
  await db.query('UPDATE membership SET role=$3::member_role,module_access=$4::jsonb WHERE company_id=$1 AND user_id=$2',[W.companyA,W.userAccountant,role,JSON.stringify(access)]);const before=await snapshot();await expect(postInvoice(writer,f.draft.id,f.draft.revision,'2026-03-31')).rejects.toMatchObject({key:'forbidden'});expect(await snapshot()).toEqual(before);
 }}finally{await db.query("UPDATE membership SET role='ACCOUNTANT',module_access='{}' WHERE company_id=$1 AND user_id=$2",[W.companyA,W.userAccountant]);}
 const before=await snapshot();await expect(postInvoice({companyId:W.companyB,userId:W.userOwnerB},f.draft.id,f.draft.revision,'2026-03-31')).rejects.toMatchObject({key:'sales.stale'});expect(await snapshot()).toEqual(before);
 expect(await sqlstate(()=>inContext(app,asOwnerA,()=>app.query('SELECT project_time_invoice_posting_assignment()')))).toBe('42501');expect(await sqlstate(()=>inContext(app,asOwnerB,()=>app.query('SELECT project_time_invoice_posting_assignment()')))).toBe('42501');
});
it('keeps concurrent posting idempotent and preserves later manual reclassification on retries',async()=>{
 const f=await setup('RACE121');expect(await Promise.all([postInvoice(actor,f.draft.id,f.draft.revision,'2026-03-31'),postInvoice(actor,f.draft.id,f.draft.revision,'2026-03-31')])).toEqual([f.draft.id,f.draft.id]);
 const invoice=(await getInvoice(actor,f.draft.id))!,other=await createProject(actor,{code:'OTHER121',name:'Other project',description:''});
 await assignProjectEntry(actor,other,invoice.journalEntryId!,1,false,true);const before=await snapshot();await postInvoice(actor,f.draft.id,f.draft.revision,'2026-03-31');expect(await snapshot()).toEqual(before);expect(await getProjectFinance(actor,f.project,range)).toMatchObject({count:0,revenue:0n});expect(await getProjectFinance(actor,other,range)).toMatchObject({count:1,revenue:25000n});
});
it('leaves ordinary invoices unassigned',async()=>{
 const id=await saveDraft(actor,{contactId:W.customer,issueDate:'2026-03-31',dueDate:'2026-04-30',lines:[{description:'Ordinary services',quantity:'1',unitPrice:'100',accountId:W.sales,taxCodeId:W.taxCodeStandard}]});const d=(await getDraft(actor,id))!;await postInvoice(actor,id,d.revision,'2026-03-31');const invoice=(await getInvoice(actor,id))!;expect((await db.query('SELECT id FROM project_entry_assignment WHERE entry_id=$1',[invoice.journalEntryId])).rows).toEqual([]);
});
