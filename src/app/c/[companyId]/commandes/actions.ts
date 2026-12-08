'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { safeAction } from '@/app/_lib/safe-action';
import type { FormState } from '@/app/_lib/form-state';
import { previewBuyerOrder,savePurchaseOrder,preparePurchaseOrder,confirmPurchaseOrder,closePurchaseOrder,type OrderPreview } from '@/modules/purchases';
import { AppError } from '@/platform/errors';
import { orderCompany } from './_access';
import type { OrderPreviewState } from '../apercu-commande/actions';
export type ReviewState={preview?:OrderPreview;token?:string;messageKey?:string;error?:'generic'}|undefined;
function one(f:FormData,names:string[]){if(names.some(n=>f.getAll(n).length!==1||typeof f.get(n)!=='string'))throw new AppError('purchaseOrders.invalid');}
function payload(f:FormData){one(f,['payload']);if(String(f.get('payload')).length>100000)throw new AppError('purchaseOrders.invalid');try{return JSON.parse(String(f.get('payload'))) as unknown;}catch{throw new AppError('purchaseOrders.invalid');}}
function done(companyId:string,id:string){revalidatePath(`/c/${companyId}/commandes`);revalidatePath(`/c/${companyId}/commandes/${id}`);redirect(`/c/${companyId}/commandes/${id}`);}
export async function buyerPreviewAction(companyId:string,_state:OrderPreviewState,f:FormData):Promise<OrderPreviewState>{let preview:OrderPreview|undefined;const failure=await safeAction(async()=>{const input=payload(f),{actor}=await orderCompany(Promise.resolve({companyId}));preview=await previewBuyerOrder(actor,input);return undefined;});return failure?{messageKey:failure.messageKey,error:failure.error?'generic':undefined}:{preview,fingerprint:String(f.get('payload'))};}
export async function saveOrderAction(companyId:string,id:string,revision:number,_state:FormState,f:FormData):Promise<FormState>{return safeAction(async()=>{const input=payload(f),{actor}=await orderCompany(Promise.resolve({companyId}),true);await savePurchaseOrder(actor,id,revision,input);done(companyId,id);});}
export async function reviewOrderAction(companyId:string,id:string,_state:ReviewState,_form:FormData):Promise<ReviewState>{let result:ReviewState;const failure=await safeAction(async()=>{const {actor}=await orderCompany(Promise.resolve({companyId}));result=await preparePurchaseOrder(actor,id);return undefined;});return failure?{messageKey:failure.messageKey,error:failure.error?'generic':undefined}:result;}
export async function confirmOrderAction(companyId:string,id:string,_state:FormState,f:FormData):Promise<FormState>{return safeAction(async()=>{one(f,['token','confirmed']);const {actor}=await orderCompany(Promise.resolve({companyId}),true);await confirmPurchaseOrder(actor,id,String(f.get('token')),f.get('confirmed')==='yes');done(companyId,id);});}
export async function closeOrderAction(companyId:string,id:string,revision:number,_state:FormState,f:FormData):Promise<FormState>{return safeAction(async()=>{one(f,['reason','confirmed']);const {actor}=await orderCompany(Promise.resolve({companyId}),true);await closePurchaseOrder(actor,id,revision,String(f.get('reason')),f.get('confirmed')==='yes');done(companyId,id);});}
