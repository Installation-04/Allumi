import { z } from 'zod';
import { isValidIsoDate, MAX_LINE_CENTS, type Locale } from '@/modules/ledger/client';
import { toCsv, csvFormatFor, type CsvCell } from '@/modules/reports/client';

export const PROJECT_BUDGET_PAGE_SIZE = 50;
export const projectBudgetValues = z.object({
  name: z.string().trim().refine(s => [...s].length >= 1 && [...s].length <= 120 && !/[\p{Cc}\p{Zl}\p{Zp}]/u.test(s)),
  revenueCents: z.bigint().min(0n).max(MAX_LINE_CENTS).nullable(),
  expenseCents: z.bigint().min(0n).max(MAX_LINE_CENTS).nullable(),
});
export function validProjectBudgetPeriod(from: string, to: string) {
  return isValidIsoDate(from) && isValidIsoDate(to) && from <= to && (Date.parse(to + 'T00:00:00Z') - Date.parse(from + 'T00:00:00Z')) / 86400000 <= 365;
}
export const projectBudgetInput = projectBudgetValues.extend({ from: z.string(), to: z.string() }).refine(x => validProjectBudgetPeriod(x.from, x.to));
export type ProjectBudgetValues = z.infer<typeof projectBudgetValues>;
export type ProjectBudgetInput = z.infer<typeof projectBudgetInput>;
export function projectBudgetWindow(from: string, to: string, today: string) {
  if (!validProjectBudgetPeriod(from, to) || !isValidIsoDate(today)) throw new RangeError('project budget period');
  return from > today ? null : { from, to: to < today ? to : today };
}
export function projectBudgetFilters(q: Record<string, string | string[] | undefined>) {
  const term = q.q ?? '', page = q.page ?? '1';
  if (typeof term !== 'string' || [...term.trim()].length > 120 || /[\p{Cc}\p{Zl}\p{Zp}]/u.test(term) || typeof page !== 'string' || !/^[1-9]\d*$/.test(page) || !Number.isSafeInteger(Number(page))) throw new RangeError('project budget filters');
  return { q: term.trim(), page: Number(page) };
}
export function projectBudgetQuery(q: { q: string }, page: number) { return new URLSearchParams({ q: q.q, page: String(page) }).toString(); }
export type ProjectBudgetReport = {
  id: string; projectId: string; name: string; from: string; to: string; revision: number;
  revenueTargetCents: bigint | null; expenseTargetCents: bigint | null;
  code: string; projectName: string; projectStatus: string; asOf: string; actualTo: string | null;
  revenueCents: bigint; expenseCents: bigint; count: number;
  billableTargetMinutes: bigint | null; nonBillableTargetMinutes: bigint | null;
  billableMinutes: bigint; nonBillableMinutes: bigint; timeCount: number;
  hourlyRateCents: bigint | null;
};
export function projectBudgetComparison(r: Pick<ProjectBudgetReport, 'revenueTargetCents' | 'expenseTargetCents' | 'revenueCents' | 'expenseCents'>) {
  const netTarget = r.revenueTargetCents === null || r.expenseTargetCents === null ? null : r.revenueTargetCents - r.expenseTargetCents;
  return ([['revenue', r.revenueTargetCents, r.revenueCents], ['expenses', r.expenseTargetCents, r.expenseCents], ['contribution', netTarget, r.revenueCents - r.expenseCents]] as const).map(([key, target, actual]) => ({ key, target, actual, difference: target === null ? null : actual - target }));
}
export function projectBudgetTargetValue(value: bigint | null, locale: Locale) { return value === null ? '' : `${value / 100n}${locale === 'en' ? '.' : ','}${(value % 100n).toString().padStart(2, '0')}`; }
type Label = 'title' | 'scope' | 'project' | 'scenario' | 'from' | 'to' | 'asOf' | 'actualTo' | 'future' | 'measure' | 'target' | 'actual' | 'difference' | 'revenue' | 'expenses' | 'contribution' | 'undefined' | 'count';
export function projectBudgetCsv(r: ProjectBudgetReport, locale: Locale, t: (k: Label) => string) {
  const rows: CsvCell[][] = [[t('title')], [t('scope')], [t('project'), r.code, r.projectName], [t('scenario'), r.name], [t('from'), r.from], [t('to'), r.to], [t('asOf'), r.asOf], [t('actualTo'), r.actualTo ?? t('future')], [t('measure'), t('target'), t('actual'), t('difference')], ...projectBudgetComparison(r).map(x => [t(x.key), x.target ?? t('undefined'), x.actual, x.difference ?? t('undefined')]), [t('count'), String(r.count)]];
  return toCsv(rows, csvFormatFor(locale));
}
