import { notFound } from 'next/navigation';
import { can } from '@/modules/companies';
import { getOrderPreviewOptions } from '@/modules/purchases';
import { todayIso } from '@/modules/ledger';
import { getTranslations } from '@/platform/i18n/server';
import { loadCompany } from '../_lib';
import { OrderPreviewForm } from './form';
import { orderPreviewAction } from './actions';
export const dynamic='force-dynamic';
export default async function Page({params}:{params:Promise<{companyId:string}>}){const {actor,company,locale}=await loadCompany(params,'ledger.read');if(!can(company,'contact.read')||!can(company,'catalog.read')||!can(company,'taxes.read'))notFound();const options=await getOrderPreviewOptions(actor),t=await getTranslations('orderPreview');return <section className="min-w-0 space-y-5 break-words"><div className="print-controls"><h1 className="text-2xl font-semibold">{t('title')}</h1><p className="mt-3">{t('intro')}</p></div><OrderPreviewForm options={options} locale={locale} today={todayIso()} action={orderPreviewAction.bind(null,company.id)}/></section>;}
