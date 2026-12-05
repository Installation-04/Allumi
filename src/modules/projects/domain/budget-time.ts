import { z } from 'zod';
import { toCsv, csvFormatFor, type CsvCell } from '@/modules/reports/client';
import { MAX_LINE_CENTS,type Locale } from '@/modules/ledger/client';
import type { ProjectBudgetReport } from './budgets';

/** One million hours per target, independent of the number of contributors. */
export const MAX_PROJECT_BUDGET_MINUTES = 60000000n;
export const projectBudgetTimeValues = z.object({
  billableMinutes: z.bigint().min(0n).max(MAX_PROJECT_BUDGET_MINUTES).nullable(),
  nonBillableMinutes: z.bigint().min(0n).max(MAX_PROJECT_BUDGET_MINUTES).nullable(),
  // Omission preserves the rate for callers that only edit duration targets.
  hourlyRateCents: z.bigint().min(0n).max(MAX_LINE_CENTS).nullable().optional(),
});
export type ProjectBudgetTimeValues = z.infer<typeof projectBudgetTimeValues>;
/** Integer minutes or h:mm; an empty target is not an explicit zero. */
export function parseProjectBudgetDuration(value: string): bigint | null {
  const s = value.trim();
  let minutes: bigint;
  if (/^\d{1,8}$/.test(s)) minutes = BigInt(s);
  else if (/^\d{1,7}:[0-5]\d$/.test(s)) {
    const [hours, part] = s.split(':');
    minutes = BigInt(hours!) * 60n + BigInt(part!);
  } else return null;
  return minutes <= MAX_PROJECT_BUDGET_MINUTES ? minutes : null;
}
export function projectBudgetDuration(minutes: bigint, locale: Locale, grouped = true): string {
  const absolute = minutes < 0n ? -minutes : minutes;
  const hours = (absolute / 60n).toString();
  return `${minutes < 0n ? '-' : ''}${grouped ? hours.replace(/\B(?=(\d{3})+(?!\d))/g, locale === 'en' ? ',' : '\u00a0') : hours}:${(absolute % 60n).toString().padStart(2, '0')}`;
}
export function projectBudgetTimeComparison(r: Pick<ProjectBudgetReport, 'billableTargetMinutes' | 'nonBillableTargetMinutes' | 'billableMinutes' | 'nonBillableMinutes'>) {
  const totalTarget = r.billableTargetMinutes === null || r.nonBillableTargetMinutes === null ? null : r.billableTargetMinutes + r.nonBillableTargetMinutes;
  return ([['billable', r.billableTargetMinutes, r.billableMinutes], ['nonBillable', r.nonBillableTargetMinutes, r.nonBillableMinutes], ['total', totalTarget, r.billableMinutes + r.nonBillableMinutes]] as const)
    .map(([key, target, actual]) => ({ key, target, actual, difference: target === null ? null : actual - target }));
}
type Label = 'title' | 'scope' | 'project' | 'scenario' | 'from' | 'to' | 'asOf' | 'actualTo' | 'future' | 'measure' | 'target' | 'actual' | 'difference' | 'billable' | 'nonBillable' | 'total' | 'undefined' | 'count' | 'unit';
/** Duration cells are text in h:mm, not the monetary bigint cells used by report CSVs. */
export function projectBudgetTimeCsv(r: ProjectBudgetReport, locale: Locale, t: (key: Label) => string) {
  const format = (value: bigint | null) => value === null ? t('undefined') : projectBudgetDuration(value, locale, false);
  const rows: CsvCell[][] = [[t('title')], [t('scope')], [t('unit')], [t('project'), r.code, r.projectName], [t('scenario'), r.name], [t('from'), r.from], [t('to'), r.to], [t('asOf'), r.asOf], [t('actualTo'), r.actualTo ?? t('future')], [t('measure'), t('target'), t('actual'), t('difference')], ...projectBudgetTimeComparison(r).map(x => [t(x.key), format(x.target), format(x.actual), format(x.difference)]), [t('count'), String(r.timeCount)]];
  return toCsv(rows, csvFormatFor(locale));
}
