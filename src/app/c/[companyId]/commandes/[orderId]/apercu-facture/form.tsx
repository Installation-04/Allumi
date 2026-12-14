"use client";

import { useActionState, useState } from "react";
import { StateError } from "@/app/_components/ui";
import { formatMoney, type Locale } from "@/modules/ledger/client";
import type { StockUnit } from "@/modules/stock/client";
import { useTranslations } from "@/platform/i18n/client";
import type { PreviewState } from "./actions";

type Line = { description: string; quantity: string; unit: StockUnit; unitPrice: string; accountId: string };

export function BillPreviewForm({ action, today, lines, accounts, locale }: {
  action: (previous: PreviewState, form: FormData) => Promise<PreviewState>;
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
  const [selection, setSelection] = useState(() => lines.map(({ quantity, accountId }) => ({
    included: false, quantity, accountId,
  })));
  const update = (index: number, patch: Partial<(typeof selection)[number]>) =>
    setSelection(rows => rows.map((row, i) => i === index ? { ...row, ...patch } : row));
  const selected = selection.flatMap(({ included, quantity, accountId }, index) =>
    included ? [{ index, quantity, accountId }] : []);
  const payload = JSON.stringify({ documentDate, lines: selected });
  const preview = !pending && state?.fingerprint === payload ? state.preview : undefined;
  const money = (cents: string) => formatMoney(BigInt(cents), locale);
  const control = "block min-h-11 w-full rounded border bg-white px-3 dark:bg-stone-900";

  return <div className="space-y-5">
    <form action={submit} className="space-y-4">
      <StateError state={state} />
      <input type="hidden" name="payload" value={payload} />
      <label className="block max-w-xs">{bill("date")}
        <input type="date" required className={control} value={documentDate} onChange={e => setDate(e.target.value)} />
      </label>
      {lines.map((line, index) => {
        const row = selection[index]!;
        return <fieldset key={index} className="space-y-2 rounded border p-4">
          <legend className="px-2 font-semibold">{bill("line", { n: index + 1 })}</legend>
          <label className="flex min-h-11 items-center gap-3">
            <input type="checkbox" checked={row.included} onChange={e => update(index, { included: e.target.checked })} />
            <span>{line.description}</span>
          </label>
          <p>{t("ordered", { quantity: line.quantity, unit: units(line.unit), price: line.unitPrice })}</p>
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
      <p>{bill("date")} · {preview.documentDate}</p>
      <ul>{preview.lines.map((line, index) => <li key={index} className="break-words">
        {line.description} · {line.quantity} {units(line.unit)} · {money(line.amountCents)}
      </li>)}</ul>
      <dl>
        <div><dt className="inline">{bill("subtotal")}</dt> · <dd className="inline">{money(preview.subtotalCents)}</dd></div>
        {preview.taxes.map(tax => <div key={tax.code}><dt className="inline">{tax.code}</dt> · <dd className="inline">{money(tax.amountCents)}</dd></div>)}
        <div className="font-semibold"><dt className="inline">{bill("total")}</dt> · <dd className="inline">{money(preview.totalCents)}</dd></div>
      </dl>
    </section>}
  </div>;
}
