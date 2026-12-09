import { beforeAll,afterAll,it,expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { saveItem } from '@/modules/taxes';
import { enableStock,getStock,recordStock } from '@/modules/stock';
import { savePurchaseOrder,preparePurchaseOrder,confirmPurchaseOrder,getPurchaseOrder,closePurchaseOrder,getReceiptLedger,prepareReceipt,confirmReceipt } from '@/modules/purchases';
import { changeMemberRole,operationalProfile } from '@/modules/companies';
import { owner } from './helpers';
import { seedWorld,W,appClient,inContext,asOwnerA,sqlstate } from './world';
let db:pg.Client,app:pg.Client;const actor={companyId:W.companyA,userId:W.userOwnerA};
beforeAll(async()=>{db=await owner();await seedWorld(db);app=await appClient();});afterAll(async()=>{await app?.end();await db?.end();});
async function setup(unit='KG'){
 const item=await saveItem(actor,{name:'Receipt material',code:randomUUID(),description:'',unitPrice:'1',incomeAccountId:'',expenseAccountId:'',defaultTaxCodeId:''}),stock=randomUUID();await enableStock(actor,item,unit,stock,true);
 const id=randomUUID();await savePurchaseOrder(actor,id,0,{contactId:W.supplier,date:'2026-03-01',expectedDate:'',reference:'Receipt example',memo:'',lines:[{itemId:item,description:'Frozen material',unit,quantity:'10',unitPrice:'10',taxCodeId:W.taxCodeStandard}]});await confirmPurchaseOrder(actor,id,(await preparePurchaseOrder(actor,id)).token,true);return {id,item,stock};
}
const input=(amount='3.125')=>({kind:'RECEIPT',lineIndex:0,amount,date:'2026-03-01',reason:'Private order receipt reason',reversesId:''});
const financial=async()=>(await db.query('SELECT (SELECT jsonb_agg(x ORDER BY id) FROM journal_entry x) AS journal,(SELECT jsonb_agg(x ORDER BY id) FROM purchase_document x) AS bills,(SELECT jsonb_agg(x ORDER BY id) FROM journal_line x) AS lines')).rows;
it('receives partially, retries exactly once, reverses atomically and preserves the commercial document and ledger',async()=>{
 const f=await setup(),document=await getPurchaseOrder(actor,f.id),before=await financial(),r=await prepareReceipt(actor,f.id,input());expect(r.preview).toMatchObject({delta:'3125',after:'3125',receivedAfter:'3125',ordered:'10000'});const id=await confirmReceipt(actor,f.id,r.token,true);expect(await confirmReceipt(actor,f.id,r.token,true)).toBe(id);
 expect((await getStock(actor,f.item)).moves[0]).toMatchObject({id,delta:3125n,linked:true});expect((await getStock(actor,f.item)).moves[0]!.reason).not.toContain('Private');expect((await getReceiptLedger(actor,f.id)).lines[0]).toMatchObject({received:'3125',balance:'3125'});
 const inverse=await prepareReceipt(actor,f.id,{...input(''),kind:'REVERSAL',reversesId:id,reason:'Private correction'});const undo=await confirmReceipt(actor,f.id,inverse.token,true);expect(await confirmReceipt(actor,f.id,inverse.token,true)).toBe(undo);expect((await getStock(actor,f.item)).balance).toBe(0n);expect((await getReceiptLedger(actor,f.id)).lines[0]!.received).toBe('0');expect(await getPurchaseOrder(actor,f.id)).toEqual(document);expect(await financial()).toEqual(before);
});
it('rejects manual inverses even with Catalogue alone and prevents forged linked movements or mutable receipts',async()=>{
 const f=await setup(),r=await prepareReceipt(actor,f.id,input()),id=await confirmReceipt(actor,f.id,r.token,true);
 await expect(recordStock(actor,f.item,{requestKey:randomUUID(),kind:'REVERSAL',date:'2026-03-01',amount:'',before:'3125',reason:'Manual bypass',reversesId:id},true)).rejects.toMatchObject({key:'stock.linked'});
 const buyer={companyId:W.companyA,userId:W.userReader},member=(await db.query('SELECT id FROM membership WHERE company_id=$1 AND user_id=$2',[W.companyA,W.userReader])).rows[0].id;
 try{const p=operationalProfile('catalogWriter');await changeMemberRole(actor,member,p.role,p.moduleAccess);expect((await getStock(buyer,f.item)).moves[0]!.linked).toBe(true);await expect(getReceiptLedger(buyer,f.id)).rejects.toMatchObject({key:'forbidden'});await expect(recordStock(buyer,f.item,{requestKey:randomUUID(),kind:'REVERSAL',date:'2026-03-01',amount:'',before:'3125',reason:'Bypass without commercial read',reversesId:id},true)).rejects.toMatchObject({key:'stock.linked'});
 expect(await sqlstate(()=>inContext(app,buyer,()=>app.query("INSERT INTO stock_movement(id,company_id,stock_id,request_key,kind,work_date,delta,balance_before,reason,reverses_id,created_by_id) VALUES(gen_random_uuid(),$1,$2,gen_random_uuid(),'REVERSAL','2026-03-01',-3125,3125,'Bypass',$3,$4)",[W.companyA,f.stock,id,W.userReader])))).toBe('AL004');
 }finally{await db.query("UPDATE membership SET role='READ_ONLY',module_access='{}' WHERE id=$1",[member]);}
 for(const sql of ['UPDATE order_receipt SET reason=reason WHERE id=$1','DELETE FROM order_receipt WHERE id=$1'])expect(await sqlstate(()=>inContext(app,asOwnerA,()=>app.query(sql,[id])))).not.toBeNull();
 expect(await sqlstate(()=>inContext(app,asOwnerA,()=>app.query("INSERT INTO stock_movement(id,company_id,stock_id,request_key,kind,work_date,delta,balance_before,reason,created_by_id,order_receipt_id) VALUES($1,$2,$3,$1,'RECEIPT','2026-03-01',1,3125,'Forged link',$4,$1)",[randomUUID(),W.companyA,f.stock,W.userOwnerA])))).toBe('AL004');
});
it('requires both writes, caps viewers, and enforces tenant and signed-member scope',async()=>{
 const f=await setup(),who={companyId:W.companyA,userId:W.userAccountant},m=(await db.query('SELECT id FROM membership WHERE company_id=$1 AND user_id=$2',[W.companyA,W.userAccountant])).rows[0].id,p=operationalProfile('buyer');
 try{await changeMemberRole(actor,m,p.role,p.moduleAccess);expect((await getReceiptLedger(who,f.id)).count).toBe(0);await expect(prepareReceipt(who,f.id,input())).rejects.toMatchObject({key:'forbidden'});await changeMemberRole(actor,m,'USER',{...p.moduleAccess,catalog:'write'});const r=await prepareReceipt(who,f.id,input());await expect(confirmReceipt(actor,f.id,r.token,true)).rejects.toMatchObject({key:'orderReceipts.review'});await confirmReceipt(who,f.id,r.token,true);await changeMemberRole(actor,m,'READ_ONLY',{...p.moduleAccess,catalog:'write'});await expect(prepareReceipt(who,f.id,input())).rejects.toMatchObject({key:'forbidden'});
 }finally{await db.query("UPDATE membership SET role='ACCOUNTANT',module_access='{}' WHERE id=$1",[m]);}
 await expect(getReceiptLedger({companyId:W.companyB,userId:W.userOwnerB},f.id)).rejects.toMatchObject({key:'orderReceipts.notFound'});
});
it('refuses over-receipt, changed history including net-zero ABA, stale concurrent confirmation and invalid units/dates',async()=>{
 const f=await setup();for(const data of [input('10.001'),{...input(),date:'2099-03-01'}])await expect(prepareReceipt(actor,f.id,data)).rejects.toBeTruthy();const a=await prepareReceipt(actor,f.id,input()),b=await prepareReceipt(actor,f.id,input('8'));await confirmReceipt(actor,f.id,a.token,true);await expect(confirmReceipt(actor,f.id,b.token,true)).rejects.toMatchObject({key:'orderReceipts.stale'});
 const stale=await prepareReceipt(actor,f.id,input('1'));await recordStock(actor,f.item,{requestKey:randomUUID(),kind:'RECEIPT',date:'2026-03-01',amount:'1',before:'3125',reason:'Manual addition'},true);await recordStock(actor,f.item,{requestKey:randomUUID(),kind:'ISSUE',date:'2026-03-01',amount:'1',before:'4125',reason:'Manual consumption'},true);await expect(confirmReceipt(actor,f.id,stale.token,true)).rejects.toMatchObject({key:'orderReceipts.stale'});
 const unit=await setup('UNIT');await expect(prepareReceipt(actor,unit.id,input('0.1'))).rejects.toMatchObject({key:'orderReceipts.quantity'});
});
it('allows correction after commercial cancellation, refuses consumed or archived stock and leaves failed attempts atomic',async()=>{
 const f=await setup(),r=await prepareReceipt(actor,f.id,input()),id=await confirmReceipt(actor,f.id,r.token,true);await closePurchaseOrder(actor,f.id,2,'Commercial cancellation only',true);expect((await getStock(actor,f.item)).balance).toBe(3125n);await expect(prepareReceipt(actor,f.id,input())).rejects.toMatchObject({key:'orderReceipts.closed'});
 await recordStock(actor,f.item,{requestKey:randomUUID(),kind:'ISSUE',date:'2026-03-01',amount:'1',before:'3125',reason:'Used stock'},true);const inverse={...input(''),kind:'REVERSAL',reversesId:id};await expect(prepareReceipt(actor,f.id,inverse)).rejects.toMatchObject({key:'orderReceipts.balance'});expect((await getReceiptLedger(actor,f.id)).count).toBe(1);
 await recordStock(actor,f.item,{requestKey:randomUUID(),kind:'RECEIPT',date:'2026-03-01',amount:'1',before:'2125',reason:'Replacement stock'},true);const undo=await prepareReceipt(actor,f.id,inverse);await db.query('UPDATE item SET is_active=false WHERE id=$1',[f.item]);await expect(confirmReceipt(actor,f.id,undo.token,true)).rejects.toMatchObject({key:'orderReceipts.stale'});await db.query('UPDATE item SET is_active=true WHERE id=$1',[f.item]);await confirmReceipt(actor,f.id,(await prepareReceipt(actor,f.id,inverse)).token,true);expect((await getStock(actor,f.item)).balance).toBe(0n);
});

it('serializes competing tokens and makes concurrent retries idempotent',async()=>{
 const f=await setup(),a=await prepareReceipt(actor,f.id,input()),b=await prepareReceipt(actor,f.id,input('2'));
 const result=await Promise.all([confirmReceipt(actor,f.id,a.token,true),confirmReceipt(actor,f.id,a.token,true)]);expect(result[0]).toBe(result[1]);await expect(confirmReceipt(actor,f.id,b.token,true)).rejects.toMatchObject({key:'orderReceipts.stale'});expect((await getReceiptLedger(actor,f.id)).count).toBe(1);
});
it('refuses invalid SQL after generated stock insertion with no orphan or audit, and guards raw line/tenant/quantity constraints',async()=>{
 const f=await setup(),before=(await db.query('SELECT (SELECT count(*)::int FROM stock_movement) AS stock,(SELECT count(*)::int FROM order_receipt) AS receipts,(SELECT count(*)::int FROM audit_log) AS audit')).rows;
 const sql="INSERT INTO order_receipt(id,company_id,order_id,line_index,stock_id,kind,delta,work_date,balance_before,received_before,reason,created_by_id) VALUES($1,$2,$3,$4,$5,'RECEIPT',$6,$7,0,0,$8,$9)";
 for(const [line,delta,date,reason]of [[0,10001,'2026-03-01','Too much'],[50,1,'2026-03-01','Wrong line'],[0,1,'2099-01-01','Future'],[0,1,'2026-03-01','Invalid\u0001private reason']])expect(await sqlstate(()=>inContext(app,asOwnerA,()=>app.query(sql,[randomUUID(),W.companyA,f.id,line,f.stock,delta,date,reason,W.userOwnerA])))).not.toBeNull();
 expect((await db.query('SELECT (SELECT count(*)::int FROM stock_movement) AS stock,(SELECT count(*)::int FROM order_receipt) AS receipts,(SELECT count(*)::int FROM audit_log) AS audit')).rows).toEqual(before);
 const other={companyId:W.companyB,userId:W.userOwnerB};expect(await sqlstate(()=>inContext(app,other,()=>app.query(sql,[randomUUID(),W.companyA,f.id,0,f.stock,1,'2026-03-01','Cross company',W.userOwnerB])))).not.toBeNull();
});
it('expires previews, rejects tampering and confirmation omission, and hides private receipt audit from financial-only auditors',async()=>{
 const f=await setup(),r=await prepareReceipt(actor,f.id,input());await expect(confirmReceipt(actor,f.id,r.token,false)).rejects.toMatchObject({key:'orderReceipts.confirm'});await expect(confirmReceipt(actor,f.id,r.token+'x',true)).rejects.toMatchObject({key:'orderReceipts.review'});
 const {vi}=await import('vitest'),now=Date.now();try{vi.spyOn(Date,'now').mockReturnValue(now+1800001);await expect(confirmReceipt(actor,f.id,r.token,true)).rejects.toMatchObject({key:'orderReceipts.review'});}finally{vi.restoreAllMocks();}
 const id=await confirmReceipt(actor,f.id,r.token,true);const who={companyId:W.companyA,userId:W.userAccountant};
 expect((await inContext(app,who,()=>app.query("SELECT * FROM audit_log WHERE entity_type='order_receipt' AND entity_id=$1",[id]))).rows).toEqual([]);
 expect((await db.query("SELECT count(*)::int AS n FROM audit_log WHERE entity_type='stock_movement' AND entity_id=$1 AND to_jsonb(audit_log)::text LIKE '%Private order receipt reason%'",[id])).rows[0].n).toBe(0);
});
it('paginates the complete immutable log and exports every entry with safe spreadsheet cells',async()=>{
 const f=await setup();await inContext(app,asOwnerA,async()=>{for(let i=0;i<51;i++)await app.query("INSERT INTO order_receipt(id,company_id,order_id,line_index,stock_id,kind,delta,work_date,balance_before,received_before,reason,created_by_id) VALUES(gen_random_uuid(),$1,$2,0,$3,'RECEIPT',1,'2026-03-01',$4,$4,$5,$6)",[W.companyA,f.id,f.stock,i,i===0?'=HYPERLINK("bad")':'Fictional reason',W.userOwnerA]);},{commit:true});
 const a=await getReceiptLedger(actor,f.id),b=await getReceiptLedger(actor,f.id,999),all=await getReceiptLedger(actor,f.id,1,true);expect(a).toMatchObject({count:51,page:1,pages:2});expect(a.entries).toHaveLength(50);expect(b).toMatchObject({page:2});expect(b.entries).toHaveLength(1);expect(all.entries).toHaveLength(51);expect(all.lines[0]!.received).toBe('51');
 const {receiptsCsv}=await import('@/modules/purchases');const csv=receiptsCsv(all,'en',k=>k);expect(csv).toContain("'=HYPERLINK");expect(()=>receiptsCsv(a,'en',k=>k)).toThrow('Incomplete');
});
