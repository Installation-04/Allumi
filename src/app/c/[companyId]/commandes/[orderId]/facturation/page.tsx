import Link from "next/link";
import { notFound } from "next/navigation";
import { can } from "@/modules/companies";
import { getOrderBillingLedger } from "@/modules/purchases";
import { quantity } from "@/modules/stock";
import { AppError } from "@/platform/errors";
import { getTranslations } from "@/platform/i18n/server";
import { orderCompany } from "../../_access";

export default async function Page({ params, searchParams }: {
  params: Promise<{ companyId: string; orderId: string }>;
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  const { actor, company, locale } = await orderCompany(params);
  if (!can(company, "ledger.read")) notFound();
  const { orderId } = await params;
  const { page } = await searchParams;
  if (page !== undefined && (typeof page !== "string" || !/^[1-9]\d{0,6}$/.test(page))) notFound();
  const ledger = await getOrderBillingLedger(actor, orderId, Number(page ?? 1)).catch(error => {
    if (error instanceof AppError && error.key === "purchaseOrders.notFound") notFound();
    throw error;
  });
  const t = await getTranslations("orderBillingLedger");
  const receipts = await getTranslations("orderReceipts");
  const orders = await getTranslations("purchaseOrders");
  const units = await getTranslations("orderPreview");
  const base = `/c/${company.id}/commandes/${orderId}`;
  const billBase = `/c/${company.id}/achats`;
  const linkStyle = "inline-flex min-h-11 items-center underline";
  const measure = (milli: string) => quantity(BigInt(milli), locale);

  return <section className="max-w-5xl space-y-5 break-words">
    <nav aria-label={t("navigation")} className="flex flex-wrap gap-x-5">
      <Link className={linkStyle} href={base}>{t("back")}</Link>
      <Link className={linkStyle} href={`${base}/receptions`}>{receipts("title")}</Link>
      {ledger.status === "CONFIRMED" && can(company, "entry.post") &&
        <Link className={linkStyle} href={`${base}/apercu-facture`}>{t("preview")}</Link>}
    </nav>
    <h1 className="text-2xl font-semibold">{t("title")} · {ledger.number}</h1>
    {ledger.status === "CANCELLED" && <p>{orders("CANCELLED")}</p>}
    <p>{t("scope")}</p>

    <ul className="space-y-3">{ledger.lines.map(line => <li key={line.index} className="space-y-2 rounded border p-4">
      <h2 className="font-semibold">{line.index + 1}. {line.description} · {units(line.unit)}</h2>
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {(["ordered", "received", "reserved", "remaining"] as const).map(key => <div key={key}>
          <dt>{t(key)}</dt><dd className="font-semibold tabular-nums">{measure(line[key])}</dd>
        </div>)}
      </dl>
    </li>)}</ul>

    <h2 className="text-xl font-semibold">{t("history")}</h2>
    {!ledger.entries.length && <p>{t("empty")}</p>}
    <ul className="space-y-3">{ledger.entries.map(entry => <li key={entry.id} className="space-y-2 rounded border p-4">
      <div className="flex flex-wrap items-center gap-x-3">
        <h3 className="font-semibold">{t(entry.state)}</h3>
        <p>{t("linkedOn")} <time dateTime={entry.date}>{entry.date}</time></p>
        {entry.documentId && <Link className={linkStyle}
          href={`${billBase}/${entry.state === "DRAFT" ? "" : "validees/"}${entry.documentId}`}>
          {entry.number ?? entry.reference ?? t("openDraft")}
        </Link>}
      </div>
      {entry.released && <p>{t("releasedDate", { date: entry.released })}</p>}
      <ul>{entry.sources.map(source => <li key={source.index}>
        {source.index + 1}. {ledger.lines[source.index]?.description} · {measure(source.milli)} {units(source.unit)}
      </li>)}</ul>
    </li>)}</ul>
    {ledger.pages > 1 && <nav aria-label={t("history")} className="flex flex-wrap items-center gap-x-5">
      {ledger.page > 1 && <Link className={linkStyle} href={`${base}/facturation?page=${ledger.page - 1}`}>{receipts("previous")}</Link>}
      <p>{receipts("page", { page: ledger.page, pages: ledger.pages })}</p>
      {ledger.page < ledger.pages && <Link className={linkStyle} href={`${base}/facturation?page=${ledger.page + 1}`}>{receipts("next")}</Link>}
    </nav>}
  </section>;
}
