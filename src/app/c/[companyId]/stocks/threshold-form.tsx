'use client';
import { useId,useState } from 'react';
import { useTranslations } from '@/platform/i18n/client';
import { parseQuantity,stockStatus,type StockUnit } from '@/modules/stock/client';
import { StateError,SubmitButton,useScopedAction } from '@/app/_components/ui';
import type { FormState } from '@/app/_lib/form-state';
type Props={action:(state:FormState,form:FormData)=>Promise<FormState>;balance:string;initial:string;unit:StockUnit};
function Fields({balance,initial,unit}:{balance:string;initial:string;unit:StockUnit}){
 const t=useTranslations('stock'),id=useId(),[value,setValue]=useState(initial),[confirmed,setConfirmed]=useState(false),threshold=value.trim()===''?null:parseQuantity(value),valid=value.trim()===''||threshold!==null&&(unit!=='UNIT'||threshold%1000n===0n);
 return <><label htmlFor={id} className="block">{t('threshold')}</label><input id={id} name="threshold" inputMode="decimal" value={value} onChange={e=>{setValue(e.target.value);setConfirmed(false);}} aria-describedby={`${id}-hint`} className="block min-h-11 w-full rounded border bg-white px-3 dark:bg-stone-900"/><p id={`${id}-hint`}>{t('thresholdHint')}</p><p>{t('preview')}: <output aria-live="polite">{valid?t(stockStatus(BigInt(balance),threshold)):t('invalidThreshold')}</output></p><p>{t('previewHint')}</p><label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="confirmed" value="yes" required checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>{t('policyConfirm')}</label></>;
}
export function ThresholdForm({action,balance,initial,unit}:Props){const t=useTranslations('stock'),{state,formAction,scope}=useScopedAction(action);return <details><summary className="min-h-11 cursor-pointer underline">{t('editThreshold')}</summary><form action={formAction} className="space-y-3"><StateError state={state}/><Fields key={scope.attempt} balance={balance} initial={scope.values?.threshold??initial} unit={unit}/><SubmitButton>{t('saveThreshold')}</SubmitButton></form></details>;}
