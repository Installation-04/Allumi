import 'server-only';
import { requireRole } from '@/modules/companies';
import { todayIso } from '@/modules/ledger';
import { AppError, isConflict } from '@/platform/errors';
import { withCompany, type CompanyContext, type Tx } from '@/platform/tenant';
import { projectBudgetInput, projectBudgetValues, projectBudgetFilters, projectBudgetWindow, PROJECT_BUDGET_PAGE_SIZE, type ProjectBudgetInput, type ProjectBudgetValues, type ProjectBudgetReport } from '../domain/budgets';
import { projectBudgetTimeValues, type ProjectBudgetTimeValues } from '../domain/budget-time';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
async function activeProject(tx: Tx, companyId: string, id: string) {
  if (!UUID.test(id)) throw new AppError('project.notFound');
  const [p] = await tx.$queryRaw<{ status: string }[]>`SELECT status FROM project WHERE company_id=${companyId}::uuid AND id=${id}::uuid FOR SHARE`;
  if (!p) throw new AppError('project.notFound');
  if (p.status !== 'ACTIVE') throw new AppError('project.archived');
}
export async function createProjectBudget(actor: CompanyContext, projectId: string, input: ProjectBudgetInput) {
  const parsed = projectBudgetInput.safeParse(input); if (!parsed.success) throw new AppError('projectBudget.invalid');
  const x = parsed.data;
  try { return await withCompany(actor, async tx => {
    await requireRole(tx, 'project.manage'); await activeProject(tx, actor.companyId, projectId);
    return (await tx.projectBudget.create({ data: { companyId: actor.companyId, projectId, name: x.name, startDate: new Date(x.from + 'T00:00:00Z'), endDate: new Date(x.to + 'T00:00:00Z'), revenueTargetCents: x.revenueCents, expenseTargetCents: x.expenseCents }, select: { id: true } })).id;
  }); } catch (e) { if (isConflict(e)) throw new AppError('projectBudget.duplicate'); throw e; }
}
export async function updateProjectBudget(actor: CompanyContext, projectId: string, id: string, revision: number, input: ProjectBudgetValues) {
  const parsed = projectBudgetValues.safeParse(input);
  if (!parsed.success || !UUID.test(id) || !Number.isSafeInteger(revision) || revision < 1 || revision >= 2147483647) throw new AppError('projectBudget.invalid');
  const x = parsed.data;
  try { return await withCompany(actor, async tx => {
    await requireRole(tx, 'project.manage'); await activeProject(tx, actor.companyId, projectId);
    const [old] = await tx.$queryRaw<{ name: string; revision: number; revenue: bigint | null; expense: bigint | null }[]>`SELECT name,revision,revenue_target_cents AS revenue,expense_target_cents AS expense FROM project_budget WHERE company_id=${actor.companyId}::uuid AND project_id=${projectId}::uuid AND id=${id}::uuid FOR UPDATE`;
    if (!old) throw new AppError('projectBudget.notFound');
    if (old.revision !== revision) throw new AppError('projectBudget.stale');
    if (old.name === x.name && old.revenue === x.revenueCents && old.expense === x.expenseCents) throw new AppError('projectBudget.noChange');
    if ((await tx.projectBudget.updateMany({ where: { companyId: actor.companyId, projectId, id, revision }, data: { name: x.name, revenueTargetCents: x.revenueCents, expenseTargetCents: x.expenseCents, revision: revision + 1 } })).count !== 1) throw new AppError('forbidden');
  }); } catch (e) { if (isConflict(e)) throw new AppError('projectBudget.duplicate'); throw e; }
}
export async function listProjectBudgets(actor: CompanyContext, projectId: string, query: Record<string, string | string[] | undefined> = {}) {
  if (!UUID.test(projectId)) throw new AppError('project.notFound');
  let f; try { f = projectBudgetFilters(query); } catch { throw new AppError('projectBudget.filters'); }
  return withCompany(actor, async tx => {
    await requireRole(tx, 'project.read');
    const [r] = await tx.$queryRaw<{ code: string; name: string; status: string; count: string; page: string; pages: string; rows: { id: string; name: string; from: string; to: string }[] }[]>`
    WITH filtered AS(SELECT id,name,to_char(start_date,'YYYY-MM-DD') AS "from",to_char(end_date,'YYYY-MM-DD') AS "to" FROM project_budget WHERE company_id=${actor.companyId}::uuid AND project_id=${projectId}::uuid AND position(lower(${f.q}) IN lower(name))>0),summary AS(SELECT count(*) AS n FROM filtered),paging AS(SELECT *,least(${f.page}::bigint,greatest(1,(n+${PROJECT_BUDGET_PAGE_SIZE - 1})/${PROJECT_BUDGET_PAGE_SIZE})) AS page,greatest(1,(n+${PROJECT_BUDGET_PAGE_SIZE - 1})/${PROJECT_BUDGET_PAGE_SIZE}) AS pages FROM summary)
    SELECT p.code,p.name,p.status,n::text AS count,page::text,pages::text,coalesce((SELECT jsonb_agg(d ORDER BY d."from" DESC,d.name,d.id) FROM(SELECT * FROM filtered ORDER BY "from" DESC,name,id LIMIT ${PROJECT_BUDGET_PAGE_SIZE} OFFSET (page-1)*${PROJECT_BUDGET_PAGE_SIZE})d),'[]'::jsonb) AS rows FROM project p CROSS JOIN paging WHERE p.company_id=${actor.companyId}::uuid AND p.id=${projectId}::uuid`;
    if (!r) throw new AppError('project.notFound');
    if (![r.count, r.page, r.pages].every(x => Number.isSafeInteger(Number(x)))) throw new AppError('projectBudget.limit');
    return { ...r, filters: f, count: Number(r.count), page: Number(r.page), pages: Number(r.pages) };
  });
}
/** Separate target edits preserve monetary values, while sharing the scenario revision. */
export async function updateProjectBudgetTime(actor: CompanyContext, projectId: string, id: string, revision: number, input: ProjectBudgetTimeValues) {
  const parsed = projectBudgetTimeValues.safeParse(input);
  if (!parsed.success || !UUID.test(id) || !Number.isSafeInteger(revision) || revision < 1 || revision >= 2147483647) throw new AppError('projectBudget.invalid');
  const x = parsed.data;
  return withCompany(actor, async tx => {
    await requireRole(tx, 'project.manage'); await activeProject(tx, actor.companyId, projectId);
    const [old] = await tx.$queryRaw<{ revision: number; billable: bigint | null; nonBillable: bigint | null; rate: bigint | null }[]>`SELECT revision,billable_target_minutes AS billable,non_billable_target_minutes AS "nonBillable",hourly_rate_cents AS rate FROM project_budget WHERE company_id=${actor.companyId}::uuid AND project_id=${projectId}::uuid AND id=${id}::uuid FOR UPDATE`;
    if (!old) throw new AppError('projectBudget.notFound');
    if (old.revision !== revision) throw new AppError('projectBudget.stale');
    const rate=x.hourlyRateCents===undefined?old.rate:x.hourlyRateCents;
    if (old.billable === x.billableMinutes && old.nonBillable === x.nonBillableMinutes && old.rate === rate) throw new AppError('projectBudget.noChange');
    if ((await tx.projectBudget.updateMany({ where: { companyId: actor.companyId, projectId, id, revision }, data: { billableTargetMinutes: x.billableMinutes, nonBillableTargetMinutes: x.nonBillableMinutes, hourlyRateCents:rate, revision: revision + 1 } })).count !== 1) throw new AppError('forbidden');
  });
}
export async function getProjectBudget(actor: CompanyContext, projectId: string, id: string): Promise<ProjectBudgetReport> {
  if (!UUID.test(projectId) || !UUID.test(id)) throw new AppError('projectBudget.notFound');
  const today = todayIso();
  return withCompany(actor, async tx => {
    await requireRole(tx, 'project.read');
    const [r] = await tx.$queryRaw<{ id: string; name: string; from: string; to: string; revision: number; revenueTargetCents: string | null; expenseTargetCents: string | null; code: string; projectName: string; projectStatus: string; revenue: string; expense: string; count: string; billableTargetMinutes: string | null; nonBillableTargetMinutes: string | null; billable: string; nonBillable: string; timeCount: string; hourlyRateCents: string|null }[]>`
    WITH selected AS(SELECT * FROM project_budget WHERE company_id=${actor.companyId}::uuid AND project_id=${projectId}::uuid AND id=${id}::uuid),actuals AS(
      SELECT e.id,coalesce(sum(l.credit_cents-l.debit_cents) FILTER(WHERE a.type='REVENUE'),0) AS revenue,coalesce(sum(l.debit_cents-l.credit_cents) FILTER(WHERE a.type='EXPENSE'),0) AS expense
      FROM selected b JOIN project_entry_assignment x ON x.company_id=b.company_id AND x.project_id=b.project_id JOIN journal_entry e ON e.company_id=x.company_id AND coalesce(e.reverses_entry_id,e.id)=x.entry_id JOIN journal_line l ON l.company_id=e.company_id AND l.entry_id=e.id JOIN account a ON a.company_id=l.company_id AND a.id=l.account_id
      WHERE e.entry_date BETWEEN b.start_date AND b.end_date AND e.entry_date<=${today}::date AND a.type IN('REVENUE','EXPENSE') GROUP BY e.id),summary AS(SELECT count(*) AS n,coalesce(sum(revenue),0) AS revenue,coalesce(sum(expense),0) AS expense FROM actuals),time_summary AS(
      SELECT count(*) AS time_count,coalesce(sum(t.minutes) FILTER(WHERE t.usage='BILLABLE'),0) AS billable,coalesce(sum(t.minutes) FILTER(WHERE t.usage='NON_BILLABLE'),0) AS non_billable
      FROM selected b JOIN time_entry t ON t.company_id=b.company_id AND t.project_id=b.project_id WHERE t.work_date BETWEEN b.start_date AND b.end_date AND t.work_date<=${today}::date)
    SELECT b.id,b.name,to_char(b.start_date,'YYYY-MM-DD') AS "from",to_char(b.end_date,'YYYY-MM-DD') AS "to",b.revision,b.revenue_target_cents::text AS "revenueTargetCents",b.expense_target_cents::text AS "expenseTargetCents",p.code,p.name AS "projectName",p.status AS "projectStatus",s.revenue::text,s.expense::text,n::text AS count,b.billable_target_minutes::text AS "billableTargetMinutes",b.non_billable_target_minutes::text AS "nonBillableTargetMinutes",ts.billable::text,ts.non_billable::text AS "nonBillable",ts.time_count::text AS "timeCount",b.hourly_rate_cents::text AS "hourlyRateCents" FROM selected b JOIN project p ON p.company_id=b.company_id AND p.id=b.project_id CROSS JOIN summary s CROSS JOIN time_summary ts`;
    if (!r) throw new AppError('projectBudget.notFound');
    if (![r.count,r.timeCount].every(n=>Number.isSafeInteger(Number(n)))) throw new AppError('projectBudget.limit');
    return { id: r.id, projectId, name: r.name, from: r.from, to: r.to, revision: r.revision, revenueTargetCents: r.revenueTargetCents === null ? null : BigInt(r.revenueTargetCents), expenseTargetCents: r.expenseTargetCents === null ? null : BigInt(r.expenseTargetCents), code: r.code, projectName: r.projectName, projectStatus: r.projectStatus, asOf: today, actualTo: projectBudgetWindow(r.from, r.to, today)?.to ?? null, revenueCents: BigInt(r.revenue), expenseCents: BigInt(r.expense), count: Number(r.count), billableTargetMinutes:r.billableTargetMinutes===null?null:BigInt(r.billableTargetMinutes),nonBillableTargetMinutes:r.nonBillableTargetMinutes===null?null:BigInt(r.nonBillableTargetMinutes),billableMinutes:BigInt(r.billable),nonBillableMinutes:BigInt(r.nonBillable),timeCount:Number(r.timeCount),hourlyRateCents:r.hourlyRateCents===null?null:BigInt(r.hourlyRateCents) };
  });
}
