import { ActionForm,Field } from '@/app/_components/ui';
import { getTranslations } from '@/platform/i18n/server';
import { projectBudgetTargetValue,projectBudgetDuration,type ProjectBudgetReport } from '@/modules/projects';
import { todayIso,type Locale } from '@/modules/ledger';
import type { FormState } from '@/app/_lib/form-state';
export async function ProjectBudgetForm({action,budget,locale}:{action:(p:FormState,f:FormData)=>Promise<FormState>;budget?:ProjectBudgetReport;locale:Locale}){
 const t=await getTranslations('projectBudget'),today=todayIso();
 return <ActionForm action={action} label={t(budget?'save':'create')}>
  <Field name="name" label={t('name')} defaultValue={budget?.name} autoComplete="off"/>
  {!budget&&<div className="grid gap-3 sm:grid-cols-2"><Field name="from" type="date" label={t('from')} defaultValue={today}/><Field name="to" type="date" label={t('to')} defaultValue={today.slice(0,4)+'-12-31'}/></div>}
  <Field name="revenue" inputMode="decimal" label={t('revenueTarget')} defaultValue={projectBudgetTargetValue(budget?.revenueTargetCents??null,locale)} required={false} hint={t('targetHint')}/>
  <Field name="expense" inputMode="decimal" label={t('expenseTarget')} defaultValue={projectBudgetTargetValue(budget?.expenseTargetCents??null,locale)} required={false} hint={t('targetHint')}/>
 </ActionForm>;
}
export async function ProjectBudgetTimeForm({action,budget,locale}:{action:(p:FormState,f:FormData)=>Promise<FormState>;budget:ProjectBudgetReport;locale:Locale}){
 const t=await getTranslations('projectBudgetTime'),tv=await getTranslations('projectBudgetValue'),value=(n:bigint|null)=>n===null?'':projectBudgetDuration(n,locale,false);
 return <ActionForm action={action} label={t('save')}><Field name="billable" label={t('billableTarget')} required={false} defaultValue={value(budget.billableTargetMinutes)} hint={t('inputHint')} autoComplete="off"/><Field name="nonBillable" label={t('nonBillableTarget')} required={false} defaultValue={value(budget.nonBillableTargetMinutes)} hint={t('inputHint')} autoComplete="off"/><Field name="rate" label={tv('rateInput')} inputMode="decimal" required={false} defaultValue={projectBudgetTargetValue(budget.hourlyRateCents,locale)} hint={tv('rateHint')} autoComplete="off"/></ActionForm>;
}
