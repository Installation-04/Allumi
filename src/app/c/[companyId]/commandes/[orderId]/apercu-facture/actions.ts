"use server";

import { safeAction } from "@/app/_lib/safe-action";
import type { FormState } from "@/app/_lib/form-state";
import { previewOrderBill } from "@/modules/purchases";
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
    let input: { documentDate?: unknown; lines?: unknown } | null;
    try { input = JSON.parse(payload); } catch { throw new AppError("purchases.invalid"); }
    const { actor } = await orderCompany(Promise.resolve({ companyId }));
    const preview = await previewOrderBill(actor, orderId, {
      revision, documentDate: input?.documentDate, lines: input?.lines,
    });
    result = { preview, fingerprint: payload };
    return undefined;
  });
  return failure ?? result;
}
