import 'server-only';
import { requireRole } from '@/modules/companies';
import { todayIso } from '@/modules/ledger';
import { previewInvoiceWithin } from '@/modules/sales';
import { AppError } from '@/platform/errors';
import { withCompany, type CompanyContext, type Tx } from '@/platform/tenant';
import { PROJECT_INVOICE_SELECTION_LIMIT, projectInvoiceWindow, projectInvoicePreviewInput, projectInvoiceAmount, projectInvoiceDecimal, type ProjectInvoicePreview } from '../domain/time-invoice';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
async function access(tx: Tx) {
  for (const action of ['project.read', 'time.read', 'sales.manage', 'contact.read', 'taxes.read', 'ledger.read'] as const) await requireRole(tx, action);
}
async function project(tx: Tx, actor: CompanyContext, id: string) {
  if (!UUID.test(id)) throw new AppError('project.notFound');
  const p = await tx.project.findFirst({ where: { companyId: actor.companyId, id }, select: { id: true, code: true, name: true, revision: true, status: true, customerId: true } });
  if (!p) throw new AppError('project.notFound');
  if (p.status !== 'ACTIVE') throw new AppError('project.archived');
  const customer = p.customerId && await tx.contact.findFirst({ where: { companyId: actor.companyId, id: p.customerId, isCustomer: true, isActive: true, anonymizedAt: null }, select: { id: true, displayName: true } });
  if (!customer) throw new AppError('projectInvoice.customer');
  return { ...p, customerId: customer.id, customerName: customer.displayName };
}
export async function getProjectInvoiceChoices(actor: CompanyContext, id: string, window: { from: string; to: string }) {
  if (!projectInvoiceWindow.safeParse(window).success || window.to > todayIso()) throw new AppError('projectInvoice.invalid');
  return withCompany(actor, async tx => {
    await access(tx); const p = await project(tx, actor, id);
    const rows = await tx.timeEntry.findMany({ where: { companyId: actor.companyId, projectId: id, usage: 'BILLABLE', workDate: { gte: new Date(window.from + 'T00:00:00Z'), lte: new Date(window.to + 'T00:00:00Z') } }, select: { id: true, revision: true, workDate: true, minutes: true }, orderBy: [{ workDate: 'asc' }, { id: 'asc' }], take: PROJECT_INVOICE_SELECTION_LIMIT + 1 });
    return { project: p, hasMore: rows.length > PROJECT_INVOICE_SELECTION_LIMIT, rows: rows.slice(0, PROJECT_INVOICE_SELECTION_LIMIT).map(r => ({ id: r.id, revision: r.revision, date: r.workDate.toISOString().slice(0, 10), minutes: r.minutes })) };
  });
}
export async function previewProjectTimeInvoice(actor: CompanyContext, id: string, input: unknown): Promise<ProjectInvoicePreview> {
  const parsed = projectInvoicePreviewInput.safeParse(input);
  if (!parsed.success || parsed.data.to > todayIso()) throw new AppError('projectInvoice.invalid');
  const x = parsed.data;
  return withCompany(actor, async tx => {
    await access(tx); const p = await project(tx, actor, id);
    if (p.revision !== x.projectRevision) throw new AppError('projectInvoice.stale');
    const where = { companyId: actor.companyId, projectId: id, id: { in: x.entries.map(e => e.id) }, usage: 'BILLABLE', workDate: { gte: new Date(x.from + 'T00:00:00Z'), lte: new Date(x.to + 'T00:00:00Z') } };
    const select = { id: true, revision: true, minutes: true } as const;
    const rows = await tx.timeEntry.findMany({ where, select });
    const current = (r: typeof rows) => r.length === x.entries.length && r.every(e => x.entries.some(s => s.id === e.id && s.revision === e.revision));
    if (!current(rows)) throw new AppError('projectInvoice.stale');
    const minutes = rows.reduce((sum, r) => sum + BigInt(r.minutes), 0n), amount = projectInvoiceAmount(minutes, x.hourlyRateCents);
    if (amount === null) throw new AppError('projectInvoice.amount');
    const totals = await previewInvoiceWithin(tx, actor, { contactId: p.customerId, issueDate: x.issueDate, dueDate: x.dueDate, lines: [{ description: x.description, quantity: '1', unitPrice: projectInvoiceDecimal(amount), accountId: x.accountId, taxCodeId: x.taxCodeId }] });
    // Monotonic revisions catch changes during calculation without taking write locks on time.
    const again = await project(tx, actor, id);
    if (again.revision !== p.revision || !current(await tx.timeEntry.findMany({ where, select }))) throw new AppError('projectInvoice.stale');
    return { code: p.code, customer: p.customerName, description: x.description, count: rows.length, minutes: minutes.toString(), from: x.from, to: x.to, issueDate: x.issueDate, dueDate: x.dueDate, hourlyRateCents: x.hourlyRateCents.toString(), rounding: totals.rounding,
      subtotalCents: totals.subtotalCents.toString(), taxCents: totals.taxCents.toString(), totalCents: totals.totalCents.toString(), taxes: totals.taxes.map(t => ({ ...t, amountCents: t.amountCents.toString() })) };
  });
}
