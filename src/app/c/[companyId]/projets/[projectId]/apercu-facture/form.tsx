'use client';
import { useActionState, useState } from 'react';
import { useTranslations } from '@/platform/i18n/client';
import { formatMoney, type Locale } from '@/modules/ledger/client';
import { projectBudgetDuration } from '@/modules/projects/client';
import { ActionForm, Field, SelectField, StateError, SubmitButton } from '@/app/_components/ui';
import { FOCUS } from '@/app/_components/focus';
import type { FormState } from '@/app/_lib/form-state';
import type { PreviewState } from './actions';
export function TimeInvoiceForm({ action, projectRevision, code, from, to, today, rows, accounts, codes, locale, createAction }: {
  createAction?: (previous:FormState,form:FormData)=>Promise<FormState>;
  action: (previous: PreviewState, form: FormData) => Promise<PreviewState>; projectRevision: number; code: string;
  from: string; to: string; today: string; rows: { id: string; revision: number; date: string; minutes: number }[];
  accounts: { value: string; label: string }[]; codes: { value: string; label: string }[]; locale: Locale;
}) {
  const t = useTranslations('projectInvoice'), [state, formAction] = useActionState(action, undefined), [dirty, setDirty] = useState(false), [seen, setSeen] = useState(state);
  if (seen !== state) { setSeen(state); setDirty(false); }
  const r = dirty ? undefined : state?.preview, money = (n: string) => formatMoney(BigInt(n), locale);
  return <div className="space-y-6"><form action={formAction} onReset={e => e.preventDefault()} onChange={() => setDirty(true)} onSubmit={() => setDirty(true)} className="space-y-4">
    <StateError state={dirty ? undefined : state}/>
    <input type="hidden" name="projectRevision" value={projectRevision}/><input type="hidden" name="from" value={from}/><input type="hidden" name="to" value={to}/>
    <fieldset className="space-y-2 rounded border p-4"><legend className="px-1 font-semibold">{t('select')}</legend><p className="text-sm">{t('selectionHint')}</p>
      {rows.map(e => <label key={e.id} className="flex min-h-11 items-center gap-3 rounded border p-3"><input type="checkbox" name="entry" value={`${e.id}:${e.revision}`} className={`h-5 w-5 shrink-0 ${FOCUS}`}/><span className="min-w-0 flex-1">{e.date}</span><span className="tabular-nums">{projectBudgetDuration(BigInt(e.minutes), locale, false)}</span></label>)}
    </fieldset>
    <div className="grid gap-4 sm:grid-cols-2"><Field name="issueDate" label={t('issueDate')} type="date" defaultValue={today}/><Field name="dueDate" label={t('dueDate')} type="date" defaultValue={today}/></div>
    <Field name="rate" label={t('rate')} inputMode="decimal" hint={t('rateHint')} autoComplete="off"/>
    <Field name="description" label={t('description')} defaultValue={`${t('service')} — ${code}`} hint={t('descriptionHint')}/>
    <SelectField name="accountId" label={t('account')} options={[{ value: '', label: t('choose') }, ...accounts]}/>
    <SelectField name="taxCodeId" label={t('taxCode')} options={[{ value: '', label: t('choose') }, ...codes]}/>
    <SubmitButton pendingLabel={t('calculating')}>{t('calculate')}</SubmitButton>
  </form>{r && <section role="status" aria-label={t('result')} className="space-y-4 rounded-xl border p-4 sm:p-6"><h2 className="text-xl font-semibold">{t('result')}</h2><p>{r.customer} — {r.code}</p><p className="whitespace-pre-wrap break-words">{r.description}</p><p>{t('selectedSummary', { count: r.count, duration: projectBudgetDuration(BigInt(r.minutes), locale, false) })}</p><p>{t('rate')}: <strong>{money(r.hourlyRateCents)}</strong></p><p>{t('period', { from: r.from, to: r.to })}</p><p>{t('dates', { issue: r.issueDate, due: r.dueDate })}</p><p>{t('lineHint')}</p><dl className="space-y-3 tabular-nums">{[[t('subtotal'), r.subtotalCents], ...r.taxes.map(tax => [tax.code, tax.amountCents]), [t('total'), r.totalCents]].map(([label, value], i) => <div key={i} className={`flex flex-wrap justify-between gap-3 ${i === r.taxes.length + 1 ? 'border-t pt-3 font-bold' : ''}`}><dt>{label}</dt><dd>{money(value!)}</dd></div>)}</dl><p className="text-sm">{t(r.rounding === 'PER_LINE' ? 'perLine' : 'perDocument')}</p><p className="text-sm">{t('resultHint')}</p>{createAction&&r.reviewToken&&<ActionForm key={r.reviewToken} action={createAction} label={t('createDraft')} variant="primary"><input type="hidden" name="reviewToken" value={r.reviewToken}/><label className="flex min-h-11 items-start gap-3"><input className={`mt-1 h-5 w-5 shrink-0 ${FOCUS}`} type="checkbox" name="confirmed" value="yes" required/><span>{t('confirmCreate')}</span></label></ActionForm>}</section>}</div>;
}
