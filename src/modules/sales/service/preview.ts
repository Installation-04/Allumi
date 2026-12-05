import 'server-only';
import { decimalUnits } from '@/modules/taxes';
import { requireRole } from '@/modules/companies';
import { AppError } from '@/platform/errors';
import type { CompanyContext, Tx } from '@/platform/tenant';
import { draftSchema } from '../domain/draft';
import { prepareSalesDraft, saveDraftWithin } from './drafts';

/** Reuse invoice validation and effective taxes without saving a document. */
export async function previewInvoiceWithin(tx: Tx, actor: CompanyContext, input: unknown) {
  for (const action of ['sales.manage', 'contact.read', 'ledger.read', 'taxes.read'] as const) await requireRole(tx, action);
  const parsed = draftSchema.safeParse(input);
  if (!parsed.success) throw new AppError('sales.invalid');
  const r = await prepareSalesDraft(tx, actor, parsed.data);
  const codes = await tx.tax.findMany({ where: { companyId: actor.companyId, id: { in: r.total.taxes.map(t => t.id) } }, select: { id: true, code: true } });
  const fingerprint=JSON.stringify({rounding:r.rounding,subtotal:r.total.subtotalCents.toString(),total:r.total.totalCents.toString(),taxes:r.total.taxes.map(t=>({id:t.id,rate:decimalUnits(t.rate).toString(),base:t.baseCents.toString(),amount:t.amountCents.toString()})).sort((a,b)=>a.id.localeCompare(b.id))});
  return { fingerprint, rounding: r.rounding, subtotalCents: r.total.subtotalCents, taxCents: r.total.taxCents, totalCents: r.total.totalCents,
    taxes: r.total.taxes.map(t => ({ code: codes.find(c => c.id === t.id)!.code, amountCents: t.amountCents })) };
}

/** Creates only the reviewed line and rejects a tax/rounding change during saving. */
export async function saveReviewedInvoiceWithin(tx:Tx,actor:CompanyContext,input:unknown,fingerprint:string) {
 const before=await previewInvoiceWithin(tx,actor,input);
 if(before.fingerprint!==fingerprint)throw new AppError('projectInvoice.stale');
 const id=await saveDraftWithin(tx,actor,input,undefined,before.rounding);
 const invoice=await tx.salesDocument.findFirstOrThrow({where:{companyId:actor.companyId,id},include:{taxes:true}});
 const actual=JSON.stringify({rounding:invoice.taxRounding,subtotal:invoice.subtotalCents.toString(),total:invoice.totalCents.toString(),taxes:invoice.taxes.map(t=>({id:t.taxId,rate:decimalUnits(t.rate.toString()).toString(),base:t.baseCents.toString(),amount:t.amountCents.toString()})).sort((a,b)=>a.id.localeCompare(b.id))});
 if(actual!==fingerprint)throw new AppError('projectInvoice.stale');
 return id;
}
