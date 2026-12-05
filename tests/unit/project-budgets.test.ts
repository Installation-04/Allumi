import { expect,it } from 'vitest';
import { projectBudgetInput,projectBudgetValues,projectBudgetWindow,projectBudgetComparison,projectBudgetFilters,projectBudgetQuery,projectBudgetCsv,projectBudgetTargetValue,type ProjectBudgetReport } from '@/modules/projects/client';
const values={name:' Plan ',revenueCents:null,expenseCents:0n};
it('keeps optional targets distinct from zero and normalizes bounded names',()=>{
 expect(projectBudgetValues.parse(values)).toEqual({...values,name:'Plan'});
 for(const x of [{...values,revenueCents:-1n},{...values,expenseCents:100000000000001n},{...values,name:'X'.repeat(121)},{...values,name:'a\nb'},{...values,name:'a\u2028b'},{...values,revenueCents:1}])expect(projectBudgetValues.safeParse(x).success).toBe(false);
});
it('accepts fixed inclusive periods of at most 366 days including leap years and future dates',()=>{
 expect(projectBudgetInput.safeParse({...values,from:'2028-01-01',to:'2028-12-31'}).success).toBe(true);
 for(const [from,to] of [['2026-02-30','2026-03-01'],['2026-03-02','2026-03-01'],['2028-01-01','2029-01-01'],['1899-12-31','1900-01-01']])expect(projectBudgetInput.safeParse({...values,from,to}).success).toBe(false);
 expect(projectBudgetWindow('2026-01-01','2026-12-31','2026-06-30')).toEqual({from:'2026-01-01',to:'2026-06-30'});expect(projectBudgetWindow('2026-07-01','2026-12-31','2026-06-30')).toBeNull();
});
it('computes neutral signed differences without treating missing targets as zero or prorating',()=>{
 expect(projectBudgetComparison({revenueTargetCents:null,expenseTargetCents:0n,revenueCents:-1n,expenseCents:-2n})).toEqual([{key:'revenue',target:null,actual:-1n,difference:null},{key:'expenses',target:0n,actual:-2n,difference:-2n},{key:'contribution',target:null,actual:1n,difference:null}]);
 expect(projectBudgetComparison({revenueTargetCents:10000n,expenseTargetCents:5000n,revenueCents:9000n,expenseCents:6000n})[2]).toEqual({key:'contribution',target:5000n,actual:3000n,difference:-2000n});
});
it('validates duplicate filters and literal searches and preserves exact input cents',()=>{
 const q=projectBudgetFilters({q:' %_ ',page:'2'});expect(projectBudgetQuery(q,3)).toBe('q=%25_&page=3');for(const x of [{q:['a','b']},{page:'0'},{page:'9007199254740992'},{q:'x\n'}])expect(()=>projectBudgetFilters(x)).toThrow();
 expect(projectBudgetTargetValue(null,'en')).toBe('');expect(projectBudgetTargetValue(0n,'fr-CA')).toBe('0,00');expect(projectBudgetTargetValue(100000000000000n,'en')).toBe('1000000000000.00');
});
it('exports one complete summary with exact signed cents and spreadsheet-safe scenario labels',()=>{
 const r:ProjectBudgetReport={id:'id',hourlyRateCents:null,projectId:'project',name:'=FORMULA()',from:'2026-03-01',to:'2026-03-31',revision:1,billableTargetMinutes:null,nonBillableTargetMinutes:null,billableMinutes:0n,nonBillableMinutes:0n,timeCount:0,revenueTargetCents:null,expenseTargetCents:0n,code:'P115',projectName:'Projet',projectStatus:'ACTIVE',asOf:'2026-06-30',actualTo:'2026-03-31',revenueCents:12345n,expenseCents:1n,count:2};
 const en=projectBudgetCsv(r,'en',k=>k),fr=projectBudgetCsv(r,'fr-CA',k=>k);expect(en).toContain("'=FORMULA()");expect(en).toContain('revenue,undefined,123.45,undefined');expect(fr).toContain('expenses;0,00;0,01;0,01');expect(en).toContain('contribution,undefined,123.44,undefined');expect(projectBudgetCsv({...r,actualTo:null},'en',k=>k)).toContain('actualTo,future');
});
