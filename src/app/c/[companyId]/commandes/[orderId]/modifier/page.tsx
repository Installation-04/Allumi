import { notFound } from 'next/navigation';
import Link from 'next/link';
import { getPurchaseOrder,getOrderPreviewOptions } from '@/modules/purchases';
import { todayIso } from '@/modules/ledger';
import { AppError } from '@/platform/errors';
import { getTranslations } from '@/platform/i18n/server';
import { OrderPreviewForm } from '../../../apercu-commande/form';
import { orderCompany } from '../../_access';
import { buyerPreviewAction,saveOrderAction } from '../../actions';
export const dynamic='force-dynamic';
export default async function Page({params}:{params:Promise<{companyId:string;orderId:string}>}){const {actor,company,locale}=await orderCompany(params,true),{orderId}=await params,t=await getTranslations('purchaseOrders'),r=await getPurchaseOrder(actor,orderId).catch(e=>{if(e instanceof AppError&&e.key==='purchaseOrders.notFound')notFound();throw e;});if(r.status!=='DRAFT')notFound();return <section className="min-w-0 space-y-5"><h1 className="text-2xl font-semibold">{t('edit')}</h1><p>{t('draftHint')}</p><Link className="inline-flex min-h-11 items-center underline" href={`/c/${company.id}/commandes/${orderId}`}>{t('backDocument')}</Link><OrderPreviewForm key={r.revision} initial={r.payload} options={await getOrderPreviewOptions(actor,true)} locale={locale} today={todayIso()} action={buyerPreviewAction.bind(null,company.id)} saveAction={saveOrderAction.bind(null,company.id,orderId,r.revision)}/></section>;}
