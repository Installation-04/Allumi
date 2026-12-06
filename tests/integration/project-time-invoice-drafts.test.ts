import { beforeAll,afterAll,it,expect,vi } from 'vitest';
import type pg from 'pg';
import { createProject,previewProjectTimeInvoice,createProjectTimeInvoice,getProjectInvoiceChoices } from '@/modules/projects';
import { createTimeEntry,updateTimeEntry,deleteTimeEntry } from '@/modules/time';
import { getDraft,deleteDraft,saveDraft,postInvoice,voidInvoice } from '@/modules/sales';
import { databaseRuleOf } from '@/platform/errors';
import { owner } from './helpers';
import { W,seedWorld,appClient,inContext,asOwnerA,sqlstate } from './world';
let db:pg.Client,app:pg.Client;const actor={companyId:W.companyA,userId:W.userOwnerA},writer={...actor,userId:W.userAccountant};
const time={date:'2026-03-01',project:'',person:'PRIVATE-PERSON',task:'PRIVATE-TASK',notes:'PRIVATE-NOTES',minutes:1,usage:'BILLABLE' as const};
const input={projectRevision:1,from:'2026-03-01',to:'2026-03-31',issueDate:'2026-03-31',dueDate:'2026-04-30',hourlyRateCents:750000n,accountId:W.sales,taxCodeId:W.taxCodeStandard,description:'Reviewed services'};
async function setup(code:string){const project=await createProject(actor,{code,name:code,description:'',customerId:W.customer}),ids=[await createTimeEntry(actor,{...time,projectId:project}),await createTimeEntry(actor,{...time,projectId:project})],entries=ids.map(id=>({id,revision:1}));const preview=await previewProjectTimeInvoice(actor,project,{...input,entries});return {project,ids,entries,preview,token:preview.reviewToken!};}
const ledger=async()=>(await db.query('SELECT (SELECT jsonb_agg(e ORDER BY id) FROM journal_entry e) AS entries,(SELECT jsonb_agg(l ORDER BY id) FROM journal_line l) AS lines')).rows;
beforeAll(async()=>{db=await owner();await seedWorld(db);await db.query("UPDATE account SET system_key='ACCOUNTS_RECEIVABLE' WHERE id=$1",[W.receivable]);await db.query("INSERT INTO number_sequence(company_id,key,next_value,prefix,padding) VALUES ($1,'JOURNAL_ENTRY',1,'J-',5),($1,'INVOICE',1,'F-',5)",[W.companyA]);app=await appClient();});afterAll(async()=>{await app?.end();await db?.end();});
it('creates exactly the reviewed taxed draft, reserves exact snapshots and leaves the ledger untouched',async()=>{
 const f=await setup('DRAFT119'),before=await ledger(),r=await createProjectTimeInvoice(actor,f.project,f.token,true),d=await getDraft(actor,r.invoiceId);expect(d).toMatchObject({fromTime:true,subtotalCents:25000n,taxTotalCents:3744n,totalCents:28744n});expect(d?.lines).toHaveLength(1);expect(d?.lines[0]).toMatchObject({quantity:'1',unitPrice:'250',description:'Reviewed services'});expect(JSON.stringify(d,(_,v)=>typeof v==='bigint'?String(v):v)).not.toContain('PRIVATE');expect(await ledger()).toEqual(before);
 expect((await getProjectInvoiceChoices(actor,f.project,{from:input.from,to:input.to})).rows).toEqual([]);
 const rows=(await db.query('SELECT source_entry_id,time_entry_id,revision,minutes FROM project_time_invoice_source WHERE batch_id=(SELECT id FROM project_time_invoice WHERE invoice_id=$1)',[r.invoiceId])).rows;expect(rows).toHaveLength(2);for(const row of rows)expect(row).toMatchObject({revision:1,minutes:1});
 for(const id of f.ids){await expect(updateTimeEntry(actor,id,1,{...time,projectId:f.project,minutes:2})).rejects.toSatisfy(e=>databaseRuleOf(e)==='AL004');await expect(deleteTimeEntry(actor,id,1,true)).rejects.toSatisfy(e=>databaseRuleOf(e)==='AL004');}
 const draft=d!;await expect(saveDraft(actor,{contactId:draft.contactId,issueDate:draft.issueDate,dueDate:draft.dueDate,revision:draft.revision,lines:draft.lines},draft.id)).rejects.toMatchObject({key:'projectInvoice.frozen'});
});
it('makes same-key concurrent confirmations idempotent and refuses a competing preview',async()=>{
 const f=await setup('RACE119'),other=await previewProjectTimeInvoice(actor,f.project,{...input,entries:f.entries});const results=await Promise.all([createProjectTimeInvoice(actor,f.project,f.token,true),createProjectTimeInvoice(actor,f.project,f.token,true)]);expect(results[0]).toEqual(results[1]);
 await expect(createProjectTimeInvoice(actor,f.project,other.reviewToken!,true)).rejects.toMatchObject({key:'projectInvoice.stale'});expect((await db.query('SELECT count(*)::int AS n FROM project_time_invoice WHERE project_id=$1',[f.project])).rows[0].n).toBe(1);
});
it('releases only when deleting the draft, retains audited history and never resurrects a deleted key',async()=>{
 const f=await setup('DELETE119'),r=await createProjectTimeInvoice(actor,f.project,f.token,true),d=(await getDraft(actor,r.invoiceId))!;await deleteDraft(actor,d.id,d.revision);expect(await getDraft(actor,d.id)).toBeNull();expect((await getProjectInvoiceChoices(actor,f.project,{from:input.from,to:input.to})).rows).toHaveLength(2);await expect(createProjectTimeInvoice(actor,f.project,f.token,true)).rejects.toMatchObject({key:'projectInvoice.deleted'});
 await updateTimeEntry(actor,f.ids[0]!,1,{...time,projectId:f.project,minutes:2});await deleteTimeEntry(actor,f.ids[1]!,1,true);const batch=(await db.query('SELECT id,status,invoice_id,original_invoice_id FROM project_time_invoice WHERE project_id=$1',[f.project])).rows[0];expect(batch).toMatchObject({status:'DRAFT_DELETED',invoice_id:null,original_invoice_id:d.id});expect((await db.query('SELECT count(*)::int AS n FROM project_time_invoice_source WHERE batch_id=$1 AND time_entry_id IS NULL',[batch.id])).rows[0].n).toBe(2);expect((await db.query("SELECT count(*)::int AS n FROM audit_log WHERE entity_type='project_time_invoice' AND entity_id=$1",[batch.id])).rows[0].n).toBe(2);
});
it('retains reservations after posting and voiding, and cannot release a posted source',async()=>{
 const f=await setup('POST119'),r=await createProjectTimeInvoice(actor,f.project,f.token,true),d=(await getDraft(actor,r.invoiceId))!;await postInvoice(actor,d.id,d.revision,input.issueDate);await voidInvoice(actor,d.id,'2026-04-01','Fictional reversal');expect((await getProjectInvoiceChoices(actor,f.project,{from:input.from,to:input.to})).rows).toHaveLength(0);await expect(deleteTimeEntry(actor,f.ids[0]!,1,true)).rejects.toSatisfy(e=>databaseRuleOf(e)==='AL004');
 expect(await sqlstate(()=>inContext(app,asOwnerA,()=>app.query("UPDATE project_time_invoice SET status='DRAFT_DELETED',invoice_id=NULL WHERE original_invoice_id=$1",[d.id])))).toBe('AL004');
});
it('rejects tampering, expiration, missing confirmation, changed time and changed company tax rounding',async()=>{
 const f=await setup('TOKEN119');await expect(createProjectTimeInvoice(actor,f.project,f.token,false)).rejects.toMatchObject({key:'projectInvoice.confirm'});await expect(createProjectTimeInvoice(actor,f.project,f.token+'x',true)).rejects.toMatchObject({key:'projectInvoice.review'});await expect(createProjectTimeInvoice({...actor,userId:W.userAccountant},f.project,f.token,true)).rejects.toMatchObject({key:'projectInvoice.review'});
 const real=Date.now();const spy=vi.spyOn(Date,'now').mockReturnValue(real+31*60*1000);const expired=createProjectTimeInvoice(actor,f.project,f.token,true);spy.mockRestore();await expect(expired).rejects.toMatchObject({key:'projectInvoice.review'});
 await db.query("UPDATE company SET tax_rounding='PER_DOCUMENT' WHERE id=$1",[W.companyA]);try{await expect(createProjectTimeInvoice(actor,f.project,f.token,true)).rejects.toMatchObject({key:'projectInvoice.stale'});}finally{await db.query("UPDATE company SET tax_rounding='PER_LINE' WHERE id=$1",[W.companyA]);}
 await updateTimeEntry(actor,f.ids[0]!,1,{...time,projectId:f.project,minutes:2});await expect(createProjectTimeInvoice(actor,f.project,f.token,true)).rejects.toMatchObject({key:'projectInvoice.stale'});
});
it('protects hidden reservations from Accounting-only writers and blocks raw detach/delete/line changes',async()=>{
 const f=await setup('HIDDEN119'),r=await createProjectTimeInvoice(actor,f.project,f.token,true);
 for(const sql of ['DELETE FROM project_time_invoice_source','UPDATE project_time_invoice_source SET time_entry_id=NULL','DELETE FROM project_time_invoice','UPDATE project_time_invoice SET invoice_id=NULL,status=\'DRAFT_DELETED\'']){const state=await sqlstate(()=>inContext(app,asOwnerA,()=>app.query(sql)));expect(state).toMatch(/AL004|42501/);}
 expect(await sqlstate(()=>inContext(app,asOwnerA,()=>app.query('UPDATE sales_document_line SET unit_price=1 WHERE document_id=$1',[r.invoiceId])))).toBe('AL004');expect(await sqlstate(()=>inContext(app,asOwnerA,()=>app.query('DELETE FROM sales_document WHERE id=$1',[r.invoiceId])))).toBe('AL004');
 await db.query("UPDATE membership SET role='USER',module_access='{\"accounting\":\"write\",\"sales\":\"none\"}' WHERE company_id=$1 AND user_id=$2",[W.companyA,W.userAccountant]);try{expect((await inContext(app,writer,()=>app.query('SELECT id FROM project_time_invoice_source'))).rowCount).toBe(0);await expect(updateTimeEntry(writer,f.ids[0]!,1,{...time,projectId:f.project,minutes:2})).rejects.toSatisfy(e=>databaseRuleOf(e)==='AL004');}finally{await db.query("UPDATE membership SET role='ACCOUNTANT',module_access='{}' WHERE company_id=$1 AND user_id=$2",[W.companyA,W.userAccountant]);}
});
it('requires both write modules for creation while preserving read-only previews and Sales-only draft visibility',async()=>{
 const f=await setup('MODULAR119');
 try{
  await db.query("UPDATE membership SET role='USER',module_access='{\"accounting\":\"read\",\"sales\":\"write\",\"contacts\":\"read\",\"taxes\":\"read\"}' WHERE company_id=$1 AND user_id=$2",[W.companyA,W.userAccountant]);const p=await previewProjectTimeInvoice(writer,f.project,{...input,entries:f.entries});await expect(createProjectTimeInvoice(writer,f.project,p.reviewToken!,true)).rejects.toMatchObject({key:'forbidden'});
  await db.query("UPDATE membership SET module_access=jsonb_set(module_access,'{accounting}','\"write\"') WHERE company_id=$1 AND user_id=$2",[W.companyA,W.userAccountant]);const r=await createProjectTimeInvoice(writer,f.project,p.reviewToken!,true),d=(await getDraft(writer,r.invoiceId))!;
  await db.query("UPDATE membership SET module_access=jsonb_set(module_access,'{accounting}','\"none\"') WHERE company_id=$1 AND user_id=$2",[W.companyA,W.userAccountant]);expect((await getDraft(writer,r.invoiceId))?.fromTime).toBe(true);await expect(deleteDraft(writer,r.invoiceId,d.revision)).rejects.toMatchObject({key:'forbidden'});
  expect(await sqlstate(()=>inContext(app,{companyId:W.companyA,userId:W.userAccountant},()=>app.query('SELECT project_time_invoice_linked($1,$2)',[W.companyB,r.invoiceId])))).toBe('42501');
 }finally{await db.query("UPDATE membership SET role='ACCOUNTANT',module_access='{}' WHERE company_id=$1 AND user_id=$2",[W.companyA,W.userAccountant]);}
});
