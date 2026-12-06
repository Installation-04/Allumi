import { beforeAll,afterAll,it,expect } from 'vitest';
import type pg from 'pg';
import { createProject,previewProjectTimeInvoice,createProjectTimeInvoice } from '@/modules/projects';
import { createTimeEntry,getTimeEntry,getTimeLog,updateTimeEntry,deleteTimeEntry,timeCsv } from '@/modules/time';
import { deleteDraft,getDraft } from '@/modules/sales';
import { owner } from './helpers';
import { W,seedWorld,appClient,inContext,sqlstate } from './world';
let db:pg.Client,app:pg.Client;
const a={companyId:W.companyA,userId:W.userOwnerA},writer={...a,userId:W.userAccountant},reader={...a,userId:W.userReader},b={companyId:W.companyB,userId:W.userOwnerB};
const time={date:'2026-03-01',project:'',person:'Time member',task:'Services',notes:'Internal time note',usage:'BILLABLE' as const,minutes:120};
const filters={from:'2026-03-01',to:'2026-03-31',project:'',usage:'ALL' as const,page:1};
async function setup(code:string,reserve=true){const p=await createProject(a,{code,name:code,description:'',customerId:W.customer}),id=await createTimeEntry(a,{...time,projectId:p}),preview=await previewProjectTimeInvoice(a,p,{...filters,projectRevision:1,issueDate:'2026-03-31',dueDate:'2026-04-30',hourlyRateCents:10000n,accountId:W.sales,taxCodeId:W.taxCodeStandard,description:'PRIVATE-INVOICE-DESCRIPTION',entries:[{id,revision:1}]});const invoice=reserve?await createProjectTimeInvoice(a,p,preview.reviewToken!,true):null;return {p,id,token:preview.reviewToken!,invoice};}
const snapshot=async()=>(await db.query('SELECT (SELECT jsonb_agg(t ORDER BY id) FROM time_entry t) AS times,(SELECT jsonb_agg(d ORDER BY id) FROM sales_document d) AS documents,(SELECT jsonb_agg(e ORDER BY id) FROM journal_entry e) AS entries,(SELECT jsonb_agg(s ORDER BY id) FROM project_time_invoice_source s) AS sources,(SELECT jsonb_agg(a ORDER BY id) FROM audit_log a) AS audit')).rows;
beforeAll(async()=>{db=await owner();await seedWorld(db);app=await appClient();});afterAll(async()=>{await app?.end();await db?.end();});
it('reports current reservation state without Sales or Contacts and preserves CSV/print data',async()=>{
 const f=await setup('VISIBLE120');await db.query("UPDATE membership SET role='USER',module_access='{\"accounting\":\"read\",\"sales\":\"none\",\"contacts\":\"none\",\"taxes\":\"none\",\"audit\":\"none\"}' WHERE company_id=$1 AND user_id=$2",[W.companyA,W.userAccountant]);
 try{
  const before=await snapshot();expect((await getTimeEntry(writer,f.id)).reserved).toBe(true);const log=await getTimeLog(writer,{...filters,projectCode:'VISIBLE120'});expect(log.rows).toHaveLength(1);expect(log.rows[0]?.reserved).toBe(true);expect(log.billableMinutes).toBe(120n);const serialized=JSON.stringify(log,(_,v)=>typeof v==='bigint'?String(v):v);expect(serialized).not.toContain(f.invoice!.invoiceId);expect(serialized).not.toContain('PRIVATE-INVOICE-DESCRIPTION');
  const csv=await getTimeLog(writer,{...filters,projectCode:'VISIBLE120'},{allRows:true}),print=await getTimeLog(writer,{...filters,projectCode:'VISIBLE120'},{forPrint:true});expect(csv.rows[0]?.reserved).toBeUndefined();expect(print.rows[0]?.reserved).toBeUndefined();expect(timeCsv(csv,'en',k=>k)).toBe(timeCsv({...csv,rows:csv.rows.map(r=>({...r,reserved:true}))},'en',k=>k));expect(await snapshot()).toEqual(before);
 }finally{await db.query("UPDATE membership SET role='ACCOUNTANT',module_access='{}' WHERE company_id=$1 AND user_id=$2",[W.companyA,W.userAccountant]);}
});
it('denies foreign, absent and Accounting-none contexts while capping read-only writes',async()=>{
 const f=await setup('ACCESS120');expect((await inContext(app,reader,()=>app.query('SELECT time_entry_reserved($1,$2) AS reserved',[W.companyA,f.id]))).rows).toEqual([{reserved:true}]);expect((await inContext(app,b,()=>app.query('SELECT time_entry_reserved($1,$2) AS reserved',[W.companyB,f.id]))).rows).toEqual([{reserved:false}]);
 for(const ctx of [{},b])expect(await sqlstate(()=>inContext(app,ctx,()=>app.query('SELECT time_entry_reserved($1,$2)',[W.companyA,f.id])))).toBe('42501');
 await db.query("UPDATE membership SET module_access='{\"accounting\":\"none\"}' WHERE company_id=$1 AND user_id=$2",[W.companyA,W.userAccountant]);try{expect(await sqlstate(()=>inContext(app,writer,()=>app.query('SELECT time_entry_reserved($1,$2)',[W.companyA,f.id])))).toBe('42501');await expect(getTimeEntry(writer,f.id)).rejects.toMatchObject({key:'forbidden'});}finally{await db.query("UPDATE membership SET module_access='{}' WHERE company_id=$1 AND user_id=$2",[W.companyA,W.userAccountant]);}
 await expect(updateTimeEntry(reader,f.id,1,{...time,projectId:f.p})).rejects.toMatchObject({key:'forbidden'});
});
it('explains a reservation made after reading and clears the state only after draft deletion',async()=>{
 const f=await setup('STALE120',false);expect((await getTimeEntry(a,f.id)).reserved).toBe(false);const r=await createProjectTimeInvoice(a,f.p,f.token,true),before=await snapshot();await expect(updateTimeEntry(a,f.id,1,{...time,projectId:f.p,minutes:121})).rejects.toMatchObject({key:'time.reserved'});await expect(deleteTimeEntry(a,f.id,1,true)).rejects.toMatchObject({key:'time.reserved'});expect(await snapshot()).toEqual(before);
 const draft=(await getDraft(a,r.invoiceId))!;await deleteDraft(a,draft.id,draft.revision);expect((await getTimeEntry(a,f.id)).reserved).toBe(false);await updateTimeEntry(a,f.id,1,{...time,projectId:f.p,minutes:121});expect((await getTimeEntry(a,f.id)).revision).toBe(2);
});
it('keeps SQL guards independent of the clearer service refusal',async()=>{
 const f=await setup('SQL120');await db.query("UPDATE membership SET role='USER',module_access='{\"accounting\":\"write\",\"sales\":\"none\"}' WHERE company_id=$1 AND user_id=$2",[W.companyA,W.userAccountant]);try{for(const sql of ['UPDATE time_entry SET minutes=minutes+1,revision=revision+1 WHERE id=$1','DELETE FROM time_entry WHERE id=$1'])expect(await sqlstate(()=>inContext(app,writer,()=>app.query(sql,[f.id])))).toBe('AL004');await expect(updateTimeEntry(writer,f.id,1,{...time,projectId:f.p})).rejects.toMatchObject({key:'time.reserved'});}finally{await db.query("UPDATE membership SET role='ACCOUNTANT',module_access='{}' WHERE company_id=$1 AND user_id=$2",[W.companyA,W.userAccountant]);}
});
it('allows only one winner between an edit and confirmation of the previously reviewed version',async()=>{
 for(let i=0;i<3;i++){
  const f=await setup('RACE120-'+i,false),[creation,edit]=await Promise.allSettled([createProjectTimeInvoice(a,f.p,f.token,true),updateTimeEntry(a,f.id,1,{...time,projectId:f.p,minutes:121})]);expect([creation,edit].filter(r=>r.status==='fulfilled')).toHaveLength(1);if(creation.status==='fulfilled'){expect(edit).toMatchObject({status:'rejected',reason:{key:'time.reserved'}});expect((await getTimeEntry(a,f.id)).reserved).toBe(true);}else{expect(creation).toMatchObject({reason:{key:'projectInvoice.stale'}});expect((await getTimeEntry(a,f.id))).toMatchObject({reserved:false,revision:2,minutes:121});}
 }
});
