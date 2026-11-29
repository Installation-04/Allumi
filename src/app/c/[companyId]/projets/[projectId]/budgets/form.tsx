import { ActionForm,Field } from '@/app/_components/ui';
import { getTranslations } from '@/platform/i18n/server';
import { projectBudgetTargetValue,type ProjectBudgetReport } from '@/modules/projects';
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
