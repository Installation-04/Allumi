import "server-only";
import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { requireRole } from "@/modules/companies";
import { parseQuantity, quantity } from "@/modules/stock/client";
import { env } from "@/platform/env";
import { AppError, isConflict, toAppError } from "@/platform/errors";
import { withCompany, type CompanyContext, type Tx } from "@/platform/tenant";
import { draftSchema } from "../domain/draft";
import { canonicalJson, type PurchaseOrder } from "../domain/orders";
import { calculateDraft, getDraftOptions, persistDraft } from "./drafts";
import { readOrder, requireOrderAccess } from "./orders";

const inputSchema = z.object({
  revision: z.number().int().positive(),
  documentDate: z.string(),
  dueDate: z.string().optional(),
  supplierReference: z.string().trim().max(100).default(""),
  lines: z.array(z.object({
    index: z.number().int().min(0).max(49),
    quantity: z.string().trim().max(20),
    accountId: z.uuid(),
  })).min(1).max(50),
});
const reviewSchema = z.object({
  key: z.uuid(), orderId: z.uuid(), companyId: z.uuid(), userId: z.uuid(),
  expires: z.number().int(), digest: z.string(), input: inputSchema,
});
const reviewLifetime = 30 * 60 * 1000;
const signature = (body: string) => createHmac("sha256", env().AUTH_SECRET)
  .update("allumi:order-bill:v1:" + body).digest();

function readReview(actor: CompanyContext, orderId: string, token: string) {
  if (typeof token !== "string" || token.length > 18000) throw new AppError("purchaseOrders.review");
  const [body, signed, extra] = token.split(".");
  if (!body || !signed || extra !== undefined) throw new AppError("purchaseOrders.review");
  const received = Buffer.from(signed, "base64url");
  const expected = signature(body);
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) {
    throw new AppError("purchaseOrders.review");
  }
  const result = reviewSchema.safeParse(JSON.parse(Buffer.from(body, "base64url").toString()));
  if (!result.success || result.data.companyId !== actor.companyId || result.data.userId !== actor.userId ||
      result.data.orderId !== orderId || result.data.expires < Date.now()) {
    throw new AppError("purchaseOrders.review");
  }
  return result.data;
}

async function reservedQuantities(tx: Tx, actor: CompanyContext, orderId: string) {
  const rows = await tx.$queryRaw<{ index: number; used: bigint; history: string }[]>`
    SELECT (entry->>'index')::int AS index,
      coalesce(sum((entry->>'milli')::bigint) FILTER (WHERE b.released_at IS NULL),0)::bigint AS used,
      count(*)::text || ':' || count(b.released_at)::text AS history
    FROM order_bill_draft b CROSS JOIN LATERAL jsonb_array_elements(b.sources) entry
    WHERE b.company_id=${actor.companyId}::uuid AND b.order_id=${orderId}::uuid
    GROUP BY 1`;
  return new Map(rows.map(row => [row.index, row]));
}

export async function getOrderBillPreviewOptions(actor: CompanyContext, id: string) {
  const { order, reserved } = await withCompany(actor, async tx => {
    await requireRole(tx, "entry.post");
    await requireOrderAccess(tx);
    const order = await readOrder(tx, actor, id);
    if (order.status !== "CONFIRMED") throw new AppError("purchaseOrders.closed");
    return { order, reserved: await reservedQuantities(tx, actor, id) };
  });
  const options = await getDraftOptions(actor);
  const defaultAccounts = new Map(options.items.map(item => [item.id, item.accountId]));
  return {
    number: order.number,
    revision: order.revision,
    supplier: order.snapshot?.supplier ?? order.supplier,
    accounts: options.accounts,
    lines: order.payload.lines.map((line, index) => ({
      description: line.description,
      quantity: line.quantity,
      remaining: quantity(parseQuantity(line.quantity)! - (reserved.get(index)?.used ?? 0n)),
      unit: line.unit,
      unitPrice: line.unitPrice,
      accountId: defaultAccounts.get(line.itemId) ?? "",
    })),
  };
}

