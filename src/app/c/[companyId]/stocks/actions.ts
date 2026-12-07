"use server";
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireSession } from '@/app/_lib/session';
import { safeAction } from '@/app/_lib/safe-action';
import { textValues,type FormState } from '@/app/_lib/form-state';
import { enableStock,recordStock,setStockThreshold } from '@/modules/stock';
import { AppError } from '@/platform/errors';
function one(form:FormData,names:string[]){if(names.some(n=>form.getAll(n).length!==1||typeof form.get(n)!=='string'))throw new AppError('stock.invalid');}
function done(companyId:string,itemId:string){revalidatePath(`/c/${companyId}/stocks`);revalidatePath(`/c/${companyId}/stocks/${itemId}`);redirect(`/c/${companyId}/stocks/${itemId}`);}
export async function enableAction(companyId:string,itemId:string,key:string,_state:FormState,form:FormData):Promise<FormState>{return safeAction(async()=>{one(form,['unit','confirmed']);const {userId}=await requireSession();await enableStock({userId,companyId},itemId,String(form.get('unit')),key,form.get('confirmed')==='yes');done(companyId,itemId);},textValues(form,['unit']));}
export async function movementAction(companyId:string,itemId:string,before:string,key:string,reversesId:string|null,_state:FormState,form:FormData):Promise<FormState>{const names=reversesId?['date','reason','confirmed']:['date','reason','kind','amount','confirmed'];return safeAction(async()=>{one(form,names);const {userId}=await requireSession(),kind=reversesId?'REVERSAL':String(form.get('kind'));if(!['RECEIPT','ISSUE','REVERSAL'].includes(kind)||(!reversesId&&kind==='REVERSAL'))throw new AppError('stock.invalid');await recordStock({userId,companyId},itemId,{requestKey:key,before,date:String(form.get('date')),reason:String(form.get('reason')),kind:kind as 'RECEIPT'|'ISSUE'|'REVERSAL',amount:reversesId?'':String(form.get('amount')),...(reversesId?{reversesId}:{})},form.get('confirmed')==='yes');done(companyId,itemId);},textValues(form,names));}

export async function thresholdAction(companyId:string,itemId:string,revision:number,_state:FormState,form:FormData):Promise<FormState>{return safeAction(async()=>{one(form,['threshold','confirmed']);const {userId}=await requireSession();await setStockThreshold({userId,companyId},itemId,revision,String(form.get('threshold')),form.get('confirmed')==='yes');done(companyId,itemId);},textValues(form,['threshold']));}
