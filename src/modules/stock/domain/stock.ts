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
export type StockMove={id:string;kind:'RECEIPT'|'ISSUE'|'REVERSAL';date:string;delta:bigint;before:bigint;reason:string;reversesId:string|null;reversed:boolean};
export type StockDetail={itemId:string;stockId:string|null;name:string;code:string|null;active:boolean;unit:StockUnit|null;balance:bigint;latest:string|null;count:number;page:number;pages:number;moves:StockMove[]};
export function validDate(date:string,today:string,latest:string|null){return isValidIsoDate(date)&&date<=today&&(!latest||date>=latest);}
export type StockLabel='title'|'scope'|'item'|'unit'|'balance'|'date'|'kind'|'delta'|'before'|'after'|'reason'|'reversed'|'yes'|'no'|StockUnit|StockMove['kind'];
export function stockCsv(r:StockDetail,locale:Locale,t:(k:StockLabel)=>string){if(!r.stockId||r.moves.length!==r.count||r.count>EXPORT_LIMIT)throw new RangeError('incomplete stock export');return toCsv([[t('title')],[t('scope')],[t('item'),r.code??'',r.name],[t('unit'),t(r.unit!)],[t('balance'),quantity(r.balance,locale)],[t('date'),t('kind'),t('delta'),t('before'),t('after'),t('reason'),t('reversed')],...r.moves.map(m=>[m.date,t(m.kind),quantity(m.delta,locale),quantity(m.before,locale),quantity(m.before+m.delta,locale),m.reason,t(m.reversed?'yes':'no')])],csvFormatFor(locale));}
