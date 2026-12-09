import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getReceiptLedger } from '@/modules/purchases';
import { AppError } from '@/platform/errors';
import { getTranslations } from '@/platform/i18n/server';
import { orderCompany } from '../../../_access';
import { ReceiptReport } from './report';
export const dynamic='force-dynamic';
export default async function Page({params}:{params:Promise<{companyId:string;orderId:string}>}){const {actor,company,locale}=await orderCompany(params),{orderId}=await params,t=await getTranslations('orderReceipts'),r=await getReceiptLedger(actor,orderId,1,true).catch(e=>{if(e instanceof AppError&&e.key==='orderReceipts.notFound')notFound();if(e instanceof AppError&&e.key==='orderReceipts.limit')return null;throw e;});if(!r)return <section><p>{t('exportLimit')}</p><Link href={`/c/${company.id}/commandes/${orderId}/receptions`}>{t('back')}</Link></section>;if(!['CONFIRMED','CANCELLED'].includes(r.status))notFound();return <section className="space-y-4"><Link className="print-controls inline-flex min-h-11 items-center underline" href={`/c/${company.id}/commandes/${orderId}/receptions`}>{t('back')}</Link><ReceiptReport ledger={r} locale={locale}/></section>;}
