'use server';
import { loadCompany } from '../_lib';
import { safeAction } from '@/app/_lib/safe-action';
import { previewPurchaseOrder,type OrderPreview } from '@/modules/purchases';
import { AppError } from '@/platform/errors';
export type OrderPreviewState={preview?:OrderPreview;fingerprint?:string;messageKey?:string;error?:'generic'}|undefined;
export async function orderPreviewAction(companyId:string,_previous:OrderPreviewState,form:FormData):Promise<OrderPreviewState>{
 let preview:OrderPreview|undefined,fingerprint:string|undefined;
 const failure=await safeAction(async()=>{if(form.getAll('payload').length!==1||typeof form.get('payload')!=='string'||String(form.get('payload')).length>100000)throw new AppError('orderPreview.invalid');fingerprint=String(form.get('payload'));let input:unknown;try{input=JSON.parse(fingerprint);}catch{throw new AppError('orderPreview.invalid');}const {actor}=await loadCompany(Promise.resolve({companyId}),'ledger.read');preview=await previewPurchaseOrder(actor,input);return undefined;});
 return failure?{messageKey:failure.messageKey,error:failure.error?'generic':undefined}:{preview,fingerprint};
}
