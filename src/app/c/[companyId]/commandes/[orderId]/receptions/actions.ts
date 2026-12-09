'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { safeAction } from '@/app/_lib/safe-action';
import type { FormState } from '@/app/_lib/form-state';
import { prepareReceipt,confirmReceipt,type ReceiptPreview } from '@/modules/purchases';
import { AppError } from '@/platform/errors';
import { orderCompany } from '../../_access';
export type ReceiptReviewState={preview?:ReceiptPreview;token?:string;fingerprint?:string;messageKey?:string;error?:'generic'}|undefined;
export async function prepareAction(companyId:string,id:string,_state:ReceiptReviewState,f:FormData):Promise<ReceiptReviewState>{let result:ReceiptReviewState;const failure=await safeAction(async()=>{if(f.getAll('payload').length!==1||typeof f.get('payload')!=='string'||String(f.get('payload')).length>10000)throw new AppError('orderReceipts.invalid');let value:unknown;try{value=JSON.parse(String(f.get('payload')));}catch{throw new AppError('orderReceipts.invalid');}const {actor}=await orderCompany(Promise.resolve({companyId}),true);result={...await prepareReceipt(actor,id,value),fingerprint:String(f.get('payload'))};return undefined;});return failure?{messageKey:failure.messageKey,error:failure.error?'generic':undefined}:result;}
export async function confirmAction(companyId:string,id:string,_state:FormState,f:FormData):Promise<FormState>{return safeAction(async()=>{if(['token','confirmed'].some(k=>f.getAll(k).length!==1||typeof f.get(k)!=='string'))throw new AppError('orderReceipts.invalid');const {actor}=await orderCompany(Promise.resolve({companyId}),true);await confirmReceipt(actor,id,String(f.get('token')),f.get('confirmed')==='yes');revalidatePath(`/c/${companyId}`,'layout');redirect(`/c/${companyId}/commandes/${id}/receptions`);});}
