import { expect,it } from 'vitest';
import { parseProjectBudgetDuration,projectBudgetDuration,projectBudgetTimeValues,projectBudgetTimeComparison,projectBudgetTimeCsv,type ProjectBudgetReport } from '@/modules/projects/client';
it('parses exact optional target inputs including zero and one million hours without decimal hours',()=>{
 for(const [text,minutes] of [['0',0n],['0:00',0n],['90',90n],[' 1:30 ',90n],['1000000:00',60000000n],['60000000',60000000n]] as const)expect(parseProjectBudgetDuration(text)).toBe(minutes);
 for(const text of ['', '-1','1.5','1,5','1:60','1:5','1e3','60000001','1000001:00','9'.repeat(1000)])expect(parseProjectBudgetDuration(text)).toBeNull();
 expect(projectBudgetTimeValues.parse({billableMinutes:null,nonBillableMinutes:0n})).toEqual({billableMinutes:null,nonBillableMinutes:0n});
 for(const value of [-1n,60000001n,1.5])expect(projectBudgetTimeValues.safeParse({billableMinutes:value,nonBillableMinutes:null}).success).toBe(false);
});
it('keeps an incomplete total undefined and compares exact signed minutes without proration',()=>{
 expect(projectBudgetTimeComparison({billableTargetMinutes:null,nonBillableTargetMinutes:0n,billableMinutes:90n,nonBillableMinutes:15n})).toEqual([{key:'billable',target:null,actual:90n,difference:null},{key:'nonBillable',target:0n,actual:15n,difference:15n},{key:'total',target:null,actual:105n,difference:null}]);
 expect(projectBudgetTimeComparison({billableTargetMinutes:180n,nonBillableTargetMinutes:60n,billableMinutes:150n,nonBillableMinutes:45n})[2]).toEqual({key:'total',target:240n,actual:195n,difference:-45n});
});
it('formats signed durations and large values exactly in both languages',()=>{
 expect(projectBudgetDuration(-30n,'fr-CA')).toBe('-0:30');expect(projectBudgetDuration(0n,'en')).toBe('0:00');
 expect(projectBudgetDuration(60000000n,'en')).toBe('1,000,000:00');expect(projectBudgetDuration(60000000n,'fr-CA')).toBe('1\u00a0000\u00a0000:00');expect(projectBudgetDuration(60000000n,'fr-CA',false)).toBe('1000000:00');
});
it('exports three duration measures as safe text, never as monetary cents',()=>{
 const r:ProjectBudgetReport={id:'id',hourlyRateCents:null,projectId:'p',name:'=FORMULA()',from:'2026-03-01',to:'2026-03-31',revision:1,revenueTargetCents:null,expenseTargetCents:null,code:'P116',projectName:'Project',projectStatus:'ACTIVE',asOf:'2026-06-30',actualTo:'2026-03-31',revenueCents:0n,expenseCents:0n,count:0,billableTargetMinutes:180n,nonBillableTargetMinutes:60n,billableMinutes:150n,nonBillableMinutes:45n,timeCount:3};
 const fr=projectBudgetTimeCsv(r,'fr-CA',k=>k),en=projectBudgetTimeCsv(r,'en',k=>k);expect(fr).toContain("total;4:00;3:15;'-0:45");expect(en).toContain("billable,3:00,2:30,'-0:30");expect(en).toContain("'=FORMULA()");expect(en).not.toContain('2.40');expect(projectBudgetTimeCsv({...r,nonBillableTargetMinutes:null},'en',k=>k)).toContain('total,undefined,3:15,undefined');
});
