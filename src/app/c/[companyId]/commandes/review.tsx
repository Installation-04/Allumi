'use client';
import { useActionState } from 'react';
import { useTranslations } from '@/platform/i18n/client';
import type { Locale } from '@/modules/ledger/client';
import { ActionForm,StateError } from '@/app/_components/ui';
import type { FormState } from '@/app/_lib/form-state';
import type { ReviewState } from './actions';
import { OrderCopy } from '../apercu-commande/copy';
export function ReviewOrder({prepare,confirm,locale,manage}:{prepare:(s:ReviewState,f:FormData)=>Promise<ReviewState>;confirm:(s:FormState,f:FormData)=>Promise<FormState>;locale:Locale;manage:boolean}){const t=useTranslations('purchaseOrders'),[state,action,pending]=useActionState(prepare,undefined);return <section className="space-y-4"><form action={action} className="print-controls space-y-3"><StateError state={state}/><p>{t('reviewHint')}</p><button disabled={pending} className="min-h-11 rounded border px-4 disabled:opacity-50">{pending?t('loading'):t('review')}</button></form>{state?.preview&&<OrderCopy preview={state.preview} locale={locale}/ >}{manage&&state?.token&&<div className="print-controls"><ActionForm key={state.token} action={confirm} label={t('confirm')}><input type="hidden" name="token" value={state.token}/><p>{t('confirmHint')}</p><label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="confirmed" value="yes" required/>{t('confirmCheck')}</label></ActionForm></div>}</section>;}
