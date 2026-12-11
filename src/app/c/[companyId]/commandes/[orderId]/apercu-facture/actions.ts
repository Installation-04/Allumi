"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { safeAction } from "@/app/_lib/safe-action";
import type { FormState } from "@/app/_lib/form-state";
import { confirmOrderBill, previewOrderBill } from "@/modules/purchases";
import { AppError } from "@/platform/errors";
import { orderCompany } from "../../_access";

export type PreviewState = (NonNullable<FormState> & {
  preview?: Awaited<ReturnType<typeof previewOrderBill>>;
  fingerprint?: string;
}) | undefined;

export async function previewBillAction(
  companyId: string, orderId: string, revision: number, _previous: PreviewState, form: FormData,
): Promise<PreviewState> {
  let result: PreviewState;
  const failure = await safeAction(async () => {
    const payload = form.get("payload");
    if (typeof payload !== "string" || payload.length > 12000 || form.getAll("payload").length !== 1) {
      throw new AppError("purchases.invalid");
    }
    let input: { documentDate?: unknown; dueDate?: unknown; supplierReference?: unknown; lines?: unknown } | null;
    try { input = JSON.parse(payload); } catch { throw new AppError("purchases.invalid"); }
    const { actor } = await orderCompany(Promise.resolve({ companyId }));
    const preview = await previewOrderBill(actor, orderId, {
      revision, documentDate: input?.documentDate, dueDate: input?.dueDate,
      supplierReference: input?.supplierReference, lines: input?.lines,
    });
    result = { preview, fingerprint: payload };
    return undefined;
  });
  return failure ?? result;
}

export async function confirmBillAction(companyId: string, orderId: string, _state: FormState, form: FormData): Promise<FormState> {
  return safeAction(async () => {
    const token = form.get("token");
    if (typeof token !== "string" || form.getAll("token").length !== 1) throw new AppError("purchaseOrders.review");
    const { actor } = await orderCompany(Promise.resolve({ companyId }), true);
    const documentId = await confirmOrderBill(actor, orderId, token, form.get("confirmed") === "yes");
    revalidatePath(`/c/${companyId}`, "layout");
    redirect(`/c/${companyId}/achats/${documentId}`);
  });
}
