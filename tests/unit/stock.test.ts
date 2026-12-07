import { it,expect } from 'vitest';
import { parseQuantity,quantity,stockCsv,MAX_STOCK,type StockDetail } from '@/modules/stock/client';
it('parses exact milli-units with a fixed bound and refuses exponent/rounding/signs',()=>{
 for(const [value,n]of [['0',0n],['12,375',12375n],['1000000000000',MAX_STOCK],['0.001',1n]] as const)expect(parseQuantity(value)).toBe(n);
 for(const value of ['1.0001','1e3','-1','+1','1000000000000.001','','NaN'])expect(parseQuantity(value)).toBeNull();
 expect(quantity(12375n,'fr-CA')).toBe('12,375');expect(quantity(-1n)).toBe('-0.001');expect(quantity(MAX_STOCK)).toBe('1000000000000');
});
it('exports a complete physical register with exact quantities and spreadsheet-safe reasons',()=>{
 const r:StockDetail={itemId:'item',stockId:'stock',code:'CODE',name:'Example',active:true,unit:'KG',balance:12375n,latest:'2026-01-01',count:1,page:1,pages:1,moves:[{id:'move',kind:'RECEIPT',date:'2026-01-01',delta:12375n,before:0n,reason:'=HYPERLINK("example")',reversesId:null,reversed:false}]};const csv=stockCsv(r,'en',k=>k);expect(csv).toContain('12.375');expect(csv).not.toContain('123.75');expect(csv).toContain("'=HYPERLINK");expect(()=>stockCsv({...r,count:2},'en',k=>k)).toThrow();
});
