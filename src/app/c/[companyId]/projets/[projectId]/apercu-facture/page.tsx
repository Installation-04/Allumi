import Link from 'next/link';
import { notFound } from 'next/navigation';
import { can } from '@/modules/companies';
import { getProjectInvoiceChoices } from '@/modules/projects';
import { getDraftOptions } from '@/modules/sales';
import { todayIso } from '@/modules/ledger';
import { AppError } from '@/platform/errors';
import { getTranslations } from '@/platform/i18n/server';
import { Field, SubmitButton } from '@/app/_components/ui';
import { FOCUS } from '@/app/_components/focus';
import { loadCompany, accountName } from '../../../_lib';
import { createDraftAction, previewAction } from './actions';
import { TimeInvoiceForm } from './form';
export const dynamic = 'force-dynamic';
export async function generateMetadata() { return { title: (await getTranslations('projectInvoice'))('title') }; }
export default async function Page({ params, searchParams }: { params: Promise<{ companyId: string; projectId: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { company, actor, locale } = await loadCompany(params, 'sales.manage'), { projectId } = await params, t = await getTranslations('projectInvoice'), q = await searchParams, today = todayIso();
  if (!(['project.read', 'time.read', 'contact.read', 'taxes.read', 'ledger.read'] as const).every(a => can(company, a))) notFound();
  const from = q.from === undefined ? today.slice(0, 4) + '-01-01' : typeof q.from === 'string' ? q.from : '', to = q.to === undefined ? today : typeof q.to === 'string' ? q.to : '';
  const back = `/c/${company.id}/projets/${projectId}`;
  let choices: Awaited<ReturnType<typeof getProjectInvoiceChoices>> | undefined, problem: string | undefined;
  try { choices = await getProjectInvoiceChoices(actor, projectId, { from, to }); } catch (e) { if (!(e instanceof AppError)) throw e; if (e.key === 'project.notFound' || e.key === 'forbidden') notFound(); problem = (await getTranslations('errors'))(e.key as 'forbidden'); }
  const options = choices ? await getDraftOptions(actor) : undefined;
  return <section className="max-w-3xl min-w-0 space-y-5 break-words [overflow-wrap:anywhere]"><h1 className="text-2xl font-semibold">{t('title')}</h1><p>{t('intro')}</p><Link href={back} className={`inline-flex min-h-11 items-center underline ${FOCUS}`}>{t('back')}</Link>
    <form className="space-y-3 rounded border p-4"><div className="grid gap-3 sm:grid-cols-2"><Field name="from" type="date" label={t('from')} defaultValue={from}/><Field name="to" type="date" label={t('to')} defaultValue={to}/></div><SubmitButton variant="secondary">{t('filter')}</SubmitButton></form>
    {problem && <p role="alert">{problem}</p>}{choices && <><h2 className="text-xl font-semibold">{choices.project.code} — {choices.project.customerName}</h2>{choices.hasMore && <p role="status">{t('hasMore')}</p>}{!choices.rows.length ? <p role="status">{t('empty')}</p> : <TimeInvoiceForm key={`${choices.project.revision}:${from}:${to}:${choices.rows.map(r => `${r.id}:${r.revision}`).join(',')}`} action={previewAction.bind(null, company.id, projectId)} createAction={can(company,"time.manage")?createDraftAction.bind(null,company.id,projectId):undefined} code={choices.project.code} projectRevision={choices.project.revision} from={from} to={to} today={today} rows={choices.rows} locale={locale} accounts={options!.accounts.map(a => ({ value: a.id, label: `${a.code} — ${accountName(a, locale)}` }))} codes={options!.codes.map(c => ({ value: c.id, label: c.code }))}/>}</>}
  </section>;
}
