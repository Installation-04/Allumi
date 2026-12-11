"use client";

import { useActionState, useState } from "react";
import { ActionForm, StateError } from "@/app/_components/ui";
import { formatMoney, type Locale } from "@/modules/ledger/client";
import { parseQuantity, quantity, type StockUnit } from "@/modules/stock/client";
import { useTranslations } from "@/platform/i18n/client";
import type { FormState } from "@/app/_lib/form-state";
import type { PreviewState } from "./actions";

type Line = { description: string; quantity: string; remaining: string; unit: StockUnit; unitPrice: string; accountId: string };

export function BillPreviewForm({ action, confirm, today, lines, accounts, locale }: {
  action: (previous: PreviewState, form: FormData) => Promise<PreviewState>;
  confirm?: (previous: FormState, form: FormData) => Promise<FormState>;
  today: string;
  lines: Line[];
  accounts: { id: string; label: string }[];
  locale: Locale;
}) {
  const t = useTranslations("orderBillPreview");
  const bill = useTranslations("purchases");
  const units = useTranslations("orderPreview");
  const [state, submit, pending] = useActionState(action, undefined);
  const [documentDate, setDate] = useState(today);
  const [dueDate, setDueDate] = useState("");
  const [supplierReference, setReference] = useState("");
  const [editVersion, setEditVersion] = useState(0);
  const invalidate = () => setEditVersion(version => version + 1);
  const [selection, setSelection] = useState(() => lines.map(({ remaining, accountId }) => ({
    included: false, quantity: remaining, accountId,
  })));
  const update = (index: number, patch: Partial<(typeof selection)[number]>) => {
    invalidate();
    setSelection(rows => rows.map((row, i) => i === index ? { ...row, ...patch } : row));
  };
  const selected = selection.flatMap(({ included, quantity, accountId }, index) =>
    included ? [{ index, quantity, accountId }] : []);
  const payload = JSON.stringify({ documentDate, dueDate: dueDate || documentDate, supplierReference, lines: selected, editVersion });
  const preview = !pending && state?.fingerprint === payload ? state.preview : undefined;
  const measure = (value: string) => quantity(parseQuantity(value)!, locale);
  const money = (cents: string) => formatMoney(BigInt(cents), locale);
  const control = "block min-h-11 w-full rounded border bg-white px-3 dark:bg-stone-900";

  return <div className="space-y-5">
    <form action={submit} className="space-y-4">
      <StateError state={state} />
      <input type="hidden" name="payload" value={payload} />
      <div className="grid gap-3 sm:grid-cols-2">
        <label>{bill("date")}
          <input type="date" required className={control} value={documentDate} onChange={e => { invalidate(); setDate(e.target.value); }} />
        </label>
        <label>{bill("due")}
          <input type="date" required min={documentDate} className={control} value={dueDate || documentDate}
            onChange={e => { invalidate(); setDueDate(e.target.value); }} />
        </label>
        <label>{bill("supplierReference")}
          <input maxLength={100} className={control} value={supplierReference} onChange={e => { invalidate(); setReference(e.target.value); }} />
        </label>
      </div>
      {lines.map((line, index) => {
        const row = selection[index]!;
        return <fieldset key={index} className="space-y-2 rounded border p-4">
          <legend className="px-2 font-semibold">{bill("line", { n: index + 1 })}</legend>
          <label className="flex min-h-11 items-center gap-3">
            <input type="checkbox" disabled={line.remaining === "0"} checked={row.included} onChange={e => update(index, { included: e.target.checked })} />
            <span>{line.description}</span>
          </label>
          <p>{t("ordered", { quantity: measure(line.quantity), unit: units(line.unit), price: line.unitPrice })}</p>
          <p>{t("remaining", { quantity: measure(line.remaining), unit: units(line.unit) })}</p>
          {row.included && <div className="grid gap-3 sm:grid-cols-2">
            <label>{bill("quantity")}<input required inputMode="decimal" maxLength={20} className={control}
              value={row.quantity} onChange={e => update(index, { quantity: e.target.value })} /></label>
            <label>{bill("account")}<select required value={row.accountId} className={control}
              onChange={e => update(index, { accountId: e.target.value })}>
              <option value="">{bill("choose")}</option>
              {accounts.map(account => <option key={account.id} value={account.id}>{account.label}</option>)}
            </select></label>
          </div>}
        </fieldset>;
      })}
      <button className="min-h-11 rounded border px-4 disabled:opacity-50" disabled={pending || !selected.length}>
        {pending ? t("loading") : t("calculate")}
      </button>
    </form>
    {preview && <section aria-live="polite" className="space-y-2 rounded border p-4">
      <h2 className="text-lg font-semibold">{t("title")}</h2>
      <p>{bill("date")} · {preview.documentDate} · {bill("due")} · {preview.dueDate}</p>
      {preview.supplierReference && <p>{bill("supplierReference")} · {preview.supplierReference}</p>}
      <ul>{preview.lines.map((line, index) => <li key={index} className="break-words">
        {line.description} · {measure(line.quantity)} {units(line.unit)} · {money(line.amountCents)}
      </li>)}</ul>
      <dl>
        <div><dt className="inline">{bill("subtotal")}</dt> · <dd className="inline">{money(preview.subtotalCents)}</dd></div>
        {preview.taxes.map(tax => <div key={tax.code}><dt className="inline">{tax.code}</dt> · <dd className="inline">{money(tax.amountCents)}</dd></div>)}
        <div className="font-semibold"><dt className="inline">{bill("total")}</dt> · <dd className="inline">{money(preview.totalCents)}</dd></div>
      </dl>
    </section>}
    {preview && confirm && <ActionForm key={preview.token} action={confirm} label={t("create")} variant="primary">
      <input type="hidden" name="token" value={preview.token} />
      <label className="flex min-h-11 items-center gap-3">
        <input type="checkbox" name="confirmed" value="yes" required />
        {t("confirm")}
      </label>
    </ActionForm>}
  </div>;
}
