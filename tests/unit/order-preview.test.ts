import { it,expect } from 'vitest';
import { orderPreviewSchema,orderAmounts,orderPreviewCsv,orderPriceCents,type OrderPreview } from '@/modules/purchases/client';
const id='00000000-0000-7000-8000-000000000001',input={contactId:id,date:'2026-12-01',expectedDate:'',reference:'',memo:'',lines:[{itemId:'',description:'Example',unit:'KG' as const,quantity:'12,375',unitPrice:'10,00',taxCodeId:id}]};
it('validates bounded exact quantities, whole pieces, prices, dates and multiline notes without throwing',()=>{
 expect(orderPreviewSchema.safeParse({...input,memo:'Line one\nLine two'}).success).toBe(true);expect(orderPriceCents('10.01')).toBe(1001n);
 for(const quantity of ['','bad','1e3','-1','0','1.0001','1000000000000.001'])expect(orderPreviewSchema.safeParse({...input,lines:[{...input.lines[0],quantity,unit:'UNIT'}]}).success).toBe(false);
 for(const unitPrice of ['','1e3','-1','0.001','1,000.00'])expect(orderPreviewSchema.safeParse({...input,lines:[{...input.lines[0],unitPrice}]}).success).toBe(false);
 expect(orderPreviewSchema.safeParse({...input,lines:[{...input.lines[0],unit:'UNIT'}]}).success).toBe(false);expect(orderPreviewSchema.safeParse({...input,expectedDate:'2026-11-30'}).success).toBe(false);expect(orderPreviewSchema.safeParse({...input,lines:Array(51).fill(input.lines[0])}).success).toBe(false);expect(orderPreviewSchema.safeParse({...input,lines:[]}).success).toBe(false);
});
it('uses the shared fiscal engine, preserves exact decimals and distinguishes tax rounding modes',()=>{
 const lines=[{quantity:'12.375',unitPrice:'10.00',taxes:[{id,rate:'0.05'}]}];expect(orderAmounts(lines,'PER_LINE')).toMatchObject({subtotalCents:12375n,taxCents:619n,totalCents:12994n});
 const small=Array.from({length:3},()=>({quantity:'1',unitPrice:'0.05',taxes:[{id,rate:'0.05'}]}));expect(orderAmounts(small,'PER_LINE').taxCents).toBe(0n);expect(orderAmounts(small,'PER_DOCUMENT').taxCents).toBe(1n);
 expect(()=>orderAmounts([{quantity:'1',unitPrice:'0',taxes:[]}],'PER_LINE')).toThrow();expect(()=>orderAmounts([{quantity:'1000000000000',unitPrice:'100000000000',taxes:[]}],'PER_LINE')).toThrow();
});
it('exports every preview line and the explicit non-order watermark with spreadsheet-safe text',()=>{
 const p:OrderPreview={company:'Example',supplier:'=SUPPLIER()',address:[],date:input.date,expectedDate:'',reference:'+REF',memo:'@NOTE',rounding:'PER_LINE',lines:[{description:'=ROW()',itemCode:'CODE',unit:'KG',quantity:'12.375',unitPriceCents:'1000',amountCents:'12375',taxCode:'GST'}],taxes:[{code:'GST',rate:'0.05',amountCents:'619'}],subtotalCents:'12375',taxCents:'619',totalCents:'12994'};
 const csv=orderPreviewCsv(p,'en',k=>k);expect(csv).toContain('watermark');for(const value of ['SUPPLIER','ROW'])expect(csv).toContain("'="+value);expect(csv).toContain("'+REF");expect(csv).toContain('12.375');expect(csv).toContain('129.94');expect(orderPreviewCsv(p,'fr-CA',k=>k)).toContain('12,375');
});

it('accepts fifty lines and exports the final line without truncation',()=>{
 expect(orderPreviewSchema.safeParse({...input,lines:Array(50).fill(input.lines[0])}).success).toBe(true);
 const line={description:'Example',itemCode:'',unit:'KG' as const,quantity:'1',unitPriceCents:'1',amountCents:'1',taxCode:'EXEMPT'};
 const p:OrderPreview={company:'Company',supplier:'Supplier',address:[],date:input.date,expectedDate:'',reference:'',memo:'',rounding:'PER_LINE',lines:Array.from({length:50},(_,i)=>({...line,description:'COMPLETE-LINE-'+(i+1)})),taxes:[],subtotalCents:'50',taxCents:'0',totalCents:'50'};expect(orderPreviewCsv(p,'en',k=>k)).toContain('COMPLETE-LINE-50');
});
