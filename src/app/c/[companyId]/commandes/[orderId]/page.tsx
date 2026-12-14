import Link from 'next/link';
import { notFound } from 'next/navigation';
import { can } from '@/modules/companies';
import { getPurchaseOrder,orderPriceCents } from '@/modules/purchases';
import { formatMoney } from '@/modules/ledger';
import { quantity,parseQuantity } from '@/modules/stock';
import { AppError } from '@/platform/errors';
import { getTranslations } from '@/platform/i18n/server';
import { ActionForm,Field } from '@/app/_components/ui';
import { OrderCopy } from '../../apercu-commande/copy';
import { orderCompany } from '../_access';
import { closeOrderAction,confirmOrderAction,reviewOrderAction } from '../actions';
import { ReviewOrder } from '../review';
export const dynamic='force-dynamic';
export default async function Page({params}:{params:Promise<{companyId:string;orderId:string}>}){const {actor,company,locale}=await orderCompany(params),{orderId}=await params,t=await getTranslations('purchaseOrders'),pt=await getTranslations('orderPreview'),r=await getPurchaseOrder(actor,orderId).catch(e=>{if(e instanceof AppError&&e.key==='purchaseOrders.notFound')notFound();throw e;}),manage=can(company,'purchaseOrder.manage'),base=`/c/${company.id}/commandes`;
 return <section className="min-w-0 space-y-5 break-words"><div className="print-controls space-y-3"><h1 className="text-2xl font-semibold">{r.number??t('DRAFT')}</h1><p role="status">{t(r.status)}</p><p>{t('scope')}</p><Link className="inline-flex min-h-11 items-center underline" href={base}>{t('back')}</Link>{['CONFIRMED','CANCELLED'].includes(r.status)&&<Link className="ml-4 inline-flex min-h-11 items-center underline" href={`${base}/${orderId}/receptions`}>{(await getTranslations('orderReceipts'))('title')}</Link>}{['CONFIRMED','CANCELLED'].includes(r.status)&&can(company,'ledger.read')&&<Link className="ml-4 inline-flex min-h-11 items-center underline" href={`${base}/${orderId}/facturation`}>{(await getTranslations('orderBillingLedger'))('title')}</Link>}{r.status==='CONFIRMED'&&can(company,'entry.post')&&<Link className="ml-4 inline-flex min-h-11 items-center underline" href={`${base}/${orderId}/apercu-facture`}>{(await getTranslations('orderBillPreview'))('title')}</Link>}{r.status==='DRAFT'&&manage&&<Link className="ml-4 inline-flex min-h-11 items-center underline" href={`${base}/${orderId}/modifier`}>{t('edit')}</Link>}</div>
 {r.snapshot&&(r.status==='CONFIRMED'||r.status==='CANCELLED')?<OrderCopy preview={r.snapshot} locale={locale} kind={r.status} number={r.number} reason={r.reason}/>:<><div className="space-y-2 rounded border p-4"><h2 className="font-semibold">{r.supplier}</h2><p>{r.payload.date} · {r.payload.reference}</p><p>{t('draftHint')}</p><ul>{r.payload.lines.map((l,i)=><li key={i}>{l.description} · {quantity(parseQuantity(l.quantity)!,locale)} {pt(l.unit)} × {formatMoney(orderPriceCents(l.unitPrice),locale)}</li>)}</ul>{r.reason&&<p>{t('reason')}: {r.reason}</p>}</div>{r.status==='DRAFT'&&<ReviewOrder key={r.revision} prepare={reviewOrderAction.bind(null,company.id,orderId)} confirm={confirmOrderAction.bind(null,company.id,orderId)} locale={locale} manage={manage}/>}</>}
 {manage&&(r.status==='DRAFT'||r.status==='CONFIRMED')&&<details className="print-controls rounded border p-4"><summary className="min-h-11 cursor-pointer">{t(r.status==='DRAFT'?'discard':'cancel')}</summary><p>{(await getTranslations('orderReceipts'))('cancelledHint')}</p><ActionForm action={closeOrderAction.bind(null,company.id,orderId,r.revision)} label={t(r.status==='DRAFT'?'discard':'cancel')}><Field name="reason" label={t('reason')}/><label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="confirmed" value="yes" required/>{t('closeCheck')}</label></ActionForm></details>}</section>;
}
