import Link from 'next/link';
import { notFound } from 'next/navigation';
import { can } from '@/modules/companies';
import { listProjectBudgets,projectBudgetQuery } from '@/modules/projects';
import { getTranslations } from '@/platform/i18n/server';
import { AppError } from '@/platform/errors';
import { FOCUS } from '@/app/_components/focus';
import { loadCompany } from '../../../_lib';
export const dynamic='force-dynamic';
export async function generateMetadata(){return {title:(await getTranslations('projectBudget'))('listTitle')};}
export default async function Page({params,searchParams}:{params:Promise<{companyId:string;projectId:string}>;searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const {company,actor}=await loadCompany(params,'project.read'),{projectId}=await params,t=await getTranslations('projectBudget'),base=`/c/${company.id}/projets/${projectId}/budgets`,button=`inline-flex min-h-11 items-center rounded border px-4 ${FOCUS}`;let r;
 try{r=await listProjectBudgets(actor,projectId,await searchParams);}catch(e){if(e instanceof AppError&&e.key==='project.notFound')notFound();if(e instanceof AppError&&e.key==='projectBudget.filters')return <section><h1>{t('listTitle')}</h1><p role="alert">{t('invalidFilters')}</p><Link className={button} href={base}>{t('reset')}</Link></section>;throw e;}
 return <section className="min-w-0 space-y-5 break-words"><h1 className="text-2xl font-semibold">{t('listTitle')}</h1><h2 className="text-xl font-semibold">{r.code} — {r.name}</h2><p>{t('listScope')}</p><div className="flex flex-wrap gap-3"><Link className={button} href={`/c/${company.id}/projets/${projectId}`}>{t('backProject')}</Link>{can(company,'project.manage')&&r.status==='ACTIVE'&&<Link className={button} href={`${base}/nouveau`}>{t('create')}</Link>}</div><form method="get" className="flex flex-wrap items-end gap-3"><label className="min-w-0"><span className="mb-1 block">{t('search')}</span><input name="q" defaultValue={r.filters.q} maxLength={120} className={`min-h-11 min-w-0 rounded border bg-white px-3 dark:bg-stone-900 ${FOCUS}`}/></label><button className={button}>{t('apply')}</button></form><p>{t('countScenarios',{count:r.count})}</p>{r.rows.length?<ul className="space-y-3">{r.rows.map(x=><li key={x.id} className="space-y-2 rounded border p-4"><Link className={`inline-flex min-h-11 items-center font-semibold underline ${FOCUS}`} href={`${base}/${x.id}`}>{x.name}</Link><p>{t('period',{from:x.from,to:x.to})}</p></li>)}</ul>:<p>{t('empty')}</p>}<div className="flex flex-wrap items-center gap-3"><p>{t('page',{page:r.page,pages:r.pages})}</p>{r.page>1&&<Link className={button} href={`${base}?${projectBudgetQuery(r.filters,r.page-1)}`}>{t('previous')}</Link>}{r.page<r.pages&&<Link className={button} href={`${base}?${projectBudgetQuery(r.filters,r.page+1)}`}>{t('next')}</Link>}</div>{r.status!=='ACTIVE'&&<p role="status">{t('archived')}</p>}</section>;
}
