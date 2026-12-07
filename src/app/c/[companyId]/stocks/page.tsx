import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from '@/platform/i18n/server';
import { listStock,quantity,stockFilters,STOCK_STATUSES } from '@/modules/stock';
import { loadCompany } from '../_lib';
export const dynamic='force-dynamic';
export default async function Page({params,searchParams}:{params:Promise<{companyId:string}>;searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const {company,actor,locale}=await loadCompany(params,'catalog.read'),t=await getTranslations('stock');let filters:ReturnType<typeof stockFilters>;
 try{filters=stockFilters(await searchParams);}catch{notFound();}
 const r=await listStock(actor,filters.q,filters.archived,filters.status),query=new URLSearchParams({q:filters.q,status:filters.status,...(filters.archived?{archived:'1'}:{})});
 return <section className="min-w-0 space-y-5 break-words"><h1 className="text-2xl font-semibold">{t('title')}</h1><p>{t('scope')}</p><p>{t('thresholdScope')}</p><div className="flex flex-wrap gap-4"><Link className="inline-flex min-h-11 items-center underline" href={`/c/${company.id}/catalogue`}>{t('catalogue')}</Link><a className="inline-flex min-h-11 items-center underline" href={`/c/${company.id}/stocks/export?${query}`}>{t('exportList')}</a></div>
 <form className="flex flex-wrap items-end gap-3"><label>{t('search')}<input name="q" maxLength={100} defaultValue={filters.q} className="block min-h-11 rounded border bg-white px-3 dark:bg-stone-900"/></label><label>{t('status')}<select name="status" defaultValue={filters.status} className="block min-h-11 rounded border bg-white px-3 dark:bg-stone-900">{STOCK_STATUSES.map(s=><option key={s} value={s}>{t(s)}</option>)}</select></label><label className="inline-flex min-h-11 items-center gap-2"><input type="checkbox" name="archived" value="1" defaultChecked={filters.archived}/>{t('includeArchived')}</label><button className="min-h-11 rounded border px-4">{t('search')}</button></form>{r.truncated&&<p role="status">{t('truncated')}</p>}
 <ul className="grid gap-3 lg:grid-cols-2">{r.rows.map(i=><li key={i.itemId}><Link className="block space-y-2 rounded border p-4" href={`/c/${company.id}/stocks/${i.itemId}`}><h2 className="font-semibold underline">{i.code} · {i.name}</h2><p>{quantity(i.balance,locale)} {t(i.unit)}</p><p>{t('threshold')}: {i.threshold===null?t('noThreshold'):`${quantity(i.threshold,locale)} ${t(i.unit)}`}</p><p className="font-semibold">{t(i.status)}</p></Link></li>)}</ul>{!r.rows.length&&<p>{t('empty')}</p>}<p className="text-sm">{t('limits')}</p></section>;
}
