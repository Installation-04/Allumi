import Link from 'next/link';
import { getTranslations } from '@/platform/i18n/server';
import { FOCUS } from '@/app/_components/focus';
import { StatementPrint } from '../../../../../_statement-print';
import { loadProjectBudget } from '../../_load';
import { ProjectBudgetComparison } from '../../_comparison';
import { ProjectBudgetTime } from '../../_time';
import { ProjectBudgetValue } from '../../_value';
export const dynamic='force-dynamic';
export async function generateMetadata(){return {title:(await getTranslations('projectBudget'))('printTitle')};}
export default async function Page({params}:{params:Promise<{companyId:string;projectId:string;budgetId:string}>}){
 const {company,locale,budget:r}=await loadProjectBudget(params),t=await getTranslations('projectBudget');
 return <section className="project-budget-print statement-print min-w-0 space-y-4 break-words [overflow-wrap:anywhere]"><StatementPrint companyName={company.name}/><div className="print-controls"><Link className={`inline-flex min-h-11 items-center underline ${FOCUS}`} href={`/c/${company.id}/projets/${r.projectId}/budgets/${r.id}`}>{t('backBudget')}</Link></div><h1 className="text-2xl font-semibold">{t('printTitle')}</h1><h2 className="font-semibold">{r.code} — {r.projectName} · {r.name}</h2><p>{t('period',{from:r.from,to:r.to})}</p><p>{t('asOfDate',{date:r.asOf})}</p><p>{r.actualTo?t('window',{from:r.from,to:r.actualTo,count:r.count}):t('future')}</p><p className="text-sm">{t('scope')}</p><ProjectBudgetComparison budget={r} locale={locale} print/>{(r.revenueTargetCents===null||r.expenseTargetCents===null)&&<p>{t('incomplete')}</p>}<p className="text-sm">{t('differenceHint')}</p><ProjectBudgetTime budget={r} locale={locale} companyId={company.id} base={`/c/${company.id}/projets/${r.projectId}/budgets`} print/><ProjectBudgetValue budget={r} locale={locale} base={`/c/${company.id}/projets/${r.projectId}/budgets`} print/><p className="text-sm">{t('limits')}</p></section>;
}
