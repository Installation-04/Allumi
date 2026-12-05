import 'server-only';
import { requireRole } from '@/modules/companies';
import { AppError } from '@/platform/errors';
import type { CompanyContext, Tx } from '@/platform/tenant';
import { draftSchema } from '../domain/draft';
import { prepareSalesDraft } from './drafts';

/** Reuse invoice validation and effective taxes without saving a document. */
export async function previewInvoiceWithin(tx: Tx, actor: CompanyContext, input: unknown) {
  for (const action of ['sales.manage', 'contact.read', 'ledger.read', 'taxes.read'] as const) await requireRole(tx, action);
  const parsed = draftSchema.safeParse(input);
  if (!parsed.success) throw new AppError('sales.invalid');
  const r = await prepareSalesDraft(tx, actor, parsed.data);
  const codes = await tx.tax.findMany({ where: { companyId: actor.companyId, id: { in: r.total.taxes.map(t => t.id) } }, select: { id: true, code: true } });
  return { rounding: r.rounding, subtotalCents: r.total.subtotalCents, taxCents: r.total.taxCents, totalCents: r.total.totalCents,
    taxes: r.total.taxes.map(t => ({ code: codes.find(c => c.id === t.id)!.code, amountCents: t.amountCents })) };
}
