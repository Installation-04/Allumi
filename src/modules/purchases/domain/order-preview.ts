import { z } from 'zod';
import { isValidIsoDate,formatMoney,type Locale,MAX_LINE_CENTS } from '@/modules/ledger/client';
import { parseQuantity,quantity,UNITS,type StockUnit } from '@/modules/stock/client';
import { decimalUnits,calculateTaxes,type TaxLine } from '@/modules/taxes/client';
import { toCsv,csvFormatFor } from '@/modules/reports/client';
const text=(max:number)=>z.string().trim().max(max).refine(v=>!/[\p{Cc}\p{Zl}\p{Zp}]/u.test(v));
export const orderPreviewSchema=z.object({contactId:z.uuid(),date:z.string().refine(isValidIsoDate),expectedDate:z.union([z.literal(''),z.string().refine(isValidIsoDate)]),reference:text(100),memo:z.string().trim().max(2000).refine(v=>!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(v)),lines:z.array(z.object({itemId:z.union([z.literal(''),z.uuid()]),description:text(500).min(1),unit:z.enum(UNITS),quantity:z.string().trim().refine(v=>{const n=parseQuantity(v);return n!==null&&n>0n;}),unitPrice:z.string().trim().transform(v=>v.replace(',','.')).refine(v=>/^\d{1,12}(?:\.\d{1,2})?$/.test(v)),taxCodeId:z.uuid()}).refine(l=>l.unit!=='UNIT'||parseQuantity(l.quantity)!==null&&parseQuantity(l.quantity)!%1000n===0n)).min(1).max(50)}).refine(v=>!v.expectedDate||v.expectedDate>=v.date);
export type OrderPreviewInput=z.input<typeof orderPreviewSchema>;
export type OrderPreview={company:string;supplier:string;address:string[];date:string;expectedDate:string;reference:string;memo:string;rounding:'PER_LINE'|'PER_DOCUMENT';lines:{description:string;itemCode:string;unit:StockUnit;quantity:string;unitPriceCents:string;amountCents:string;taxCode:string}[];taxes:{code:string;rate:string;amountCents:string}[];subtotalCents:string;taxCents:string;totalCents:string};
export function orderAmounts(lines:TaxLine[],rounding:'PER_LINE'|'PER_DOCUMENT'){
 const amounts=lines.map(l=>calculateTaxes([l],rounding).subtotalCents),total=calculateTaxes(lines,rounding);
 if(amounts.some(n=>n<0n||n>MAX_LINE_CENTS)||total.totalCents<=0n||total.totalCents>MAX_LINE_CENTS)throw new RangeError('order amount');
 return {amounts,...total};
}
export function orderPriceCents(value:string){return decimalUnits(value)/10000n;}
export type OrderLabel='title'|'watermark'|'supplier'|'date'|'expectedDate'|'reference'|'memo'|'description'|'quantity'|'unit'|'unitPrice'|'amount'|'taxCode'|'subtotal'|'taxes'|'total'|'rounding'|'PER_LINE'|'PER_DOCUMENT'|StockUnit;
export function orderPreviewCsv(p:OrderPreview,locale:Locale,t:(k:OrderLabel)=>string,meta?:{title:string;watermark:string;reason?:string;reasonLabel?:string}){
 const money=(s:string)=>formatMoney(BigInt(s),locale),qty=(s:string)=>quantity(parseQuantity(s)!,locale);
 return toCsv([[meta?.title??t('title')],[meta?.watermark??t('watermark')],[p.company],[t('supplier'),p.supplier,...p.address],[t('date'),p.date],[t('expectedDate'),p.expectedDate],[t('reference'),p.reference],[t('rounding'),t(p.rounding)],[t('description'),'Code',t('quantity'),t('unit'),t('unitPrice'),t('taxCode'),t('amount')],...p.lines.map(l=>[l.description,l.itemCode,qty(l.quantity),t(l.unit),money(l.unitPriceCents),l.taxCode,money(l.amountCents)]),[t('subtotal'),money(p.subtotalCents)],...p.taxes.map(tax=>[t('taxes'),tax.code,tax.rate,money(tax.amountCents)]),[t('total'),money(p.totalCents)],[t('memo'),p.memo],...(meta?.reason?[[meta.reasonLabel??'Reason',meta.reason]]:[])],csvFormatFor(locale));
}
