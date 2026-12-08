import { randomUUID } from 'node:crypto';
import Link from 'next/link';
import { getOrderPreviewOptions } from '@/modules/purchases';
import { todayIso } from '@/modules/ledger';
import { getTranslations } from '@/platform/i18n/server';
import { OrderPreviewForm } from '../../apercu-commande/form';
import { orderCompany } from '../_access';
import { buyerPreviewAction,saveOrderAction } from '../actions';
export const dynamic='force-dynamic';
export default async function Page({params}:{params:Promise<{companyId:string}>}){const {actor,company,locale}=await orderCompany(params,true),t=await getTranslations('purchaseOrders'),options=await getOrderPreviewOptions(actor,true);return <section className="min-w-0 space-y-5"><h1 className="text-2xl font-semibold">{t('new')}</h1><p>{t('draftHint')}</p><Link className="inline-flex min-h-11 items-center underline" href={`/c/${company.id}/commandes`}>{t('back')}</Link><OrderPreviewForm options={options} locale={locale} today={todayIso()} action={buyerPreviewAction.bind(null,company.id)} saveAction={saveOrderAction.bind(null,company.id,randomUUID(),0)}/></section>;}
