import Link from 'next/link';
import { can } from '@/modules/companies';
import { financeQuery } from '@/modules/projects';
import { getTranslations } from '@/platform/i18n/server';
import { FOCUS } from '@/app/_components/focus';
import { loadProjectBudget } from '../_load';
import { ProjectBudgetComparison } from '../_comparison';
import { ProjectBudgetForm } from '../form';
import { updateAction } from '../actions';
export const dynamic='force-dynamic';
export async function generateMetadata(){return {title:(await getTranslations('projectBudget'))('title')};}
export default async function Page({params}:{params:Promise<{companyId:string;projectId:string;budgetId:string}>}){
 const {company,locale,budget:r}=await loadProjectBudget(params),t=await getTranslations('projectBudget'),base=`/c/${company.id}/projets/${r.projectId}/budgets`,button=`inline-flex min-h-11 items-center rounded border px-4 ${FOCUS}`;
 return <section className="min-w-0 space-y-5 break-words [overflow-wrap:anywhere]"><h1 className="text-2xl font-semibold">{t('title')}</h1><h2 className="text-xl font-semibold">{r.code} — {r.projectName}</h2><h3 className="text-lg font-semibold">{r.name}</h3><p>{t('period',{from:r.from,to:r.to})}</p><p>{t('asOfDate',{date:r.asOf})}</p><p>{r.actualTo?t('window',{from:r.from,to:r.actualTo,count:r.count}):t('future')}</p><p className="text-sm">{t('scope')}</p><div className="flex flex-wrap gap-3"><Link className={button} href={base}>{t('back')}</Link><a className={button} href={`${base}/${r.id}/export`}>{t('export')}</a><Link className={button} href={`${base}/${r.id}/imprimer`}>{t('print')}</Link>{r.actualTo&&<Link className={button} href={`/c/${company.id}/projets/${r.projectId}/finances?${financeQuery({from:r.from,to:r.actualTo,page:1})}`}>{t('details')}</Link>}</div><ProjectBudgetComparison budget={r} locale={locale}/>{(r.revenueTargetCents===null||r.expenseTargetCents===null)&&<p role="status">{t('incomplete')}</p>}<p className="text-sm">{t('differenceHint')}</p>{can(company,'project.manage')&&r.projectStatus==='ACTIVE'&&<details className="max-w-2xl rounded border p-4"><summary className={`inline-flex min-h-11 cursor-pointer items-center font-semibold ${FOCUS}`}>{t('edit')}</summary><div className="mt-4"><p className="mb-3 text-sm">{t('immutablePeriod')}</p><ProjectBudgetForm key={r.revision} budget={r} locale={locale} action={updateAction.bind(null,company.id,r.projectId,r.id,r.revision)}/></div></details>}{r.projectStatus!=='ACTIVE'&&<p role="status">{t('archived')}</p>}<Link className={`inline-flex min-h-11 items-center underline ${FOCUS}`} href={`${base}/${r.id}`}>{t('reload')}</Link><p className="text-sm">{t('limits')}</p></section>;
}
