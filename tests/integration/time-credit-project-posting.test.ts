import { beforeAll,afterAll,it,expect } from 'vitest';
import type pg from 'pg';
import { createProject,previewProjectTimeInvoice,createProjectTimeInvoice,createProjectBudget,getProjectBudget,getProjectFinance,assignProjectEntry,setProjectArchived } from '@/modules/projects';
import { createTimeEntry } from '@/modules/time';
import { getDraft,getInvoice,postInvoice,saveDraft,saveCreditDraft,getCreditDraft,postCreditNote,getPostedCredit,voidCreditNote } from '@/modules/sales';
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
 await postInvoice(actor,draft.id,draft.revision,'2026-03-31');
 return {project,invoice:(await getInvoice(actor,draft.id))!};
}
const snapshot=async()=>(await db.query('SELECT (SELECT jsonb_agg(e ORDER BY id) FROM journal_entry e) AS entries,(SELECT jsonb_agg(l ORDER BY id) FROM journal_line l) AS lines,(SELECT jsonb_agg(d ORDER BY id) FROM sales_document d) AS documents,(SELECT jsonb_agg(a ORDER BY id) FROM project_entry_assignment a) AS assignments,(SELECT jsonb_agg(n ORDER BY company_id,key) FROM number_sequence n) AS sequences,(SELECT jsonb_agg(s ORDER BY id) FROM project_time_invoice_source s) AS sources,(SELECT jsonb_agg(a ORDER BY id) FROM audit_log a) AS audit,(SELECT jsonb_agg(c ORDER BY id) FROM sales_credit_application c) AS applications')).rows;
beforeAll(async()=>{db=await owner();await seedWorld(db);await db.query("UPDATE account SET system_key='ACCOUNTS_RECEIVABLE' WHERE id=$1",[W.receivable]);await db.query("INSERT INTO number_sequence(company_id,key,next_value,prefix,padding) VALUES ($1,'JOURNAL_ENTRY',1,'J-',5),($1,'INVOICE',1,'F-',5),($1,'CREDIT_NOTE',1,'C-',5)",[W.companyA]);app=await appClient();});
afterAll(async()=>{await app?.end();await db?.end();});
async function credit(invoiceId:string){const invoice=(await getInvoice(actor,invoiceId))!;const id=await saveCreditDraft(actor,invoiceId,{issueDate:'2026-04-01',memo:'Fictional partial correction',lines:[{lineId:invoice.lines[0]!.id,amount:'50.00'}]});return (await getCreditDraft(actor,id))!;}
it('classifies partial credits in both application modes and includes their reversal in project budgets',async()=>{
 for(const applicationMode of ['SOURCE_INVOICE','UNAPPLIED'] as const){
  const f=await setup('CREDIT122-'+applicationMode),budget=await createProjectBudget(actor,f.project,{name:'Spring',from:range.from,to:range.to,revenueCents:50000n,expenseCents:0n}),c=await credit(f.invoice.id);
  await postCreditNote(actor,c.id,c.revision,'2026-04-01',{applicationMode});const posted=(await getPostedCredit(actor,c.id))!;
  const assignment=(await db.query('SELECT id,project_id,revision FROM project_entry_assignment WHERE entry_id=$1',[posted.journalEntryId])).rows[0];expect(assignment).toMatchObject({project_id:f.project,revision:1});
  expect(await getProjectFinance(actor,f.project,range)).toMatchObject({count:2,revenue:20000n});expect(await getProjectBudget(actor,f.project,budget)).toMatchObject({count:2,revenueCents:20000n});
  expect((await db.query("SELECT actor_user_id FROM audit_log WHERE entity_type='project_entry_assignment' AND entity_id=$1",[assignment.id])).rows).toEqual([{actor_user_id:actor.userId}]);
  await voidCreditNote(actor,c.id,'2026-04-02','Fictional reversal');expect(await getProjectFinance(actor,f.project,range)).toMatchObject({count:3,revenue:25000n});expect(await getProjectBudget(actor,f.project,budget)).toMatchObject({count:3,revenueCents:25000n});
  expect(await getProjectFinance(actor,f.project,{...range,to:'2026-04-01'})).toMatchObject({count:2,revenue:20000n});
 }
});
it('copies current classification once, independently of the original provenance and later source moves',async()=>{
 const f=await setup('MOVE122'),other=await createProject(actor,{code:'TARGET122',name:'Current source project',description:''});await assignProjectEntry(actor,other,f.invoice.journalEntryId!,1,false,true);const c=await credit(f.invoice.id);await postCreditNote(actor,c.id,c.revision,'2026-04-01');const posted=(await getPostedCredit(actor,c.id))!;
 expect((await db.query('SELECT project_id FROM project_entry_assignment WHERE entry_id=$1',[posted.journalEntryId])).rows).toEqual([{project_id:other}]);
 await assignProjectEntry(actor,f.project,f.invoice.journalEntryId!,2,false,true);expect(await getProjectFinance(actor,other,range)).toMatchObject({count:1,revenue:-5000n});expect(await getProjectFinance(actor,f.project,range)).toMatchObject({count:1,revenue:25000n});
 await assignProjectEntry(actor,f.project,posted.journalEntryId!,1,false,true);const before=await snapshot();await postCreditNote(actor,c.id,c.revision,'2026-04-01');expect(await snapshot()).toEqual(before);
});
it('leaves a detached source unclassified and never follows a later assignment',async()=>{
 const f=await setup('DETACH122');await assignProjectEntry(actor,f.project,f.invoice.journalEntryId!,1,true,true);const c=await credit(f.invoice.id);await postCreditNote(actor,c.id,c.revision,'2026-04-01');const posted=(await getPostedCredit(actor,c.id))!;expect((await db.query('SELECT id FROM project_entry_assignment WHERE entry_id=$1',[posted.journalEntryId])).rows).toEqual([]);
 await assignProjectEntry(actor,f.project,f.invoice.journalEntryId!,2,false,true);const before=await snapshot();await postCreditNote(actor,c.id,c.revision,'2026-04-01');expect(await snapshot()).toEqual(before);
});
it('rolls back documents, journals, numbers, allocations and audit for an archived project',async()=>{
 const f=await setup('ARCHIVE122'),c=await credit(f.invoice.id);await setProjectArchived(actor,f.project,1,true,true);const before=await snapshot();await expect(postCreditNote(actor,c.id,c.revision,'2026-04-01')).rejects.toMatchObject({key:'AL004'});expect(await snapshot()).toEqual(before);
 await setProjectArchived(actor,f.project,2,false,true);await postCreditNote(actor,c.id,c.revision,'2026-04-01');expect(await getProjectFinance(actor,f.project,range)).toMatchObject({count:2,revenue:20000n});
});
it('keeps concurrent credit posting idempotent and prevents direct function execution or foreign access',async()=>{
 const f=await setup('RACE122'),c=await credit(f.invoice.id);expect(await Promise.all([postCreditNote(actor,c.id,c.revision,'2026-04-01'),postCreditNote(actor,c.id,c.revision,'2026-04-01')])).toEqual([c.id,c.id]);const posted=(await getPostedCredit(actor,c.id))!;expect((await db.query('SELECT count(*)::int AS n FROM project_entry_assignment WHERE entry_id=$1',[posted.journalEntryId])).rows[0].n).toBe(1);
 for(const ctx of [asOwnerA,asOwnerB,{}])expect(await sqlstate(()=>inContext(app,ctx,()=>app.query('SELECT project_time_credit_posting_assignment()')))).toBe('42501');
 const before=await snapshot();await expect(postCreditNote({companyId:W.companyB,userId:W.userOwnerB},c.id,c.revision,'2026-04-01')).rejects.toMatchObject({key:'sales.creditSource'});expect(await snapshot()).toEqual(before);
});
it('does not broaden Sales-only, Accounting-only or read-only rights',async()=>{
 const f=await setup('RIGHTS122'),c=await credit(f.invoice.id);
 try{for(const [role,access] of [['USER',{sales:'write',accounting:'none'}],['USER',{sales:'none',accounting:'write'}],['READ_ONLY',{sales:'write',accounting:'write'}]] as const){await db.query('UPDATE membership SET role=$3::member_role,module_access=$4::jsonb WHERE company_id=$1 AND user_id=$2',[W.companyA,W.userAccountant,role,JSON.stringify(access)]);const before=await snapshot();await expect(postCreditNote(writer,c.id,c.revision,'2026-04-01')).rejects.toMatchObject({key:'forbidden'});expect(await snapshot()).toEqual(before);}}
 finally{await db.query("UPDATE membership SET role='ACCOUNTANT',module_access='{}' WHERE company_id=$1 AND user_id=$2",[W.companyA,W.userAccountant]);}
});
it('leaves credits of ordinary invoices unclassified even when the source has a project',async()=>{
 const id=await saveDraft(actor,{contactId:W.customer,issueDate:'2026-03-31',dueDate:'2026-04-30',lines:[{description:'Ordinary services',quantity:'1',unitPrice:'100',accountId:W.sales,taxCodeId:W.taxCodeStandard}]}),d=(await getDraft(actor,id))!;await postInvoice(actor,id,d.revision,'2026-03-31');const invoice=(await getInvoice(actor,id))!,project=await createProject(actor,{code:'ORDINARY122',name:'Ordinary project',description:''});await assignProjectEntry(actor,project,invoice.journalEntryId!,0,false,true);const c=await credit(id);await postCreditNote(actor,c.id,c.revision,'2026-04-01');const posted=(await getPostedCredit(actor,c.id))!;expect((await db.query('SELECT id FROM project_entry_assignment WHERE entry_id=$1',[posted.journalEntryId])).rows).toEqual([]);
});
it('serializes an existing source classification with concurrent manual reclassification',async()=>{
 for(let i=0;i<3;i++){
  const f=await setup('MOVE-RACE122-'+i),other=await createProject(actor,{code:'RACE-TARGET122-'+i,name:'Concurrent target',description:''}),c=await credit(f.invoice.id);
  await Promise.all([postCreditNote(actor,c.id,c.revision,'2026-04-01'),assignProjectEntry(actor,other,f.invoice.journalEntryId!,1,false,true)]);
  const posted=(await getPostedCredit(actor,c.id))!,rows=(await db.query('SELECT entry_id,project_id,revision FROM project_entry_assignment WHERE entry_id=ANY($1::uuid[])',[ [f.invoice.journalEntryId,posted.journalEntryId] ])).rows;
  expect(rows.find(r=>r.entry_id===f.invoice.journalEntryId)).toMatchObject({project_id:other,revision:2});expect([f.project,other]).toContain(rows.find(r=>r.entry_id===posted.journalEntryId)?.project_id);expect(rows.find(r=>r.entry_id===posted.journalEntryId)?.revision).toBe(1);
 }
});
