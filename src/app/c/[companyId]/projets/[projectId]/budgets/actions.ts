"use server";
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getLocale } from '@/platform/i18n/server';
import { parseMoney } from '@/modules/ledger';
import { createProjectBudget, updateProjectBudget,updateProjectBudgetTime,parseProjectBudgetDuration } from '@/modules/projects';
import { requireSession } from '@/app/_lib/session';
import { safeAction } from '@/app/_lib/safe-action';
import { textValues, type FormState } from '@/app/_lib/form-state';
import { AppError } from '@/platform/errors';
async function values(form: FormData, create: boolean) {
 const fields=['name','revenue','expense',...(create?['from','to']:[])];
 if(fields.some(k=>form.getAll(k).length!==1||typeof form.get(k)!=='string'))throw new AppError('projectBudget.invalid');
 const raw=textValues(form,fields),locale=(await getLocale())==='en'?'en':'fr-CA';
 const amount=(k:string)=>{const s=raw[k]??'';if(!s.trim())return null;const cents=parseMoney(s,locale);if(cents===null||cents<0n)throw new AppError('projectBudget.amount');return cents;};
 return {name:raw.name??'',revenueCents:amount('revenue'),expenseCents:amount('expense'),from:raw.from??'',to:raw.to??''};
}
export async function createAction(companyId:string,projectId:string,_previous:FormState,form:FormData):Promise<FormState>{
 return safeAction(async()=>{const input=await values(form,true),{userId}=await requireSession(),id=await createProjectBudget({userId,companyId},projectId,input);revalidatePath(`/c/${companyId}`,'layout');redirect(`/c/${companyId}/projets/${projectId}/budgets/${id}`);},textValues(form,['name','from','to','revenue','expense']));
}
export async function updateAction(companyId:string,projectId:string,id:string,revision:number,_previous:FormState,form:FormData):Promise<FormState>{
 return safeAction(async()=>{const input=await values(form,false),{userId}=await requireSession();await updateProjectBudget({userId,companyId},projectId,id,revision,input);revalidatePath(`/c/${companyId}`,'layout');redirect(`/c/${companyId}/projets/${projectId}/budgets/${id}`);},textValues(form,['name','revenue','expense']));
}
export async function updateTimeAction(companyId:string,projectId:string,id:string,revision:number,_previous:FormState,form:FormData):Promise<FormState>{
 return safeAction(async()=>{
  if(['billable','nonBillable'].some(k=>form.getAll(k).length!==1||typeof form.get(k)!=='string')||form.getAll('rate').length>1||form.getAll('rate').some(v=>typeof v!=='string'))throw new AppError('projectBudget.invalid');
  const raw=textValues(form,['billable','nonBillable','rate']),minutes=(key:string)=>{const value=raw[key]??'';if(!value.trim())return null;const parsed=parseProjectBudgetDuration(value);if(parsed===null)throw new AppError('projectBudget.duration');return parsed;};
  let hourlyRateCents:bigint|null|undefined;
  if(form.has('rate')){const value=(raw.rate??'').trim();hourlyRateCents=value?parseMoney(value,(await getLocale())==='en'?'en':'fr-CA'):null;if(value&&(hourlyRateCents===null||hourlyRateCents<0n))throw new AppError('projectBudget.amount');}
  const {userId}=await requireSession();await updateProjectBudgetTime({userId,companyId},projectId,id,revision,{billableMinutes:minutes('billable'),nonBillableMinutes:minutes('nonBillable'),hourlyRateCents});
  revalidatePath(`/c/${companyId}`,'layout');redirect(`/c/${companyId}/projets/${projectId}/budgets/${id}`);
 },textValues(form,['billable','nonBillable','rate']));
}