async function calculateOrderBill(tx: Tx, actor: CompanyContext, order: PurchaseOrder, input: z.output<typeof inputSchema>) {
  const { revision, documentDate, dueDate, supplierReference, lines } = input;
  if (order.status !== "CONFIRMED") throw new AppError("purchaseOrders.closed");
  if (order.revision !== revision) throw new AppError("purchaseOrders.stale");
  const reserved = await reservedQuantities(tx, actor, order.id);
  const seen = new Set<number>();
  const selected = lines.map(({ index, quantity, accountId }) => {
    const line = order.payload.lines[index];
    const units = parseQuantity(quantity);
    if (!line || seen.has(index) || units === null || units <= 0n ||
        units > parseQuantity(line.quantity)! || (line.unit === "UNIT" && units % 1000n !== 0n)) {
      throw new AppError("purchases.invalid");
    }
    const reservation = reserved.get(index);
    const used = reservation?.used ?? 0n;
    if (units + used > parseQuantity(line.quantity)!) throw new AppError("purchases.orderBillQuantity");
    seen.add(index);
    return { ...line, quantity, accountId, source: { index, unit: line.unit, milli: units.toString() }, history: reservation?.history ?? "0:0" };
  });
  const bill = draftSchema.safeParse({
    contactId: order.payload.contactId, documentDate, dueDate: dueDate ?? documentDate, supplierReference, lines: selected,
  });
  if (!bill.success) throw new AppError("purchases.invalid");

  const { taxRounding } = await tx.company.findFirstOrThrow({ where: { id: actor.companyId } });
  const calculated = await calculateDraft(tx, actor, bill.data, taxRounding);
  const { amounts, total } = calculated;
  const taxes = [...total.taxes].sort((a, b) => a.id.localeCompare(b.id));
  const taxRows = await tx.tax.findMany({
    where: { companyId: actor.companyId, id: { in: taxes.map(tax => tax.id) } },
    select: { id: true, code: true },
  });
  const codes = new Map(taxRows.map(tax => [tax.id, tax.code]));
  const preview = {
    documentDate,
    dueDate: bill.data.dueDate,
    supplierReference: bill.data.supplierReference,
    lines: selected.map((line, index) => ({
      description: line.description, quantity: line.quantity, unit: line.unit,
      amountCents: amounts[index]!.toString(),
    })),
    taxes: taxes.map(tax => ({ code: codes.get(tax.id) ?? "", amountCents: tax.amountCents.toString() })),
    subtotalCents: total.subtotalCents.toString(),
    totalCents: total.totalCents.toString(),
  };
  const sources = selected.map(line => line.source);
  const digest = createHash("sha256").update(canonicalJson({
    sources, preview, rounding: taxRounding, data: bill.data, history: selected.map(line => line.history),
    taxes: taxes.map(tax => ({
      id: tax.id, rate: tax.rate, base: tax.baseCents.toString(), cents: tax.amountCents.toString(),
    })),
  })).digest("hex");
  return { preview, sources, digest, bill: bill.data, taxRounding, calculated };
}

export async function previewOrderBill(actor: CompanyContext, id: string, input: unknown) {
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) throw new AppError("purchases.invalid");
  const data = parsed.data;
  return withCompany(actor, async tx => {
    await requireRole(tx, "entry.post");
    await requireOrderAccess(tx);
    const order = await readOrder(tx, actor, id);
    const { preview, digest } = await calculateOrderBill(tx, actor, order, data);
    if ((await readOrder(tx, actor, id)).revision !== data.revision) throw new AppError("purchaseOrders.stale");
    const body = Buffer.from(JSON.stringify({
      key: randomUUID(), orderId: id, companyId: actor.companyId, userId: actor.userId,
      expires: Date.now() + reviewLifetime, digest, input: data,
    })).toString("base64url");
    return { ...preview, token: body + "." + signature(body).toString("base64url") };
  });
}

export async function confirmOrderBill(actor: CompanyContext, id: string, token: string, confirmed: boolean) {
  if (!confirmed) throw new AppError("purchaseOrders.confirm");
  const review = readReview(actor, id, token);
  try {
    return await withCompany(actor, async tx => {
      await requireRole(tx, "entry.post");
      await requireOrderAccess(tx, true);
      const order = await readOrder(tx, actor, id, true);
      const existing = await tx.orderBillDraft.findFirst({
        where: { companyId: actor.companyId, orderId: id, id: review.key, createdById: actor.userId },
        select: { documentId: true },
      });
      if (existing) {
        if (!existing.documentId) throw new AppError("purchaseOrders.stale");
        return existing.documentId;
      }
      const { sources, digest, bill, taxRounding, calculated } = await calculateOrderBill(tx, actor, order, review.input);
      if (digest !== review.digest) throw new AppError("purchaseOrders.changed");
      const documentId = await persistDraft(tx, actor, bill, taxRounding, calculated);
      await tx.orderBillDraft.create({ data: {
        id: review.key, companyId: actor.companyId, orderId: id, documentId, originalDocumentId: documentId,
        orderRevision: order.revision, sources, createdById: actor.userId,
      } });
      return documentId;
    });
  } catch (error) {
    if (isConflict(error)) throw new AppError("purchases.duplicate");
    throw toAppError(error);
  }
}
