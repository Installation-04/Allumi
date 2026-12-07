import { it,expect } from 'vitest';
import { parseQuantity,quantity,stockCsv,MAX_STOCK,type StockDetail } from '@/modules/stock/client';
it('parses exact milli-units with a fixed bound and refuses exponent/rounding/signs',()=>{
 for(const [value,n]of [['0',0n],['12,375',12375n],['1000000000000',MAX_STOCK],['0.001',1n]] as const)expect(parseQuantity(value)).toBe(n);
 for(const value of ['1.0001','1e3','-1','+1','1000000000000.001','','NaN'])expect(parseQuantity(value)).toBeNull();
 expect(quantity(12375n,'fr-CA')).toBe('12,375');expect(quantity(-1n)).toBe('-0.001');expect(quantity(MAX_STOCK)).toBe('1000000000000');
});
it('exports a complete physical register with exact quantities and spreadsheet-safe reasons',()=>{
 const r:StockDetail={itemId:'item',stockId:'stock',code:'CODE',name:'Example',active:true,unit:'KG',balance:12375n,threshold:null,policyRevision:0,latest:'2026-01-01',count:1,page:1,pages:1,moves:[{id:'move',kind:'RECEIPT',date:'2026-01-01',delta:12375n,before:0n,reason:'=HYPERLINK("example")',reversesId:null,reversed:false}]};const csv=stockCsv(r,'en',k=>k);expect(csv).toContain('12.375');expect(csv).not.toContain('123.75');expect(csv).toContain("'=HYPERLINK");expect(()=>stockCsv({...r,count:2},'en',k=>k)).toThrow();
});

import { stockStatus,stockFilters,stockListCsv,STOCK_LIST_EXPORT_LIMIT } from '@/modules/stock/client';
it('distinguishes an absent threshold from zero, includes equality and excludes archived items',()=>{
 expect(stockStatus(0n,null)).toBe('NONE');expect(stockStatus(0n,0n)).toBe('LOW');expect(stockStatus(12375n,12375n)).toBe('LOW');expect(stockStatus(12376n,12375n)).toBe('OK');expect(stockStatus(0n,0n,false)).toBe('ARCHIVED');
 expect(stockStatus(MAX_STOCK,MAX_STOCK)).toBe('LOW');
});
it('validates one canonical stock filter value without truncation or duplicate parameters',()=>{
 expect(stockFilters({q:'  Code  ',status:'LOW',archived:'1'})).toEqual({q:'Code',status:'LOW',archived:true});expect(stockFilters({})).toEqual({q:'',status:'ALL',archived:false});
 for(const q of [{q:['a','b']},{status:['LOW']},{archived:['1']},{status:'low'},{archived:'0'},{q:'a'.repeat(101)},{q:'a\nb'},{q:'\u2028'}])expect(()=>stockFilters(q)).toThrow();
});
it('exports exact bounded current quantities, threshold distinctions, filter context and safe spreadsheet cells',()=>{
 const row={itemId:'a',name:'=DANGER()',code:'+CODE',unit:'KG' as const,active:true,balance:12375n,threshold:0n,status:'OK' as const},filters=stockFilters({q:'=QUERY()',status:'OK'});
 const csv=stockListCsv([row,{...row,threshold:null,status:'NONE'}],filters,'en',k=>k);expect(csv).toContain('12.375');expect(csv).toContain("'=DANGER()");expect(csv).toContain("'+CODE");expect(csv).toContain("'=QUERY()");expect(csv).toContain('noThreshold');expect(csv).toContain(',0,OK');expect(stockListCsv([row],filters,'fr-CA',k=>k)).toContain('12,375');expect(()=>stockListCsv(Array(STOCK_LIST_EXPORT_LIMIT+1).fill(row),filters,'en',k=>k)).toThrow();
});
