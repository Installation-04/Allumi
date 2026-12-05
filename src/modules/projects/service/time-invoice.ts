import 'server-only';
import { requireRole } from '@/modules/companies';
import { todayIso } from '@/modules/ledger';
import { previewInvoiceWithin, saveReviewedInvoiceWithin } from '@/modules/sales';
import { AppError, isConflict, toAppError } from '@/platform/errors';
import { withCompany, type CompanyContext, type Tx } from '@/platform/tenant';
import { PROJECT_INVOICE_SELECTION_LIMIT, projectInvoiceWindow, projectInvoicePreviewInput, projectInvoiceAmount, projectInvoiceDecimal, type ProjectInvoicePreview, type ProjectInvoicePreviewInput } from '../domain/time-invoice';
import { reviewHash, signTimeReview, readTimeReview } from './time-review';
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
    const rows = await tx.timeEntry.findMany({ where: { companyId: actor.companyId, projectId: id, invoiceSources:{none:{}}, usage: 'BILLABLE', workDate: { gte: new Date(window.from + 'T00:00:00Z'), lte: new Date(window.to + 'T00:00:00Z') } }, select: { id: true, revision: true, workDate: true, minutes: true }, orderBy: [{ workDate: 'asc' }, { id: 'asc' }], take: PROJECT_INVOICE_SELECTION_LIMIT + 1 });
    return { project: p, hasMore: rows.length > PROJECT_INVOICE_SELECTION_LIMIT, rows: rows.slice(0, PROJECT_INVOICE_SELECTION_LIMIT).map(r => ({ id: r.id, revision: r.revision, date: r.workDate.toISOString().slice(0, 10), minutes: r.minutes })) };
  });
}
export async function previewProjectTimeInvoice(actor: CompanyContext, id: string, input: unknown): Promise<ProjectInvoicePreview> {
  const parsed = projectInvoicePreviewInput.safeParse(input);
  if (!parsed.success || parsed.data.to > todayIso()) throw new AppError('projectInvoice.invalid');
  const x = parsed.data;
  const result=await withCompany(actor, tx=>calculate(tx,actor,id,x));
  return {...result.preview,reviewToken:signTimeReview(actor,id,x,reviewHash(result))};
}
async function calculate(tx:Tx,actor:CompanyContext,id:string,x:ProjectInvoicePreviewInput){
    await access(tx); const p = await project(tx, actor, id);
    if (p.revision !== x.projectRevision) throw new AppError('projectInvoice.stale');
    const where = { companyId: actor.companyId, projectId: id, id: { in: x.entries.map(e => e.id) }, usage: 'BILLABLE', invoiceSources:{none:{}}, workDate: { gte: new Date(x.from + 'T00:00:00Z'), lte: new Date(x.to + 'T00:00:00Z') } };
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
    const preview:ProjectInvoicePreview={ code: p.code, customer: p.customerName, description: x.description, count: rows.length, minutes: minutes.toString(), from: x.from, to: x.to, issueDate: x.issueDate, dueDate: x.dueDate, hourlyRateCents: x.hourlyRateCents.toString(), rounding: totals.rounding,
      subtotalCents: totals.subtotalCents.toString(), taxCents: totals.taxCents.toString(), totalCents: totals.totalCents.toString(), taxes: totals.taxes.map(t => ({ ...t, amountCents: t.amountCents.toString() })) };
    return {preview,fingerprint:totals.fingerprint};
}

export async function createProjectTimeInvoice(actor:CompanyContext,id:string,token:string,confirmed:boolean){
 if(confirmed!==true)throw new AppError('projectInvoice.confirm');
 const reviewed=readTimeReview(actor,id,token),x=reviewed.input;
 try{return await withCompany(actor,async tx=>{
  await access(tx);await requireRole(tx,'time.manage');await requireRole(tx,'project.manage');
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${actor.companyId+':'+reviewed.key},0))::text`;
  const previous=await tx.projectTimeInvoice.findUnique({where:{companyId_creationKey:{companyId:actor.companyId,creationKey:reviewed.key}},include:{invoice:{select:{status:true}}}});
  if(previous){if(previous.reviewHash!==reviewed.hash)throw new AppError('projectInvoice.review');if(!previous.invoiceId||previous.status!=='ACTIVE')throw new AppError('projectInvoice.deleted');return {invoiceId:previous.invoiceId,status:previous.invoice!.status};}
  // Every creator locks time in the same order, before the project, like time writers.
  for(const entry of [...x.entries].sort((a,b)=>a.id.localeCompare(b.id)))await tx.$queryRaw`SELECT id FROM time_entry WHERE company_id=${actor.companyId}::uuid AND id=${entry.id}::uuid FOR UPDATE`;
  await tx.$queryRaw`SELECT id FROM project WHERE company_id=${actor.companyId}::uuid AND id=${id}::uuid FOR SHARE`;
  const p=await project(tx,actor,id);
  const [customer]=await tx.$queryRaw<{ok:boolean}[]>`SELECT project_lock_customer(${actor.companyId}::uuid,${p.customerId}::uuid) AS ok`;
  if(!customer?.ok)throw new AppError('projectInvoice.customer');
  const result=await calculate(tx,actor,id,x);if(reviewHash(result)!==reviewed.hash)throw new AppError('projectInvoice.stale');
  const invoiceId=await saveReviewedInvoiceWithin(tx,actor,{contactId:p.customerId,issueDate:x.issueDate,dueDate:x.dueDate,reference:p.code,lines:[{description:x.description,quantity:'1',unitPrice:projectInvoiceDecimal(BigInt(result.preview.subtotalCents)),accountId:x.accountId,taxCodeId:x.taxCodeId}]},result.fingerprint);
  const batch=await tx.projectTimeInvoice.create({data:{companyId:actor.companyId,projectId:id,invoiceId,originalInvoiceId:invoiceId,creationKey:reviewed.key,reviewHash:reviewed.hash,projectRevision:x.projectRevision,hourlyRateCents:x.hourlyRateCents,minutes:BigInt(result.preview.minutes),subtotalCents:BigInt(result.preview.subtotalCents),entryCount:x.entries.length,createdById:actor.userId}});
  const rows=await tx.timeEntry.findMany({where:{companyId:actor.companyId,id:{in:x.entries.map(e=>e.id)}},select:{id:true,revision:true,minutes:true,workDate:true}});
  await tx.projectTimeInvoiceSource.createMany({data:rows.map(t=>({companyId:actor.companyId,batchId:batch.id,timeEntryId:t.id,sourceEntryId:t.id,revision:t.revision,minutes:t.minutes,workDate:t.workDate}))});
  await tx.$executeRaw`SET CONSTRAINTS ALL IMMEDIATE`;
  return {invoiceId,status:'DRAFT' as const};
 });}catch(e){if(isConflict(e))throw new AppError('projectInvoice.reserved');throw toAppError(e);}
}
