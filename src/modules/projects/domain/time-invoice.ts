import { z } from 'zod';
import { isValidIsoDate, MAX_LINE_CENTS } from '@/modules/ledger/client';
import { valueBillableMinutes } from './budget-value';

export const PROJECT_INVOICE_SELECTION_LIMIT = 100;
const date = z.string().refine(isValidIsoDate);
export const projectInvoiceWindow = z.object({ from: date, to: date }).refine(x => x.from <= x.to);
export const projectInvoicePreviewInput = z.object({
  projectRevision: z.number().int().min(1).max(2147483646),
  from: date, to: date, issueDate: date, dueDate: date,
  hourlyRateCents: z.bigint().min(1n).max(MAX_LINE_CENTS),
  accountId: z.uuid(), taxCodeId: z.uuid(),
  description: z.string().trim().min(1).max(500),
  entries: z.array(z.object({ id: z.uuid(), revision: z.number().int().min(1).max(2147483646) })).min(1).max(PROJECT_INVOICE_SELECTION_LIMIT),
}).refine(x => x.from <= x.to && x.issueDate <= x.dueDate && new Set(x.entries.map(e => e.id)).size === x.entries.length);
export type ProjectInvoicePreviewInput = z.infer<typeof projectInvoicePreviewInput>;
export function projectInvoiceAmount(minutes: bigint, rate: bigint) {
  if (minutes <= 0n || rate <= 0n || rate > MAX_LINE_CENTS) return null;
  const amount = valueBillableMinutes(minutes, rate);
  return amount > 0n && amount <= MAX_LINE_CENTS ? amount : null;
}
export function projectInvoiceDecimal(cents: bigint) {
  return `${cents / 100n}.${(cents % 100n).toString().padStart(2, '0')}`;
}
/** Plain strings across the server action boundary; no internal time text. */
export type ProjectInvoicePreview = {
  reviewToken?: string;
  code: string; customer: string; description: string; count: number; minutes: string;
  from: string; to: string; issueDate: string; dueDate: string; hourlyRateCents: string;
  subtotalCents: string; taxCents: string; totalCents: string;
  rounding: 'PER_LINE' | 'PER_DOCUMENT'; taxes: { code: string; amountCents: string }[];
};
