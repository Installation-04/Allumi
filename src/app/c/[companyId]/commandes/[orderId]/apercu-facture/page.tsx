import Link from "next/link";
import { notFound } from "next/navigation";
import { can } from "@/modules/companies";
import { todayIso } from "@/modules/ledger";
import { getOrderBillPreviewOptions } from "@/modules/purchases";
import { AppError } from "@/platform/errors";
import { getTranslations } from "@/platform/i18n/server";
import { orderCompany } from "../../_access";
import { confirmBillAction, previewBillAction } from "./actions";
import { BillPreviewForm } from "./form";

export default async function Page({ params }: {
  params: Promise<{ companyId: string; orderId: string }>;
}) {
  const { actor, company, locale } = await orderCompany(params);
  if (!can(company, "entry.post")) notFound();
  const { orderId } = await params;
  const options = await getOrderBillPreviewOptions(actor, orderId).catch(error => {
    if (error instanceof AppError && ["purchaseOrders.notFound", "purchaseOrders.closed"].includes(error.key)) notFound();
    throw error;
  });
  const t = await getTranslations("orderBillPreview");
  const orders = await getTranslations("purchaseOrders");
  const accounts = options.accounts.map(account => ({
    id: account.id, label: `${account.code} · ${locale === "en" ? account.nameEn : account.nameFr}`,
  }));
  return <section className="max-w-4xl space-y-4">
    <Link className="inline-flex min-h-11 items-center underline" href={`/c/${company.id}/commandes/${orderId}`}>{orders("back")}</Link>
    <h1 className="text-2xl font-semibold">{t("title")}</h1>
    <p>{options.number} · {options.supplier}</p>
    <p>{t("scope")}</p>
    <BillPreviewForm action={previewBillAction.bind(null, company.id, orderId, options.revision)}
      confirm={can(company, "purchaseOrder.manage") ? confirmBillAction.bind(null, company.id, orderId) : undefined}
      today={todayIso()} lines={options.lines} accounts={accounts} locale={locale} />
  </section>;
}
