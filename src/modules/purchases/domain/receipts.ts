import { z } from 'zod';
import { parseQuantity,quantity,type StockUnit } from '@/modules/stock/client';
import { toCsv,csvFormatFor } from '@/modules/reports/client';
import type { Locale } from '@/modules/ledger/client';
export const RECEIPT_PAGE=50,RECEIPT_EXPORT_LIMIT=5000;
export const receiptInputSchema=z.object({lineIndex:z.number().int().min(0).max(49),kind:z.enum(['RECEIPT','REVERSAL']),amount:z.string().trim().max(30),date:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),reason:z.string().trim().min(1).max(500).refine(v=>!/[\p{Cc}\p{Zl}\p{Zp}]/u.test(v)),reversesId:z.union([z.uuid(),z.literal('')]).default('')}).superRefine((v,c)=>{if(v.kind==='RECEIPT'?(v.reversesId!==''||parseQuantity(v.amount)===null||parseQuantity(v.amount)===0n):!v.reversesId)c.addIssue({code:'custom',message:'Invalid receipt quantity or inverse'});});
export type ReceiptInput=z.infer<typeof receiptInputSchema>;
export type ReceiptLine={index:number;description:string;itemId:string;stockId:string|null;unit:StockUnit;stockUnit:StockUnit|null;active:boolean;ordered:string;received:string;balance:string;stockCount:string;latest:string|null};
export type ReceiptEntry={id:string;lineIndex:number;kind:'RECEIPT'|'REVERSAL';delta:string;date:string;before:string;receivedBefore:string;reason:string;reversesId:string|null;reversed:boolean};
export type ReceiptLedger={orderId:string;number:string|null;status:string;revision:number;receiptCount:string;lines:ReceiptLine[];count:number;page:number;pages:number;entries:ReceiptEntry[]};
export type ReceiptPreview={number:string;lineIndex:number;description:string;unit:StockUnit;kind:'RECEIPT'|'REVERSAL';date:string;reason:string;delta:string;balance:string;after:string;received:string;receivedAfter:string;ordered:string};
export type ReceiptLabel='title'|'scope'|'order'|'state'|'line'|'ordered'|'received'|'remaining'|'date'|'kind'|'delta'|'before'|'after'|'reason'|'reversed'|'yes'|'no'|'RECEIPT'|'REVERSAL'|'CONFIRMED'|'CANCELLED'|StockUnit;
export function receiptsCsv(r:ReceiptLedger,locale:Locale,t:(key:ReceiptLabel)=>string){
 if(!['CONFIRMED','CANCELLED'].includes(r.status)||r.entries.length!==r.count||r.count>RECEIPT_EXPORT_LIMIT)throw new RangeError('Incomplete receipt export');
 const q=(v:string)=>quantity(BigInt(v),locale);
 return toCsv([[t('title')],[t('scope')],[t('order'),r.number??''],[t('state'),t(r.status as 'CONFIRMED'|'CANCELLED')],[t('line'),t('ordered'),t('received'),t('remaining')],...r.lines.map(l=>[`${l.index+1}. ${l.description} (${t(l.unit)})`,q(l.ordered),q(l.received),q((BigInt(l.ordered)-BigInt(l.received)).toString())]),[t('date'),t('line'),t('kind'),t('delta'),t('before'),t('after'),t('reason'),t('reversed')],...r.entries.map(e=>[e.date,String(e.lineIndex+1),t(e.kind),q(e.delta),q(e.before),q((BigInt(e.before)+BigInt(e.delta)).toString()),e.reason,t(e.reversed?'yes':'no')])],csvFormatFor(locale));
}
