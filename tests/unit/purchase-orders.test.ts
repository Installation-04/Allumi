import { it,expect } from 'vitest';
import { canonicalJson,canonicalOrder } from '@/modules/purchases/client';
it('normalizes draft precision without floats and hashes JSONB-style keys independently of object insertion order',()=>{
 const input={contactId:'00000000-0000-7000-8000-00000000000A',date:'2026-03-01',expectedDate:'',reference:' ref ',memo:' note ',lines:[{itemId:'',description:' Material ',unit:'KG',quantity:'0012,370',unitPrice:'010,5',taxCodeId:'00000000-0000-7000-8000-00000000000B'}]};const r=canonicalOrder(input);expect(r).toMatchObject({contactId:input.contactId.toLowerCase(),reference:'ref',memo:'note',lines:[{quantity:'12.37',unitPrice:'10.50',description:'Material'}]});
 expect(canonicalJson({b:1,a:{y:2,x:3}})).toBe(canonicalJson({a:{x:3,y:2},b:1}));expect(canonicalJson([1,2])).not.toBe(canonicalJson([2,1]));
});

import { orderPreviewCsv,type OrderPreview } from '@/modules/purchases/client';
it('exports a numbered document status and cancellation reason instead of the ephemeral preview watermark',()=>{
 const p:OrderPreview={company:'Example',supplier:'Supplier',address:[],date:'2026-03-01',expectedDate:'',reference:'',memo:'',rounding:'PER_LINE',lines:[],taxes:[],subtotalCents:'100',taxCents:'0',totalCents:'100'};
 const csv=orderPreviewCsv(p,'en',k=>k,{title:'PO-000001',watermark:'CANCELLED',reason:'=HYPERLINK("bad")',reasonLabel:'Reason'});expect(csv).toContain('PO-000001');expect(csv).toContain('CANCELLED');expect(csv).not.toContain('watermark');expect(csv).toContain("'=HYPERLINK");
});
