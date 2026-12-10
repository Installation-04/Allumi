import "server-only";
import { z } from "zod";
import { requireRole } from "@/modules/companies";
import { parseQuantity } from "@/modules/stock/client";
import { AppError } from "@/platform/errors";
import { withCompany, type CompanyContext } from "@/platform/tenant";
import { draftSchema } from "../domain/draft";
import { calculateDraft, getDraftOptions } from "./drafts";
import { readOrder, requireOrderAccess } from "./orders";

const inputSchema = z.object({
  revision: z.number().int().positive(),
  documentDate: z.string(),
  lines: z.array(z.object({
    index: z.number().int().min(0).max(49),
    quantity: z.string().trim().max(20),
    accountId: z.uuid(),
  })).min(1).max(50),
});

export async function getOrderBillPreviewOptions(actor: CompanyContext, id: string) {
  const order = await withCompany(actor, async tx => {
    await requireRole(tx, "entry.post");
    await requireOrderAccess(tx);
    return readOrder(tx, actor, id);
  });
  if (order.status !== "CONFIRMED") throw new AppError("purchaseOrders.closed");
  const options = await getDraftOptions(actor);
  const defaultAccounts = new Map(options.items.map(item => [item.id, item.accountId]));
  return {
    number: order.number,
    revision: order.revision,
    supplier: order.snapshot?.supplier ?? order.supplier,
    accounts: options.accounts,
    lines: order.payload.lines.map(line => ({
      description: line.description,
      quantity: line.quantity,
      unit: line.unit,
      unitPrice: line.unitPrice,
      accountId: defaultAccounts.get(line.itemId) ?? "",
    })),
  };
}

export async function previewOrderBill(actor: CompanyContext, id: string, input: unknown) {
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) throw new AppError("purchases.invalid");
  const { revision, documentDate, lines } = parsed.data;
  return withCompany(actor, async tx => {
    await requireRole(tx, "entry.post");
    await requireOrderAccess(tx);
    const order = await readOrder(tx, actor, id);
    if (order.status !== "CONFIRMED") throw new AppError("purchaseOrders.closed");
    if (order.revision !== revision) throw new AppError("purchaseOrders.stale");

    const seen = new Set<number>();
    const selected = lines.map(({ index, quantity, accountId }) => {
      const line = order.payload.lines[index];
      const units = parseQuantity(quantity);
      if (!line || seen.has(index) || units === null || units <= 0n ||
          units > parseQuantity(line.quantity)! || (line.unit === "UNIT" && units % 1000n !== 0n)) {
        throw new AppError("purchases.invalid");
      }
      seen.add(index);
      return { ...line, quantity, accountId };
    });
    const bill = draftSchema.safeParse({
      contactId: order.payload.contactId, documentDate, dueDate: documentDate, lines: selected,
    });
    if (!bill.success) throw new AppError("purchases.invalid");

    const { taxRounding } = await tx.company.findFirstOrThrow({ where: { id: actor.companyId } });
    const { amounts, total } = await calculateDraft(tx, actor, bill.data, taxRounding);
    if ((await readOrder(tx, actor, id)).revision !== revision) throw new AppError("purchaseOrders.stale");
    const taxes = await tx.tax.findMany({
      where: { companyId: actor.companyId, id: { in: total.taxes.map(tax => tax.id) } },
      select: { id: true, code: true },
    });
    const codes = new Map(taxes.map(tax => [tax.id, tax.code]));
    return {
      documentDate,
      lines: selected.map((line, index) => ({
        description: line.description, quantity: line.quantity, unit: line.unit,
        amountCents: amounts[index]!.toString(),
      })),
      taxes: total.taxes.map(tax => ({ code: codes.get(tax.id) ?? "", amountCents: tax.amountCents.toString() })),
      subtotalCents: total.subtotalCents.toString(),
      totalCents: total.totalCents.toString(),
    };
  });
}
