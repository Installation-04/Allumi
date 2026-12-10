import { beforeAll,afterAll,it,expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { savePurchaseOrder,getPurchaseOrder,preparePurchaseOrder,confirmPurchaseOrder,closePurchaseOrder,listPurchaseOrders,previewOrderBill,saveDraft,getDraft } from '@/modules/purchases';
import { changeMemberRole } from '@/modules/companies';
import { owner } from './helpers';
import { W,seedWorld,appClient,inContext,asOwnerA,asOwnerB,sqlstate } from './world';
let db:pg.Client,app:pg.Client;const actor={companyId:W.companyA,userId:W.userOwnerA},data={contactId:W.supplier,date:'2026-03-01',expectedDate:'2026-03-05',reference:'TEST',memo:'Fictional purchase order',lines:[{itemId:'',description:'Material example',unit:'KG',quantity:'12,375',unitPrice:'10',taxCodeId:W.taxCodeStandard}]};
const untouched=async()=>(await db.query('SELECT (SELECT jsonb_agg(x ORDER BY id) FROM journal_entry x) AS entries,(SELECT jsonb_agg(x ORDER BY id) FROM journal_line x) AS lines,(SELECT jsonb_agg(x ORDER BY id) FROM stock_movement x) AS stock,(SELECT jsonb_agg(x ORDER BY id) FROM purchase_document x) AS bills')).rows;
beforeAll(async()=>{db=await owner();await seedWorld(db);app=await appClient();});afterAll(async()=>{await app?.end();await db?.end();});
it('saves a canonical audited draft, confirms once with an exact SQL snapshot, and closes without posting or receiving',async()=>{
 const id=randomUUID(),before=await untouched();await savePurchaseOrder(actor,id,0,data);expect(await savePurchaseOrder(actor,id,0,data)).toBe(id);expect(await getPurchaseOrder(actor,id)).toMatchObject({status:'DRAFT',revision:1,number:null,snapshot:null,payload:{lines:[{quantity:'12.375',unitPrice:'10.00'}]}});
 const review=await preparePurchaseOrder(actor,id);expect(review.preview.totalCents).toBe('14228');await confirmPurchaseOrder(actor,id,review.token,true);expect(await confirmPurchaseOrder(actor,id,review.token,true)).toBe(id);const order=await getPurchaseOrder(actor,id);expect(order).toMatchObject({status:'CONFIRMED',revision:2,number:'PO-000001',snapshot:review.preview});await closePurchaseOrder(actor,id,2,'Fictional cancellation',true);expect(await closePurchaseOrder(actor,id,2,'Fictional cancellation',true)).toBe(id);expect(await getPurchaseOrder(actor,id)).toMatchObject({status:'CANCELLED',revision:3,snapshot:review.preview});expect(await untouched()).toEqual(before);
});
it('rejects stale edits, signed preview changes, missing confirmation and cross-user tokens',async()=>{
 const id=randomUUID();await savePurchaseOrder(actor,id,0,data);const old=await preparePurchaseOrder(actor,id);await savePurchaseOrder(actor,id,1,{...data,reference:'UPDATED'});await expect(savePurchaseOrder(actor,id,1,data)).rejects.toMatchObject({key:'purchaseOrders.stale'});await expect(confirmPurchaseOrder(actor,id,old.token,true)).rejects.toMatchObject({key:'purchaseOrders.stale'});const current=await preparePurchaseOrder(actor,id);await expect(confirmPurchaseOrder(actor,id,current.token,false)).rejects.toMatchObject({key:'purchaseOrders.confirm'});await expect(confirmPurchaseOrder(actor,id,current.token+'x',true)).rejects.toMatchObject({key:'purchaseOrders.review'});await expect(confirmPurchaseOrder({...actor,userId:W.userAccountant},id,current.token,true)).rejects.toMatchObject({key:'purchaseOrders.review'});
 try{await db.query("UPDATE contact SET display_name='Changed supplier' WHERE id=$1",[W.supplier]);await expect(confirmPurchaseOrder(actor,id,current.token,true)).rejects.toMatchObject({key:'purchaseOrders.changed'});}finally{await db.query("UPDATE contact SET display_name='Fournisseur A' WHERE id=$1",[W.supplier]);}
 expect(await getPurchaseOrder(actor,id)).toMatchObject({status:'DRAFT',revision:2,number:null});await closePurchaseOrder(actor,id,2,'Discard test',true);expect(await getPurchaseOrder(actor,id)).toMatchObject({status:'DISCARDED',revision:3});
});
it('serializes competing confirmation and keeps distinct order numbers without a journal',async()=>{
 const ids=[randomUUID(),randomUUID()];for(const id of ids)await savePurchaseOrder(actor,id,0,data);const [a,b]=await Promise.all(ids.map(id=>preparePurchaseOrder(actor,id)));await Promise.all([confirmPurchaseOrder(actor,ids[0]!,a!.token,true),confirmPurchaseOrder(actor,ids[0]!,a!.token,true),confirmPurchaseOrder(actor,ids[1]!,b!.token,true)]);const rows=await Promise.all(ids.map(id=>getPurchaseOrder(actor,id)));expect(new Set(rows.map(x=>x.number)).size).toBe(2);expect(rows.every(x=>x.revision===2)).toBe(true);
});
it('supports an explicitly configured buyer without Accounting and preserves read-only and disabled-module caps',async()=>{
 const buyer={companyId:W.companyA,userId:W.userAccountant},member=(await db.query('SELECT id FROM membership WHERE company_id=$1 AND user_id=$2',[W.companyA,W.userAccountant])).rows[0].id;
 try{await changeMemberRole(actor,member,'USER',{purchases:'write',contacts:'read',catalog:'read',taxes:'read',accounting:'none',sales:'none',audit:'none'});const id=randomUUID();await savePurchaseOrder(buyer,id,0,data);const r=await preparePurchaseOrder(buyer,id);await confirmPurchaseOrder(buyer,id,r.token,true);expect((await getPurchaseOrder(buyer,id)).number).not.toBeNull();
 await db.query("UPDATE membership SET role='READ_ONLY' WHERE id=$1",[member]);expect((await listPurchaseOrders(buyer,'','ALL')).rows.length).toBeGreaterThan(0);await expect(savePurchaseOrder(buyer,randomUUID(),0,data)).rejects.toMatchObject({key:'forbidden'});
 await db.query("UPDATE membership SET module_access=jsonb_set(module_access,'{purchases}','\"none\"') WHERE id=$1",[member]);await expect(getPurchaseOrder(buyer,id)).rejects.toMatchObject({key:'forbidden'});
 }finally{await db.query("UPDATE membership SET role='ACCOUNTANT',module_access='{}' WHERE id=$1",[member]);}
});
it('enforces tenant, immutable confirmed content and a trigger-only counter against SQL mutation',async()=>{
 const id=randomUUID();await savePurchaseOrder(actor,id,0,data);await confirmPurchaseOrder(actor,id,(await preparePurchaseOrder(actor,id)).token,true);
 for(const sql of ["UPDATE purchase_order SET payload=jsonb_set(payload,'{reference}','\"FORGED\"'),revision=revision+1 WHERE id=$1","UPDATE purchase_order SET snapshot='{}',revision=revision+1 WHERE id=$1","UPDATE purchase_order SET number='PO-FORGED',revision=revision+1 WHERE id=$1","DELETE FROM purchase_order WHERE id=$1"]){expect(await sqlstate(()=>inContext(app,asOwnerA,()=>app.query(sql,[id])))).not.toBeNull();}
 expect(await sqlstate(()=>inContext(app,asOwnerA,()=>app.query('UPDATE purchase_order_counter SET next_value=next_value+1 WHERE company_id=$1',[W.companyA])))).toBe('AL004');
 expect((await inContext(app,asOwnerB,()=>app.query('SELECT * FROM purchase_order WHERE id=$1',[id]))).rows).toEqual([]);await expect(getPurchaseOrder({companyId:W.companyB,userId:W.userOwnerB},id)).rejects.toMatchObject({key:'purchaseOrders.notFound'});
});

it('matches SQL and JS snapshots for per-document rounding, exempt lines and large exact quantities',async()=>{
 try{await db.query("UPDATE company SET tax_rounding='PER_DOCUMENT' WHERE id=$1",[W.companyA]);
 for(const lines of [Array.from({length:3},()=>({...data.lines[0]!,unit:'UNIT',quantity:'1',unitPrice:'0.05'})),[{...data.lines[0]!,quantity:'1000000000000',unitPrice:'0.01'}],[{...data.lines[0]!,taxCodeId:W.taxCodeExempt},{...data.lines[0]!,quantity:'0.001',unitPrice:'0.01'}]]){
  const id=randomUUID();await savePurchaseOrder(actor,id,0,{...data,lines});const r=await preparePurchaseOrder(actor,id);await confirmPurchaseOrder(actor,id,r.token,true);expect((await getPurchaseOrder(actor,id)).snapshot).toEqual(r.preview);
 }
 }finally{await db.query("UPDATE company SET tax_rounding='PER_LINE' WHERE id=$1",[W.companyA]);}
});
it('keeps snapshots frozen after reference changes and rejects expired reviews without changing counters',async()=>{
 const id=randomUUID();await savePurchaseOrder(actor,id,0,data);const r=await preparePurchaseOrder(actor,id);const {vi}=await import('vitest'),now=Date.now();try{vi.spyOn(Date,'now').mockReturnValue(now+1800001);await expect(confirmPurchaseOrder(actor,id,r.token,true)).rejects.toMatchObject({key:'purchaseOrders.review'});}finally{vi.restoreAllMocks();}
 await confirmPurchaseOrder(actor,id,r.token,true);const frozen=(await getPurchaseOrder(actor,id)).snapshot;
 try{await db.query('UPDATE contact SET is_active=false WHERE id=$1',[W.supplier]);expect((await getPurchaseOrder(actor,id)).snapshot).toEqual(frozen);await closePurchaseOrder(actor,id,2,'Cancelled archived supplier order',true);expect((await getPurchaseOrder(actor,id)).snapshot).toEqual(frozen);}finally{await db.query('UPDATE contact SET is_active=true WHERE id=$1',[W.supplier]);}
});
it('refuses malformed raw draft quantities, forged snapshots and foreign scope, with no partial allocation',async()=>{
 const {canonicalOrder}=await import('@/modules/purchases'),canonical=canonicalOrder(data);
 for(const l of [{...canonical.lines[0]!,quantity:'0'},{...canonical.lines[0]!,quantity:'1.0001'},{...canonical.lines[0]!,unit:'UNIT',quantity:'0.1'},{...canonical.lines[0]!,unitPrice:'-1.00'},{...canonical.lines[0]!,taxCodeId:'00000000-0000-7000-8000-999999999999'}]){
 const payload={...canonical,lines:[l]};expect(await sqlstate(()=>inContext(app,asOwnerA,()=>app.query('INSERT INTO purchase_order(id,company_id,contact_id,payload,created_by_id,updated_at) VALUES(gen_random_uuid(),$1,$2,$3,$4,now())',[W.companyA,W.supplier,JSON.stringify(payload),W.userOwnerA])))).not.toBeNull();}
 expect(await sqlstate(()=>inContext(app,asOwnerB,()=>app.query('INSERT INTO purchase_order(id,company_id,contact_id,payload,created_by_id,updated_at) VALUES(gen_random_uuid(),$1,$2,$3,$4,now())',[W.companyA,W.supplier,JSON.stringify(canonical),W.userOwnerB])))).toBe('42501');
});
it('hides commercial audit content from auditors without order permission',async()=>{
 const id=randomUUID();await savePurchaseOrder(actor,id,0,data);const ctx={companyId:W.companyA,userId:W.userAccountant};try{
 await db.query("UPDATE membership SET module_access='{\"audit\":\"read\",\"purchases\":\"none\"}' WHERE company_id=$1 AND user_id=$2",[W.companyA,W.userAccountant]);expect((await inContext(app,ctx,()=>app.query("SELECT * FROM audit_log WHERE entity_type='purchase_order' AND entity_id=$1",[id]))).rows).toEqual([]);
 await db.query("UPDATE membership SET module_access='{\"audit\":\"read\",\"purchases\":\"read\"}' WHERE company_id=$1 AND user_id=$2",[W.companyA,W.userAccountant]);expect((await inContext(app,ctx,()=>app.query("SELECT * FROM audit_log WHERE entity_type='purchase_order' AND entity_id=$1",[id]))).rows.length).toBeGreaterThan(0);
 }finally{await db.query("UPDATE membership SET module_access='{}' WHERE company_id=$1 AND user_id=$2",[W.companyA,W.userAccountant]);}
});

it('rolls back the number, audit and reference mutation when SQL confirmation differs from the reviewed snapshot',async()=>{
 const id=randomUUID();await savePurchaseOrder(actor,id,0,data);const r=await preparePurchaseOrder(actor,id),before=(await db.query("SELECT (SELECT name FROM company WHERE id=$1) AS name,(SELECT jsonb_agg(x ORDER BY company_id) FROM purchase_order_counter x) AS counters,(SELECT count(*)::int FROM audit_log) AS audit",[W.companyA])).rows;
 await db.query("CREATE FUNCTION test_order_reference_change() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.status='CONFIRMED' THEN UPDATE company SET name=name||' changed during confirmation' WHERE id=NEW.company_id; END IF; RETURN NEW; END $$; CREATE TRIGGER aa_test_order_reference_change BEFORE UPDATE ON purchase_order FOR EACH ROW EXECUTE FUNCTION test_order_reference_change()");
 try{await expect(confirmPurchaseOrder(actor,id,r.token,true)).rejects.toMatchObject({key:'purchaseOrders.changed'});expect((await db.query("SELECT (SELECT name FROM company WHERE id=$1) AS name,(SELECT jsonb_agg(x ORDER BY company_id) FROM purchase_order_counter x) AS counters,(SELECT count(*)::int FROM audit_log) AS audit",[W.companyA])).rows).toEqual(before);expect(await getPurchaseOrder(actor,id)).toMatchObject({status:'DRAFT',revision:1,number:null});}
 finally{await db.query('DROP TRIGGER aa_test_order_reference_change ON purchase_order; DROP FUNCTION test_order_reference_change()');}
});

it('matches text guards on raw writes while allowing multiline commercial notes',async()=>{
 const {canonicalOrder}=await import('@/modules/purchases'),canonical=canonicalOrder(data);
 for(const payload of [{...canonical,memo:'bad\u0001note'},{...canonical,reference:'bad\u2028reference'},{...canonical,lines:[{...canonical.lines[0]!,description:'bad\u2029line'}]}])expect(await sqlstate(()=>inContext(app,asOwnerA,()=>app.query('INSERT INTO purchase_order(id,company_id,contact_id,payload,created_by_id,updated_at) VALUES(gen_random_uuid(),$1,$2,$3,$4,now())',[W.companyA,W.supplier,JSON.stringify(payload),W.userOwnerA])))).toBe('AL004');
 const id=randomUUID();await savePurchaseOrder(actor,id,0,{...data,memo:'Line one\nLine two\ttext'});const r=await preparePurchaseOrder(actor,id);await confirmPurchaseOrder(actor,id,r.token,true);expect((await getPurchaseOrder(actor,id)).snapshot?.memo).toBe('Line one\nLine two\ttext');
});

it('previews a partial bill with the same dated taxes as an ordinary draft, without mutating the order, stock or ledger', async () => {
  const id = randomUUID();
  await savePurchaseOrder(actor, id, 0, data);
  const input = {
    revision: 2, documentDate: '2026-03-04',
    lines: [{ index: 0, quantity: '3,125', accountId: W.expenses }],
  };
  await expect(previewOrderBill(actor, id, input)).rejects.toMatchObject({ key: 'purchaseOrders.closed' });
  await confirmPurchaseOrder(actor, id, (await preparePurchaseOrder(actor, id)).token, true);
  const order = await getPurchaseOrder(actor, id);
  const before = await untouched();
  const preview = await previewOrderBill(actor, id, input);
  expect(preview).toMatchObject({ subtotalCents: '3125', lines: [{ quantity: '3,125', unit: 'KG' }] });
  await expect(previewOrderBill(actor, id, { ...input, revision: 1 })).rejects.toMatchObject({ key: 'purchaseOrders.stale' });
  await expect(previewOrderBill(actor, id, { ...input, lines: [{ ...input.lines[0], quantity: '12.376' }] })).rejects.toMatchObject({ key: 'purchases.invalid' });
  await expect(previewOrderBill(actor, id, { ...input, lines: [...input.lines, ...input.lines] })).rejects.toMatchObject({ key: 'purchases.invalid' });
  await expect(previewOrderBill({ companyId: W.companyB, userId: W.userOwnerB }, id, input)).rejects.toMatchObject({ key: 'purchaseOrders.notFound' });
  expect(await getPurchaseOrder(actor, id)).toEqual(order);
  expect(await untouched()).toEqual(before);

  const draftId = await saveDraft(actor, {
    contactId: W.supplier, documentDate: input.documentDate, dueDate: input.documentDate,
    lines: [{ ...data.lines[0], quantity: input.lines[0]!.quantity, accountId: W.expenses }],
  });
  const draft = await getDraft(actor, draftId);
  expect(preview.totalCents).toBe(String(draft?.totalCents));
  expect(preview.taxes).toEqual(draft?.taxes.map(tax => ({ code: tax.code, amountCents: String(tax.amountCents) })));
  await closePurchaseOrder(actor, id, 2, 'Preview test complete', true);
  await expect(previewOrderBill(actor, id, input)).rejects.toMatchObject({ key: 'purchaseOrders.closed' });
});
