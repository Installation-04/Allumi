import { beforeAll,afterAll,it,expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { previewPurchaseOrder,getOrderPreviewOptions,orderPreviewCsv } from '@/modules/purchases';
import { saveItem,archiveCatalog } from '@/modules/taxes';
import { enableStock } from '@/modules/stock';
import { owner } from './helpers';
import { W,seedWorld } from './world';
let db:pg.Client;const actor={companyId:W.companyA,userId:W.userOwnerA},input={contactId:W.supplier,date:'2026-03-01',expectedDate:'2026-03-05',reference:'EXAMPLE',memo:'Fictional preview',lines:[{itemId:'',description:'Material',unit:'KG',quantity:'12.375',unitPrice:'10.00',taxCodeId:W.taxCodeStandard}]};
const snapshot=async()=>(await db.query("SELECT (SELECT count(*)::int FROM audit_log) AS audit,(SELECT jsonb_agg(x ORDER BY id) FROM journal_entry x) AS journal,(SELECT jsonb_agg(x ORDER BY id) FROM journal_line x) AS lines,(SELECT jsonb_agg(x ORDER BY id) FROM stock_movement x) AS stock,(SELECT jsonb_agg(x ORDER BY id) FROM purchase_document x) AS purchases,(SELECT jsonb_agg(x ORDER BY company_id,key) FROM number_sequence x) AS numbers")).rows;
beforeAll(async()=>{db=await owner();await seedWorld(db);});afterAll(async()=>{await db?.end();});
it('reads an exact fiscal preview and its selectors without any journal, stock, audit, document or sequence mutation',async()=>{
 const before=await snapshot(),o=await getOrderPreviewOptions(actor),p=await previewPurchaseOrder(actor,input);expect(o.suppliers.some(s=>s.id===W.supplier)).toBe(true);expect(p).toMatchObject({subtotalCents:'12375',taxCents:'1853',totalCents:'14228',rounding:'PER_LINE'});expect(p.lines[0]).toMatchObject({quantity:'12.375',unitPriceCents:'1000',amountCents:'12375'});expect(p.taxes.map(t=>t.amountCents).sort()).toEqual(['1234','619']);expect(JSON.stringify(p)).not.toContain('supplier notes');expect(orderPreviewCsv(p,'en',k=>k)).toContain('12.375');expect(await snapshot()).toEqual(before);
});
it('rejects foreign, archived, anonymized or non-supplier references and unavailable code dates',async()=>{
 for(const contactId of [W.customer,W.otherCustomer,randomUUID()])await expect(previewPurchaseOrder(actor,{...input,contactId})).rejects.toMatchObject({key:'orderPreview.reference'});
 await expect(previewPurchaseOrder({companyId:W.companyB,userId:W.userOwnerB},input)).rejects.toMatchObject({key:'orderPreview.reference'});
 await expect(previewPurchaseOrder(actor,{...input,lines:[{...input.lines[0],taxCodeId:randomUUID()}]})).rejects.toMatchObject({key:'orderPreview.reference'});
 await expect(previewPurchaseOrder(actor,{...input,date:'2000-01-01'})).rejects.toMatchObject({key:'orderPreview.rate'});
 try{await db.query('UPDATE contact SET is_active=false WHERE id=$1',[W.supplier]);await expect(previewPurchaseOrder(actor,input)).rejects.toMatchObject({key:'orderPreview.reference'});}finally{await db.query('UPDATE contact SET is_active=true WHERE id=$1',[W.supplier]);}
});
it('enforces an active item and its fixed physical unit without enabling or moving inventory',async()=>{
 const id=await saveItem(actor,{code:'ORDER125',name:'Material example',description:'',unitPrice:'999',incomeAccountId:'',expenseAccountId:'',defaultTaxCodeId:''});await enableStock(actor,id,'KG',randomUUID(),true);const data={...input,lines:[{...input.lines[0],itemId:id}]},before=await snapshot();expect((await previewPurchaseOrder(actor,data)).lines[0]).toMatchObject({unitPriceCents:'1000',unit:'KG',itemCode:'ORDER125'});expect(await snapshot()).toEqual(before);await expect(previewPurchaseOrder(actor,{...data,lines:[{...data.lines[0],quantity:'1',unit:'UNIT'}]})).rejects.toMatchObject({key:'orderPreview.reference'});await archiveCatalog(actor,'item',id,false);await expect(previewPurchaseOrder(actor,data)).rejects.toMatchObject({key:'orderPreview.reference'});
});
it('allows readers while requiring all four modular read permissions',async()=>{
 const userId=W.userAccountant,reader={companyId:W.companyA,userId};try{await db.query("UPDATE membership SET role='READ_ONLY',module_access='{\"accounting\":\"read\",\"catalog\":\"read\",\"contacts\":\"read\",\"sales\":\"none\",\"taxes\":\"read\"}' WHERE company_id=$1 AND user_id=$2",[W.companyA,userId]);expect((await previewPurchaseOrder(reader,input)).totalCents).toBe('14228');
 for(const moduleKey of ['accounting','catalog','contacts','taxes']){await db.query("UPDATE membership SET module_access=jsonb_set('{\"accounting\":\"read\",\"catalog\":\"read\",\"contacts\":\"read\",\"taxes\":\"read\"}'::jsonb,ARRAY[$3], '\"none\"'::jsonb) WHERE company_id=$1 AND user_id=$2",[W.companyA,userId,moduleKey]);await expect(previewPurchaseOrder(reader,input)).rejects.toMatchObject({key:'forbidden'});await expect(getOrderPreviewOptions(reader)).rejects.toMatchObject({key:'forbidden'});}
 }finally{await db.query("UPDATE membership SET role='ACCOUNTANT',module_access='{}' WHERE company_id=$1 AND user_id=$2",[W.companyA,userId]);}
});

it('applies the company rounding and refuses inactive taxes without writing anything from a preview',async()=>{
 const tiny={...input,lines:Array.from({length:3},()=>({...input.lines[0],unit:'UNIT',quantity:'1',unitPrice:'0.05'}))};
 try{await db.query("UPDATE company SET tax_rounding='PER_DOCUMENT' WHERE id=$1",[W.companyA]);const before=await snapshot();expect(await previewPurchaseOrder(actor,tiny)).toMatchObject({rounding:'PER_DOCUMENT',subtotalCents:'15',taxCents:'2',totalCents:'17'});expect(await snapshot()).toEqual(before);}
 finally{await db.query("UPDATE company SET tax_rounding='PER_LINE' WHERE id=$1",[W.companyA]);}
 try{await db.query('UPDATE tax SET is_active=false WHERE id=$1',[W.gst]);await expect(previewPurchaseOrder(actor,input)).rejects.toMatchObject({key:'orderPreview.rate'});}finally{await db.query('UPDATE tax SET is_active=true WHERE id=$1',[W.gst]);}
});
