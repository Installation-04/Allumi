import { orderPreviewSchema,orderPriceCents,type OrderPreviewInput,type OrderPreview } from './order-preview';
import { parseQuantity,quantity } from '@/modules/stock/client';
export const ORDER_STATUSES=['DRAFT','CONFIRMED','CANCELLED','DISCARDED'] as const;
export type OrderStatus=typeof ORDER_STATUSES[number];
export type PurchaseOrder={id:string;supplier:string;revision:number;status:OrderStatus;payload:OrderPreviewInput;snapshot:OrderPreview|null;number:string|null;reason:string|null;updatedAt:string};
export function canonicalOrder(input:unknown):OrderPreviewInput{
 const p=orderPreviewSchema.parse(input);return {...p,contactId:p.contactId.toLowerCase(),lines:p.lines.map(l=>{const cents=orderPriceCents(l.unitPrice);return {...l,itemId:l.itemId.toLowerCase(),taxCodeId:l.taxCodeId.toLowerCase(),quantity:quantity(parseQuantity(l.quantity)!),unitPrice:`${cents/100n}.${(cents%100n).toString().padStart(2,'0')}`};})};
}
/** Stable object keys, preserving document line order. SQL JSONB and JS objects hash identically. */
export function canonicalJson(value:unknown):string{
 if(Array.isArray(value))return '['+value.map(canonicalJson).join(',')+']';
 if(value!==null&&typeof value==='object')return '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+canonicalJson((value as Record<string,unknown>)[k])).join(',')+'}';
 return JSON.stringify(value);
}
