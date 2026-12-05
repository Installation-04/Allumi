import { it, expect } from 'vitest';
import { projectInvoiceAmount, projectInvoiceDecimal, projectInvoicePreviewInput } from '@/modules/projects/client';
const id = '00000000-0000-7000-8000-000000000001';
const input = { projectRevision: 1, from: '2026-03-01', to: '2026-03-31', issueDate: '2026-04-01', dueDate: '2026-04-30', hourlyRateCents: 101n, accountId: id, taxCodeId: id, description: 'Services', entries: [{ id, revision: 1 }] };
it('values the aggregate exactly and serializes cents without decimal-hour truncation', () => {
  expect(projectInvoiceAmount(2n, 101n)).toBe(3n); expect(projectInvoiceAmount(150n, 10000n)).toBe(25000n);
  expect(projectInvoiceDecimal(3n)).toBe('0.03'); expect(projectInvoiceDecimal(100000000000000n)).toBe('1000000000000.00');
  for (const [minutes, rate] of [[0n, 100n], [-1n, 100n], [1n, 0n], [1n, 1n], [100000000n, 100000000000000n], [1n, 100000000000001n]]) expect(projectInvoiceAmount(minutes!, rate!)).toBeNull();
});
it('rejects duplicate selections, stale-shaped tokens, excessive selections and invalid dates', () => {
  expect(projectInvoicePreviewInput.safeParse(input).success).toBe(true);
  for (const change of [{ entries: [] }, { entries: [...input.entries, ...input.entries] }, { entries: Array.from({ length: 101 }, (_, i) => ({ id: `00000000-0000-7000-8000-${String(i).padStart(12,'0')}`, revision: 1 })) }, { projectRevision: 0 }, { from: '2026-02-30' }, { to: '2026-02-01' }, { dueDate: '2026-03-31' }, { hourlyRateCents: 0n }, { hourlyRateCents: 1.5 }, { description: ' ' }]) expect(projectInvoicePreviewInput.safeParse({ ...input, ...change }).success).toBe(false);
});
