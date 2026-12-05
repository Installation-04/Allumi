'use server';
import { previewProjectTimeInvoice, type ProjectInvoicePreview } from '@/modules/projects';
import { parseMoney } from '@/modules/ledger';
import { AppError } from '@/platform/errors';
import { safeAction } from '@/app/_lib/safe-action';
import type { FormState } from '@/app/_lib/form-state';
import { loadCompany } from '../../../_lib';
export type PreviewState = { preview?: ProjectInvoicePreview; messageKey?: string; error?: 'generic' } | undefined;
export async function previewAction(companyId: string, projectId: string, _previous: PreviewState, form: FormData): Promise<PreviewState> {
  let preview: ProjectInvoicePreview | undefined;
  const failure = await safeAction(async (): Promise<FormState> => {
    const names = ['projectRevision', 'from', 'to', 'issueDate', 'dueDate', 'rate', 'accountId', 'taxCodeId', 'description'];
    if (names.some(k => form.getAll(k).length !== 1 || typeof form.get(k) !== 'string') || form.getAll('entry').length > 100) throw new AppError('projectInvoice.invalid');
    const { actor, locale } = await loadCompany(Promise.resolve({ companyId }), 'sales.manage');
    const get = (k: string) => form.get(k) as string, rate = parseMoney(get('rate'), locale);
    if (rate === null) throw new AppError('projectInvoice.amount');
    const entries = form.getAll('entry').map(v => { if (typeof v !== 'string') throw new AppError('projectInvoice.invalid'); const [id, revision, extra] = v.split(':'); if (extra !== undefined || !revision || !/^[1-9]\d{0,9}$/.test(revision)) throw new AppError('projectInvoice.invalid'); return { id, revision: Number(revision) }; });
    if (!/^[1-9]\d{0,9}$/.test(get('projectRevision'))) throw new AppError('projectInvoice.invalid');
    preview = await previewProjectTimeInvoice(actor, projectId, { projectRevision: Number(get('projectRevision')), from: get('from'), to: get('to'), issueDate: get('issueDate'), dueDate: get('dueDate'), hourlyRateCents: rate, accountId: get('accountId'), taxCodeId: get('taxCodeId'), description: get('description'), entries });
    return undefined;
  });
  return failure ? { messageKey: failure.messageKey, error: failure.error ? 'generic' : undefined } : { preview };
}
