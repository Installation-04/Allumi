import { roundDiv, type Locale } from '@/modules/ledger/client';
import { toCsv, csvFormatFor, type CsvCell } from '@/modules/reports/client';
import { projectBudgetDuration } from './budget-time';
import type { ProjectBudgetReport } from './budgets';

/** Aggregate minutes are valued once, in cents, half away from zero. */
export function valueBillableMinutes(minutes: bigint, hourlyRateCents: bigint): bigint {
  if (minutes < 0n || hourlyRateCents < 0n) throw new RangeError('negative project valuation input');
  return roundDiv(minutes * hourlyRateCents, 60n);
}
export function projectBudgetValuation(r: Pick<ProjectBudgetReport, 'hourlyRateCents' | 'billableTargetMinutes' | 'billableMinutes'>) {
  const actualCents = r.hourlyRateCents === null ? null : valueBillableMinutes(r.billableMinutes, r.hourlyRateCents);
  const plannedCents = r.hourlyRateCents === null || r.billableTargetMinutes === null ? null : valueBillableMinutes(r.billableTargetMinutes, r.hourlyRateCents);
  // Subtract the displayed rounded amounts, rather than rounding a third rational value.
  return { plannedCents, actualCents, differenceCents: actualCents === null || plannedCents === null ? null : actualCents - plannedCents };
}
type Label = 'title'|'scope'|'rounding'|'project'|'scenario'|'from'|'to'|'asOf'|'actualTo'|'future'|'rate'|'plannedTime'|'actualTime'|'measure'|'planned'|'actual'|'difference'|'billableValue'|'undefined';
export function projectBudgetValueCsv(r: ProjectBudgetReport, locale: Locale, t: (key: Label) => string) {
  const v=projectBudgetValuation(r),missing=t('undefined');
  const rows:CsvCell[][]=[[t('title')],[t('scope')],[t('rounding')],[t('project'),r.code,r.projectName],[t('scenario'),r.name],[t('from'),r.from],[t('to'),r.to],[t('asOf'),r.asOf],[t('actualTo'),r.actualTo??t('future')],[t('rate'),r.hourlyRateCents??missing],[t('plannedTime'),r.billableTargetMinutes===null?missing:projectBudgetDuration(r.billableTargetMinutes,locale,false)],[t('actualTime'),projectBudgetDuration(r.billableMinutes,locale,false)],[t('measure'),t('planned'),t('actual'),t('difference')],[t('billableValue'),v.plannedCents??missing,v.actualCents??missing,v.differenceCents??missing]];
  return toCsv(rows,csvFormatFor(locale));
}
