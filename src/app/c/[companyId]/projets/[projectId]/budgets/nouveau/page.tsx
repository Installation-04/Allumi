import Link from 'next/link';
import { notFound } from 'next/navigation';
import { listProjectBudgets } from '@/modules/projects';
import { getTranslations } from '@/platform/i18n/server';
import { AppError } from '@/platform/errors';
import { FOCUS } from '@/app/_components/focus';
import { loadCompany } from '../../../../_lib';
import { ProjectBudgetForm } from '../form';
import { createAction } from '../actions';
export const dynamic='force-dynamic';
export async function generateMetadata(){return {title:(await getTranslations('projectBudget'))('create')};}
export default async function Page({params}:{params:Promise<{companyId:string;projectId:string}>}){
 const {company,actor,locale}=await loadCompany(params,'project.manage'),{projectId}=await params,t=await getTranslations('projectBudget');
 const p=await listProjectBudgets(actor,projectId).catch(e=>{if(e instanceof AppError&&e.key==='project.notFound')notFound();throw e;});if(p.status!=='ACTIVE')notFound();
 return <section className="max-w-2xl space-y-5 break-words"><h1 className="text-2xl font-semibold">{t('create')}</h1><h2 className="font-semibold">{p.code} — {p.name}</h2><p>{t('createHint')}</p><ProjectBudgetForm locale={locale} action={createAction.bind(null,company.id,projectId)}/><Link className={`inline-flex min-h-11 items-center underline ${FOCUS}`} href={`/c/${company.id}/projets/${projectId}/budgets`}>{t('back')}</Link></section>;
}
