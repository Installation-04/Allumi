import { it,expect } from 'vitest';
import { receiptInputSchema,receiptsCsv,type ReceiptLedger } from '@/modules/purchases/client';
it('refuses ambiguous quantities, fractional line indexes, controls and inverse identifiers',()=>{
 for(const value of [{amount:'0'},{amount:'1.0001'},{amount:'-1'},{lineIndex:0.1},{reason:'bad\u2028text'},{kind:'REVERSAL',reversesId:''}])expect(receiptInputSchema.safeParse({lineIndex:0,kind:'RECEIPT',amount:'1',date:'2026-03-01',reason:'Example',reversesId:'',...value}).success).toBe(false);
});
it('exports exact net and historical quantities, protects formulas, and refuses incomplete copies',()=>{
 const r:ReceiptLedger={orderId:'example',number:'PO-000001',status:'CANCELLED',revision:3,receiptCount:'1',count:1,page:1,pages:1,lines:[{index:0,description:'=formula',itemId:'',stockId:null,unit:'KG',stockUnit:null,active:false,ordered:'10000',received:'3125',balance:'3125',stockCount:'1',latest:null}],entries:[{id:'example',lineIndex:0,kind:'RECEIPT',delta:'3125',date:'2026-03-01',before:'0',receivedBefore:'0',reason:'=HYPERLINK("bad")',reversesId:null,reversed:false}]};
 const csv=receiptsCsv(r,'en',k=>k);expect(csv).toContain('3.125');expect(csv).toContain('6.875');expect(csv).toContain('CANCELLED');expect(csv).toContain("'=HYPERLINK");expect(()=>receiptsCsv({...r,count:2},'en',k=>k)).toThrow('Incomplete');
});
