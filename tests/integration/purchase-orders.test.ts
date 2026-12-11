import { beforeAll,afterAll,it,expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { savePurchaseOrder,getPurchaseOrder,preparePurchaseOrder,confirmPurchaseOrder,closePurchaseOrder,listPurchaseOrders,previewOrderBill,confirmOrderBill,getOrderBillPreviewOptions,getOrderBillingLedger,saveDraft,getDraft,deleteDraft,postBill,voidBill } from '@/modules/purchases';
import { changeMemberRole } from '@/modules/companies';
import { owner } from './helpers';
import { W,seedWorld,appClient,inContext,asOwnerA,asOwnerB,setContext,sqlstate } from './world';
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

it('reserves quantities atomically, rejects a competing bill, and releases only a deleted draft', async () => {
  const id = randomUUID();
  await savePurchaseOrder(actor, id, 0, data);
  await confirmPurchaseOrder(actor, id, (await preparePurchaseOrder(actor, id)).token, true);
  const input = {
    revision: 2, documentDate: '2026-06-01', dueDate: '2026-07-01', supplierReference: 'LINKED-ORDER-BILL',
    lines: [{ index: 0, quantity: '7', accountId: W.expenses }],
  };
  const before = await untouched();
  const [a, b] = await Promise.all([previewOrderBill(actor, id, input), previewOrderBill(actor, id, input)]);
  await expect(confirmOrderBill(actor, id, a.token, false)).rejects.toMatchObject({ key: 'purchaseOrders.confirm' });
  await expect(confirmOrderBill(actor, id, a.token + 'A', true)).rejects.toMatchObject({ key: 'purchaseOrders.review' });
  await expect(confirmOrderBill({ ...actor, userId: W.userAccountant }, id, a.token, true)).rejects.toMatchObject({ key: 'purchaseOrders.review' });
  const results = await Promise.allSettled([confirmOrderBill(actor, id, a.token, true), confirmOrderBill(actor, id, b.token, true)]);
  const winner = results.findIndex(result => result.status === 'fulfilled');
  expect(results.filter(result => result.status === 'fulfilled')).toHaveLength(1);
  const billId = (results[winner] as PromiseFulfilledResult<string>).value;
  const token = winner === 0 ? a.token : b.token;
  expect(await confirmOrderBill(actor, id, token, true)).toBe(billId);
  const bill = (await getDraft(actor, billId))!;
  expect(bill).toMatchObject({ orderId: id, documentDate: input.documentDate, dueDate: input.dueDate,
    supplierReference: input.supplierReference, totalCents: BigInt(a.totalCents) });
  expect((await untouched()).map(({ bills: _bills, ...rest }) => rest)).toEqual(before.map(({ bills: _bills, ...rest }) => rest));
  expect((await getOrderBillPreviewOptions(actor, id)).lines[0]?.remaining).toBe('5.375');
  expect(await getOrderBillingLedger(actor, id)).toMatchObject({
    lines: [{ index: 0, unit: 'KG', ordered: '12375', received: '0', reserved: '7000', remaining: '5375' }],
    entries: [{ documentId: billId, state: 'DRAFT', reference: input.supplierReference }],
  });
  await expect(getOrderBillingLedger({ companyId: W.companyB, userId: W.userOwnerB }, id)).rejects.toMatchObject({ key: 'purchaseOrders.notFound' });
  const reader = { ...actor, userId: W.userReader };
  try {
    for (const accounting of ['none', 'read']) {
      await db.query('UPDATE membership SET module_access=$3::jsonb WHERE company_id=$1 AND user_id=$2',
        [W.companyA, W.userReader, JSON.stringify({ purchases: 'read', accounting })]);
      if (accounting === 'none') await expect(getOrderBillingLedger(reader, id)).rejects.toMatchObject({ key: 'forbidden' });
      else expect((await getOrderBillingLedger(reader, id)).entries[0]).toMatchObject({ documentId: billId, state: 'DRAFT' });
    }
  } finally {
    await db.query("UPDATE membership SET module_access='{}' WHERE company_id=$1 AND user_id=$2", [W.companyA,W.userReader]);
  }

  await expect(previewOrderBill(actor, id, input)).rejects.toMatchObject({ key: 'purchases.orderBillQuantity' });
  await expect(saveDraft(actor, { ...bill, memo: 'Attempted change' }, billId)).rejects.toMatchObject({ key: 'purchases.linkedDraft' });
  expect(await sqlstate(() => inContext(app, asOwnerA, () => app.query(
    "UPDATE purchase_document_line SET description='Forged' WHERE document_id=$1", [billId])))).toBe('AL004');
  expect(await sqlstate(() => inContext(app, asOwnerA, () => app.query(
    'UPDATE order_bill_draft SET document_id=NULL,released_at=now() WHERE document_id=$1', [billId])))).toBe('AL004');
  expect(await sqlstate(() => inContext(app, asOwnerA, () => app.query(
    'UPDATE order_bill_fence SET revision=revision+1 WHERE order_id=$1', [id])))).toBe('AL004');
  expect((await inContext(app, asOwnerB, () => app.query('SELECT id FROM order_bill_draft WHERE document_id=$1', [billId]))).rows).toEqual([]);
  const copiedId = randomUUID();
  expect(await sqlstate(() => inContext(app, asOwnerA, async () => {
    await app.query(`INSERT INTO purchase_document
      (id, company_id, kind, contact_id, document_date, posting_date, due_date, tax_rounding, subtotal_cents,
       tax_total_cents, total_cents, created_by_id, updated_at)
      SELECT $2, company_id, kind, contact_id, document_date, posting_date, due_date, tax_rounding, subtotal_cents,
       tax_total_cents, total_cents, created_by_id, now() FROM purchase_document WHERE id=$1`, [billId, copiedId]);
    await app.query(`INSERT INTO purchase_document_line
      (id,company_id,document_id,position,item_id,description,quantity,unit_price,amount_cents,account_id,tax_code_id)
      SELECT gen_random_uuid(),company_id,$2,position,item_id,description,quantity,unit_price,amount_cents,account_id,tax_code_id
      FROM purchase_document_line WHERE document_id=$1`, [billId, copiedId]);
    await app.query(`INSERT INTO order_bill_draft (id,company_id,order_id,document_id,original_document_id,order_revision,sources,created_by_id)
      SELECT gen_random_uuid(),company_id,order_id,$2,$2,order_revision,sources,created_by_id FROM order_bill_draft WHERE document_id=$1`, [billId, copiedId]);
  }))).toBe('AL004');
  expect(await getDraft(actor, copiedId)).toBeNull();
  const accountant = { ...actor, userId: W.userAccountant };
  try {
    await db.query("UPDATE membership SET module_access='{\"purchases\":\"read\"}' WHERE company_id=$1 AND user_id=$2", [W.companyA,W.userAccountant]);
    const preview = await previewOrderBill(accountant, id, { ...input, lines: [{ ...input.lines[0], quantity: '4' }] });
    await expect(confirmOrderBill(accountant, id, preview.token, true)).rejects.toMatchObject({ key: 'forbidden' });
  } finally {
    await db.query("UPDATE membership SET module_access='{}' WHERE company_id=$1 AND user_id=$2", [W.companyA,W.userAccountant]);
  }
  await deleteDraft(accountant, billId, bill.revision);
  expect((await getOrderBillPreviewOptions(actor, id)).lines[0]?.remaining).toBe('12.375');
  await expect(confirmOrderBill(actor, id, token, true)).rejects.toMatchObject({ key: 'purchaseOrders.stale' });
  expect((await db.query("SELECT document_id, original_document_id, released_at IS NOT NULL AS released FROM order_bill_draft WHERE order_id=$1", [id])).rows)
    .toEqual([{ document_id: null, original_document_id: billId, released: true }]);
  expect(await untouched()).toEqual(before);

  await db.query("INSERT INTO number_sequence(company_id,key,next_value,prefix,padding) VALUES ($1,'JOURNAL_ENTRY',1,'J-',5),($1,'PURCHASE_DOCUMENT',1,'A-',5) ON CONFLICT DO NOTHING", [W.companyA]);
  const replacement = await confirmOrderBill(actor, id, (await previewOrderBill(actor, id, input)).token, true);
  await postBill(actor, replacement, (await getDraft(actor, replacement))!.revision, input.documentDate);
  expect((await getOrderBillingLedger(actor, id)).entries.map(entry => entry.state)).toEqual(['POSTED', 'RELEASED']);

  await voidBill(actor, replacement, '2026-06-02', 'Fictional invoice reversal');
  expect((await getOrderBillPreviewOptions(actor, id)).lines[0]?.remaining).toBe('5.375');
  expect((await db.query('SELECT status FROM purchase_document WHERE id=$1', [replacement])).rows[0].status).toBe('VOID');
  await closePurchaseOrder(actor, id, 2, 'Fictional order closure', true);
  expect(await getOrderBillingLedger(actor, id)).toMatchObject({
    status: 'CANCELLED', lines: [{ reserved: '7000', remaining: '5375' }],
    entries: [{ documentId: replacement, state: 'VOID' }, { documentId: null, state: 'RELEASED' }],
  });

});

it('requires a fresh review after another reservation changes the same line', async () => {
  const id = randomUUID();
  await savePurchaseOrder(actor, id, 0, data);
  await confirmPurchaseOrder(actor, id, (await preparePurchaseOrder(actor, id)).token, true);
  const input = { revision: 2, documentDate: '2026-06-01', lines: [{ index: 0, quantity: '2', accountId: W.expenses }] };
  const earlier = await previewOrderBill(actor, id, input);
  const bill = await confirmOrderBill(actor, id, (await previewOrderBill(actor, id, input)).token, true);
  await expect(confirmOrderBill(actor, id, earlier.token, true)).rejects.toMatchObject({ key: 'purchaseOrders.changed' });
  await deleteDraft(actor, bill, (await getDraft(actor, bill))!.revision);
  await expect(confirmOrderBill(actor, id, earlier.token, true)).rejects.toMatchObject({ key: 'purchaseOrders.changed' });
});

it('rejects overbooking by a direct SQL transaction with an older repeatable-read snapshot', async () => {
  const orderId = randomUUID();
  await savePurchaseOrder(actor, orderId, 0, data);
  await confirmPurchaseOrder(actor, orderId, (await preparePurchaseOrder(actor, orderId)).token, true);
  const template = await saveDraft(actor, {
    contactId: W.supplier, documentDate: '2026-06-01', dueDate: '2026-06-01',
    lines: [{ ...data.lines[0], quantity: '7', accountId: W.expenses }],
  });
  const first = await appClient();
  const second = await appClient();
  const firstId = randomUUID(), secondId = randomUUID();
  const reserve = async (connection: pg.Client, id: string) => {
    await connection.query(`INSERT INTO purchase_document
      (id,company_id,kind,contact_id,document_date,posting_date,due_date,tax_rounding,subtotal_cents,tax_total_cents,total_cents,created_by_id,updated_at)
      SELECT $2,company_id,kind,contact_id,document_date,posting_date,due_date,tax_rounding,subtotal_cents,tax_total_cents,total_cents,created_by_id,now()
      FROM purchase_document WHERE id=$1`, [template, id]);
    await connection.query(`INSERT INTO purchase_document_line
      (id,company_id,document_id,position,item_id,description,quantity,unit_price,amount_cents,account_id,tax_code_id)
      SELECT gen_random_uuid(),company_id,$2,position,item_id,description,quantity,unit_price,amount_cents,account_id,tax_code_id
      FROM purchase_document_line WHERE document_id=$1`, [template, id]);
    await connection.query(`INSERT INTO purchase_document_tax
      (id,company_id,document_id,tax_id,rate,base_cents,amount_cents,recoverable_cents)
      SELECT gen_random_uuid(),company_id,$2,tax_id,rate,base_cents,amount_cents,recoverable_cents
      FROM purchase_document_tax WHERE document_id=$1`, [template, id]);
    await connection.query(`INSERT INTO order_bill_draft
      (id,company_id,order_id,document_id,original_document_id,order_revision,sources,created_by_id)
      VALUES(gen_random_uuid(),$1,$2,$3,$3,2,$4,$5)`,
      [W.companyA, orderId, id, JSON.stringify([{ index: 0, unit: 'KG', milli: '7000' }]), W.userOwnerA]);
  };
  try {
    for (const connection of [first, second]) {
      await connection.query('BEGIN ISOLATION LEVEL REPEATABLE READ');
      await setContext(connection, asOwnerA);
      await connection.query('SELECT id FROM purchase_order WHERE id=$1', [orderId]);
    }
    await reserve(first, firstId);
    await first.query('COMMIT');
    await expect(reserve(second, secondId)).rejects.toMatchObject({ code: '40001' });
    await second.query('ROLLBACK');
    expect(await getDraft(actor, secondId)).toBeNull();
    expect((await getOrderBillPreviewOptions(actor, orderId)).lines[0]?.remaining).toBe('5.375');
    await deleteDraft(actor, firstId, (await getDraft(actor, firstId))!.revision);
  } finally {
    await first.end();
    await second.end();
    await deleteDraft(actor, template, (await getDraft(actor, template))!.revision);
  }
});

it('keeps all line totals while paging linked drafts newest first', async () => {
  const id = randomUUID();
  await savePurchaseOrder(actor, id, 0, data);
  await expect(getOrderBillingLedger(actor, id)).rejects.toMatchObject({ key: 'purchaseOrders.notFound' });
  await confirmPurchaseOrder(actor, id, (await preparePurchaseOrder(actor, id)).token, true);
  const input = { revision: 2, documentDate: '2026-06-01', lines: [{ index: 0, quantity: '0.125', accountId: W.expenses }] };
  const bills = [];
  for (let i = 0; i < 26; i++) {
    const review = await previewOrderBill(actor, id, input);
    bills.push(await confirmOrderBill(actor, id, review.token, true));
  }
  const first = await getOrderBillingLedger(actor, id);
  const second = await getOrderBillingLedger(actor, id, 2);
  expect(first).toMatchObject({ page: 1, pages: 2, lines: [{ reserved: '3250', remaining: '9125' }] });
  expect(first.entries.map(entry => entry.documentId)).toEqual(bills.slice(1).reverse());
  expect(second).toMatchObject({ page: 2, pages: 2, lines: first.lines, entries: [{ documentId: bills[0] }] });
  expect(await getOrderBillingLedger(actor, id, 999)).toEqual(second);
  await expect(getOrderBillingLedger(actor, id, 0)).rejects.toMatchObject({ key: 'purchaseOrders.notFound' });
});
