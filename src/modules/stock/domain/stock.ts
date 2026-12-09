import { isValidIsoDate,type Locale } from '@/modules/ledger/client';
import { toCsv,csvFormatFor } from '@/modules/reports/client';
export const UNITS=['UNIT','KG','L','M'] as const;
export type StockUnit=typeof UNITS[number];
export const MAX_STOCK=1000000000000000n,PAGE_SIZE=50,EXPORT_LIMIT=5000;
export const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function parseQuantity(value:unknown):bigint|null {
 if(typeof value!=='string'||!/^\d{1,13}(?:[.,]\d{1,3})?$/.test(value.trim()))return null;
 const [whole,fraction='']=value.trim().replace(',','.').split('.'),n=BigInt(whole!)*1000n+BigInt(fraction.padEnd(3,'0'));return n<=MAX_STOCK?n:null;
}
export function quantity(n:bigint,locale:Locale='en'):string {const sign=n<0n?'-':'';n=n<0n?-n:n;const f=(n%1000n).toString().padStart(3,'0').replace(/0+$/,'');return sign+(n/1000n).toString()+(f?(locale==='en'?'.':',')+f:'');}
export type StockMove={id:string;kind:'RECEIPT'|'ISSUE'|'REVERSAL';date:string;delta:bigint;before:bigint;reason:string;reversesId:string|null;reversed:boolean;linked?:boolean};
export type StockDetail={itemId:string;stockId:string|null;name:string;code:string|null;active:boolean;unit:StockUnit|null;balance:bigint;threshold:bigint|null;policyRevision:number;latest:string|null;count:number;page:number;pages:number;moves:StockMove[]};
export function validDate(date:string,today:string,latest:string|null){return isValidIsoDate(date)&&date<=today&&(!latest||date>=latest);}
export type StockLabel='title'|'scope'|'item'|'unit'|'balance'|'date'|'kind'|'delta'|'before'|'after'|'reason'|'reversed'|'yes'|'no'|'linked'|StockUnit|StockMove['kind'];
export function stockCsv(r:StockDetail,locale:Locale,t:(k:StockLabel)=>string){if(!r.stockId||r.moves.length!==r.count||r.count>EXPORT_LIMIT)throw new RangeError('incomplete stock export');return toCsv([[t('title')],[t('scope')],[t('item'),r.code??'',r.name],[t('unit'),t(r.unit!)],[t('balance'),quantity(r.balance,locale)],[t('date'),t('kind'),t('delta'),t('before'),t('after'),t('reason'),t('reversed')],...r.moves.map(m=>[m.date,t(m.kind),quantity(m.delta,locale),quantity(m.before,locale),quantity(m.before+m.delta,locale),m.linked?t('linked'):m.reason,t(m.reversed?'yes':'no')])],csvFormatFor(locale));}

export const STOCK_STATUSES=['ALL','LOW','OK','NONE'] as const;
export type StockFilter=typeof STOCK_STATUSES[number];
export type StockStatus=Exclude<StockFilter,'ALL'>|'ARCHIVED';
export const STOCK_LIST_LIMIT=200,STOCK_LIST_EXPORT_LIMIT=1000;
export function stockStatus(balance:bigint,threshold:bigint|null,active=true):StockStatus {return !active?'ARCHIVED':threshold===null?'NONE':balance<=threshold?'LOW':'OK';}
export function stockFilters(q:Record<string,string|string[]|undefined>){
 const search=q.q??'',archived=q.archived,status=q.status??'ALL';
 if(typeof search!=='string'||search.trim().length>100||/[\p{Cc}\p{Zl}\p{Zp}]/u.test(search)||archived!==undefined&&archived!=='1'||typeof status!=='string'||!(STOCK_STATUSES as readonly string[]).includes(status))throw new RangeError('invalid stock filters');
 return {q:search.trim(),archived:archived==='1',status:status as StockFilter};
}
export type StockRow={itemId:string;name:string;code:string|null;unit:StockUnit;active:boolean;balance:bigint;threshold:bigint|null;status:StockStatus};
export type StockListLabel='watchlist'|'threshold'|'noThreshold'|'status'|'search'|'includeArchived'|'yes'|'no'|'item'|'unit'|'balance'|StockStatus|StockUnit|StockFilter;
export function stockListCsv(rows:StockRow[],filters:ReturnType<typeof stockFilters>,locale:Locale,t:(k:StockListLabel)=>string){
 if(rows.length>STOCK_LIST_EXPORT_LIMIT)throw new RangeError('stock export limit');
 return toCsv([[t('watchlist')],[t('search'),filters.q],[t('status'),t(filters.status)],[t('includeArchived'),t(filters.archived?'yes':'no')],[t('item'),'Code',t('unit'),t('balance'),t('threshold'),t('status')],...rows.map(r=>[r.name,r.code??'',t(r.unit),quantity(r.balance,locale),r.threshold===null?t('noThreshold'):quantity(r.threshold,locale),t(r.status)])],csvFormatFor(locale));
}
