import { beforeAll, afterAll, it, expect } from 'vitest';
import type pg from 'pg';
import { createProject, getProjectInvoiceChoices, previewProjectTimeInvoice, setProjectArchived, updateProject } from '@/modules/projects';
import { createTimeEntry, updateTimeEntry } from '@/modules/time';
import { owner } from './helpers';
import { W, seedWorld } from './world';
let db: pg.Client;
const a = { companyId: W.companyA, userId: W.userOwnerA }, b = { companyId: W.companyB, userId: W.userOwnerB }, writer = { ...a, userId: W.userAccountant };
const window = { from: '2026-03-01', to: '2026-03-31' }, time = { date: '2026-03-01', project: '', person: 'PRIVATE-PERSON', task: 'PRIVATE-TASK', notes: 'PRIVATE-NOTES', minutes: 1, usage: 'BILLABLE' as const };
const input = { ...window, projectRevision: 1, issueDate: '2026-03-31', dueDate: '2026-04-30', hourlyRateCents: 101n, accountId: W.sales, taxCodeId: W.taxCodeExempt, description: 'Services' };
const project = (code: string, customerId: string | null = W.customer) => createProject(a, { code, name: code, description: '', customerId });
async function setup(code: string) { const p = await project(code); const ids = [await createTimeEntry(a, { ...time, projectId: p }), await createTimeEntry(a, { ...time, projectId: p })]; return { p, entries: ids.map(id => ({ id, revision: 1 })) }; }
const snapshot = async () => (await db.query('SELECT (SELECT jsonb_agg(t ORDER BY id) FROM time_entry t) AS times,(SELECT jsonb_agg(s ORDER BY id) FROM sales_document s) AS sales,(SELECT jsonb_agg(l ORDER BY id) FROM sales_document_line l) AS sale_lines,(SELECT jsonb_agg(e ORDER BY id) FROM journal_entry e) AS journal,(SELECT jsonb_agg(a ORDER BY id) FROM audit_log a) AS audit')).rows;
beforeAll(async () => { db = await owner(); await seedWorld(db); }); afterAll(async () => { await db?.end(); });
it('previews one aggregate line through the sales tax engine without writing time, drafts, ledger or audit', async () => {
  const { p, entries } = await setup('PREVIEW118'); await createTimeEntry(a, { ...time, projectId: p, minutes: 999, usage: 'NON_BILLABLE' }); await createTimeEntry(a, { ...time, projectId: p, date: '2026-02-28', minutes: 999 });
  const before = await snapshot(), choices = await getProjectInvoiceChoices(a, p, window); expect(choices.rows).toHaveLength(2); expect(JSON.stringify(choices)).not.toContain('PRIVATE');
  const r = await previewProjectTimeInvoice(a, p, { ...input, entries }); expect(r).toMatchObject({ minutes: '2', count: 2, subtotalCents: '3', taxCents: '0', totalCents: '3', description: 'Services' }); expect(JSON.stringify(r)).not.toContain('PRIVATE');
  const taxed = await previewProjectTimeInvoice(a, p, { ...input, entries, hourlyRateCents: 750000n, taxCodeId: W.taxCodeStandard }); expect(taxed).toMatchObject({ subtotalCents: '25000', taxCents: '3744', totalCents: '28744' }); expect(taxed.taxes.map(t => t.amountCents).sort()).toEqual(['1250','2494']); expect(await snapshot()).toEqual(before);
});
it('refuses changed, duplicate, foreign-project, non-billable and out-of-window selections', async () => {
  const { p, entries } = await setup('STALE118'), other = await setup('OTHER118');
  for (const bad of [[entries[0],entries[0]],other.entries]) await expect(previewProjectTimeInvoice(a,p,{...input,entries:bad})).rejects.toMatchObject({key:bad===other.entries?'projectInvoice.stale':'projectInvoice.invalid'});
  await updateTimeEntry(a,entries[0]!.id,1,{...time,projectId:p,minutes:2}); await expect(previewProjectTimeInvoice(a,p,{...input,entries})).rejects.toMatchObject({key:'projectInvoice.stale'});
  const non=await createTimeEntry(a,{...time,projectId:p,usage:'NON_BILLABLE'}),past=await createTimeEntry(a,{...time,projectId:p,date:'2026-02-28'});
  for(const id of [non,past])await expect(previewProjectTimeInvoice(a,p,{...input,entries:[{id,revision:1}]})).rejects.toMatchObject({key:'projectInvoice.stale'});
});
it('requires a current active project/client and valid invoice references', async()=>{
 const {p,entries}=await setup('CLIENT118');await updateProject(a,p,1,{code:'CLIENT118',name:'New name',description:'',customerId:W.customer});await expect(previewProjectTimeInvoice(a,p,{...input,entries})).rejects.toMatchObject({key:'projectInvoice.stale'});
 await expect(previewProjectTimeInvoice(a,p,{...input,projectRevision:2,entries,accountId:W.bank})).rejects.toMatchObject({key:'sales.reference'});
 await expect(previewProjectTimeInvoice(a,p,{...input,projectRevision:2,entries,hourlyRateCents:1n})).rejects.toMatchObject({key:'projectInvoice.amount'});
 const missing=await project('NOCLIENT118',null);await expect(getProjectInvoiceChoices(a,missing,window)).rejects.toMatchObject({key:'projectInvoice.customer'});await setProjectArchived(a,p,2,true,true);await expect(previewProjectTimeInvoice(a,p,{...input,projectRevision:3,entries})).rejects.toMatchObject({key:'project.archived'});
});
it('enforces tenant isolation and all modular permissions, including the read-only cap',async()=>{
 const {p,entries}=await setup('RIGHTS118');await expect(previewProjectTimeInvoice(b,p,{...input,entries})).rejects.toMatchObject({key:'project.notFound'});await expect(previewProjectTimeInvoice({...a,userId:W.userReader},p,{...input,entries})).rejects.toMatchObject({key:'forbidden'});
 try{await db.query("UPDATE membership SET role='USER',module_access='{\"accounting\":\"read\",\"contacts\":\"read\",\"sales\":\"write\",\"taxes\":\"read\",\"catalog\":\"none\",\"audit\":\"none\"}' WHERE company_id=$1 AND user_id=$2",[W.companyA,W.userAccountant]);expect((await previewProjectTimeInvoice(writer,p,{...input,entries})).subtotalCents).toBe('3');
 for(const moduleKey of ['accounting','contacts','sales','taxes']){await db.query("UPDATE membership SET module_access=jsonb_set(module_access,ARRAY[$3], '\"none\"'::jsonb) WHERE company_id=$1 AND user_id=$2",[W.companyA,W.userAccountant,moduleKey]);await expect(previewProjectTimeInvoice(writer,p,{...input,entries})).rejects.toMatchObject({key:'forbidden'});await db.query("UPDATE membership SET module_access=jsonb_set(module_access,ARRAY[$3],to_jsonb($4::text)) WHERE company_id=$1 AND user_id=$2",[W.companyA,W.userAccountant,moduleKey,moduleKey==='sales'?'write':'read']);}
 }finally{await db.query("UPDATE membership SET role='ACCOUNTANT',module_access='{}' WHERE company_id=$1 AND user_id=$2",[W.companyA,W.userAccountant]);}
});
it('caps the choice list with explicit truncation and rejects future/reversed windows',async()=>{
 const p=await project('LIMIT118');for(let i=0;i<101;i++)await createTimeEntry(a,{...time,projectId:p});const r=await getProjectInvoiceChoices(a,p,window);expect(r.rows).toHaveLength(100);expect(r.hasMore).toBe(true);
 for(const w of [{from:window.to,to:window.from},{from:'2099-01-01',to:'2099-12-31'}])await expect(getProjectInvoiceChoices(a,p,w)).rejects.toMatchObject({key:'projectInvoice.invalid'});
});
