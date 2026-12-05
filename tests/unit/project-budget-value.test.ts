import { expect,it } from 'vitest';
import { valueBillableMinutes,projectBudgetValuation,projectBudgetValueCsv,projectBudgetTimeValues,type ProjectBudgetReport } from '@/modules/projects/client';
it('values aggregate billable minutes exactly with half-cent ties rounded up',()=>{
 expect(valueBillableMinutes(150n,10000n)).toBe(25000n);expect(valueBillableMinutes(1n,30n)).toBe(1n);expect(valueBillableMinutes(1n,29n)).toBe(0n);
 expect(valueBillableMinutes(60000000n,100000000000000n)).toBe(100000000000000000000n);
 expect(()=>valueBillableMinutes(-1n,100n)).toThrow();expect(()=>valueBillableMinutes(1n,-1n)).toThrow();
});
it('subtracts the two rounded estimates rather than rounding their unrounded difference',()=>{
 expect(projectBudgetValuation({hourlyRateCents:101n,billableTargetMinutes:1n,billableMinutes:2n})).toEqual({plannedCents:2n,actualCents:3n,differenceCents:1n});
 expect(projectBudgetValuation({hourlyRateCents:30n,billableTargetMinutes:1n,billableMinutes:2n})).toEqual({plannedCents:1n,actualCents:1n,differenceCents:0n});
});
it('keeps absent rate and absent planned duration distinct from explicit zero',()=>{
 expect(projectBudgetValuation({hourlyRateCents:null,billableTargetMinutes:0n,billableMinutes:90n})).toEqual({plannedCents:null,actualCents:null,differenceCents:null});
 expect(projectBudgetValuation({hourlyRateCents:0n,billableTargetMinutes:null,billableMinutes:90n})).toEqual({plannedCents:null,actualCents:0n,differenceCents:null});
 expect(projectBudgetValuation({hourlyRateCents:100n,billableTargetMinutes:90n,billableMinutes:0n})).toEqual({plannedCents:150n,actualCents:0n,differenceCents:-150n});
 for(const rate of [-1n,100000000000001n,1.5])expect(projectBudgetTimeValues.safeParse({billableMinutes:null,nonBillableMinutes:null,hourlyRateCents:rate}).success).toBe(false);
});
it('exports exact currency separately from duration text, including huge values and safe scenario names',()=>{
 const r:ProjectBudgetReport={id:'id',projectId:'p',name:'=FORMULA()',from:'2026-03-01',to:'2026-03-31',revision:1,revenueTargetCents:0n,expenseTargetCents:0n,code:'P117',projectName:'Project',projectStatus:'ACTIVE',asOf:'2026-06-30',actualTo:'2026-03-31',revenueCents:0n,expenseCents:0n,count:0,billableTargetMinutes:180n,nonBillableTargetMinutes:60n,billableMinutes:150n,nonBillableMinutes:45n,timeCount:3,hourlyRateCents:10000n};
 expect(projectBudgetValueCsv(r,'fr-CA',k=>k)).toContain('billableValue;300,00;250,00;-50,00');expect(projectBudgetValueCsv(r,'en',k=>k)).toContain('billableValue,300.00,250.00,-50.00');expect(projectBudgetValueCsv(r,'en',k=>k)).toContain("'=FORMULA()");
 expect(projectBudgetValueCsv({...r,billableMinutes:60000000n,hourlyRateCents:100000000000000n},'en',k=>k)).toContain('1000000000000000000.00');
 expect(projectBudgetValueCsv({...r,hourlyRateCents:null},'en',k=>k)).toContain('billableValue,undefined,undefined,undefined');expect(projectBudgetValueCsv({...r,actualTo:null},'en',k=>k)).toContain('actualTo,future');
});
