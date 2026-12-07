import { beforeAll,afterAll,it,expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { enableStock,recordStock,getStock,listStock,setStockThreshold,stockCsv,stockStatus } from '@/modules/stock';
import { saveItem,archiveCatalog } from '@/modules/taxes';
import { owner } from './helpers';
import { W,seedWorld,appClient,inContext,asOwnerA,asOwnerB,sqlstate } from './world';
let db:pg.Client,app:pg.Client;const actor={companyId:W.companyA,userId:W.userOwnerA},writer={...actor,userId:W.userAccountant};
async function item(code:string,unit='KG'){const id=await saveItem(actor,{code,name:code,description:'',unitPrice:'0',incomeAccountId:'',expenseAccountId:'',defaultTaxCodeId:''}),key=randomUUID();await enableStock(actor,id,unit,key,true);return {id,key};}
async function move(id:string,amount:string,before:string,kind:'RECEIPT'|'ISSUE'='RECEIPT'){return recordStock(actor,id,{requestKey:randomUUID(),date:'2026-03-01',kind,amount,before,reason:'Fictional threshold test'},true);}
const ledger=async()=>(await db.query('SELECT (SELECT jsonb_agg(e ORDER BY id) FROM journal_entry e) AS entries,(SELECT jsonb_agg(l ORDER BY id) FROM journal_line l) AS lines')).rows;
beforeAll(async()=>{db=await owner();await seedWorld(db);app=await appClient();});afterAll(async()=>{await app?.end();await db?.end();});
it('records audited revisioned thresholds without changing quantities, movement exports or accounting',async()=>{
 const f=await item('THRESHOLD-EXACT');await move(f.id,'12.375','0');const before=await getStock(actor,f.id,1,true),journal=await ledger(),csv=stockCsv(before,'en',k=>k);
 expect(before).toMatchObject({threshold:null,policyRevision:0});expect(await setStockThreshold(actor,f.id,0,'12,375',true)).toBe(1);expect(await getStock(actor,f.id)).toMatchObject({threshold:12375n,policyRevision:1,balance:12375n,count:1});
 expect(stockCsv(await getStock(actor,f.id,1,true),'en',k=>k)).toBe(csv);expect(await ledger()).toEqual(journal);
 expect((await db.query("SELECT actor_user_id,action FROM audit_log WHERE entity_type='stock_policy'")).rows).toEqual([{actor_user_id:actor.userId,action:'row.insert'}]);
 await expect(setStockThreshold(actor,f.id,1,'12.375',true)).rejects.toMatchObject({key:'stock.policyNoChange'});await expect(setStockThreshold(actor,f.id,0,'20',true)).rejects.toMatchObject({key:'stock.policyStale'});
 await setStockThreshold(actor,f.id,1,'0',true);await setStockThreshold(actor,f.id,2,'',true);expect(await getStock(actor,f.id)).toMatchObject({threshold:null,policyRevision:3});expect((await db.query('SELECT count(*)::int AS n FROM stock_policy WHERE stock_id=$1',[f.key])).rows[0].n).toBe(1);
 expect((await db.query("SELECT count(*)::int AS n FROM audit_log WHERE entity_type='stock_policy'")).rows[0].n).toBe(3);
});
it('refuses absent tracking, missing confirmation, invalid precision, bounds and archived changes',async()=>{
 const f=await item('THRESHOLD-UNIT','UNIT');for(const n of ['0.1','-1','1e3','1000000000000.001','0.0001'])await expect(setStockThreshold(actor,f.id,0,n,true)).rejects.toMatchObject({key:'stock.policyQuantity'});
 await expect(setStockThreshold(actor,f.id,0,'1',false)).rejects.toMatchObject({key:'stock.confirm'});await expect(setStockThreshold(actor,f.id,0,'',true)).rejects.toMatchObject({key:'stock.policyNoChange'});
 await expect(setStockThreshold(actor,randomUUID(),0,'1',true)).rejects.toMatchObject({key:'stock.notFound'});await setStockThreshold(actor,f.id,0,'1000000000000',true);await archiveCatalog(actor,'item',f.id,false);await expect(setStockThreshold(actor,f.id,1,'0',true)).rejects.toMatchObject({key:'stock.archived'});expect((await getStock(actor,f.id)).threshold).toBe(1000000000000000n);
});
it('accepts only one competing initial policy and one competing revision without duplicate audits',async()=>{
 const f=await item('THRESHOLD-RACE');for(const revision of [0,1]){const result=await Promise.allSettled(['10','20'].map(n=>setStockThreshold(actor,f.id,revision,String(Number(n)+revision),true)));expect(result.filter(r=>r.status==='fulfilled')).toHaveLength(1);expect((result.find(r=>r.status==='rejected') as PromiseRejectedResult).reason).toMatchObject({key:'stock.policyStale'});}
 expect(await getStock(actor,f.id)).toMatchObject({policyRevision:2,balance:0n,count:0});expect((await db.query("SELECT count(*)::int AS n FROM audit_log WHERE entity_type='stock_policy' AND entity_id=$1",[(await db.query('SELECT id FROM stock_policy WHERE stock_id=$1',[f.key])).rows[0].id])).rows[0].n).toBe(2);
});
it('recomputes filtered status after receipts, issues and reversals without changing the threshold revision',async()=>{
 const f=await item('THRESHOLD-LIVE');await setStockThreshold(actor,f.id,0,'0',true);expect((await listStock(actor,'THRESHOLD-LIVE',false,'LOW')).rows).toHaveLength(1);const receipt=await move(f.id,'12.375','0');expect((await listStock(actor,'THRESHOLD-LIVE',false,'OK')).rows[0]).toMatchObject({balance:12375n,threshold:0n,status:'OK'});expect((await listStock(actor,'THRESHOLD-LIVE',false,'LOW')).rows).toHaveLength(0);
 await recordStock(actor,f.id,{requestKey:randomUUID(),date:'2026-03-01',kind:'REVERSAL',amount:'',before:'12375',reason:'Fictional inverse',reversesId:receipt},true);expect(stockStatus((await getStock(actor,f.id)).balance,0n)).toBe('LOW');expect((await getStock(actor,f.id)).policyRevision).toBe(1);
 await move(f.id,'5','0');await move(f.id,'5','5000','ISSUE');expect((await listStock(actor,'THRESHOLD-LIVE',false,'LOW')).rows[0]?.balance).toBe(0n);
 await setStockThreshold(actor,f.id,1,'',true);expect((await listStock(actor,'THRESHOLD-LIVE',false,'NONE')).rows).toHaveLength(1);await archiveCatalog(actor,'item',f.id,false);expect((await listStock(actor,'THRESHOLD-LIVE',true,'NONE')).rows).toHaveLength(0);expect((await listStock(actor,'THRESHOLD-LIVE',true)).rows[0]?.status).toBe('ARCHIVED');
});
it('enforces modular Catalogue rights, role caps and tenant isolation for policies',async()=>{
 const f=await item('THRESHOLD-ACCESS');try{await db.query("UPDATE membership SET role='USER',module_access='{\"catalog\":\"write\",\"accounting\":\"none\",\"sales\":\"none\"}' WHERE company_id=$1 AND user_id=$2",[W.companyA,W.userAccountant]);await setStockThreshold(writer,f.id,0,'15',true);
 for(const role of ['USER','READ_ONLY']){await db.query("UPDATE membership SET role=$3::member_role,module_access=jsonb_set(module_access,'{catalog}', $4::jsonb) WHERE company_id=$1 AND user_id=$2",[W.companyA,W.userAccountant,role,JSON.stringify(role==='USER'?'read':'write')]);expect((await getStock(writer,f.id)).threshold).toBe(15000n);await expect(setStockThreshold(writer,f.id,1,'10',true)).rejects.toMatchObject({key:'forbidden'});}
 await db.query("UPDATE membership SET module_access='{\"catalog\":\"none\"}' WHERE company_id=$1 AND user_id=$2",[W.companyA,W.userAccountant]);await expect(getStock(writer,f.id)).rejects.toMatchObject({key:'forbidden'});
 }finally{await db.query("UPDATE membership SET role='ACCOUNTANT',module_access='{}' WHERE company_id=$1 AND user_id=$2",[W.companyA,W.userAccountant]);}
 const foreign={companyId:W.companyB,userId:W.userOwnerB};await expect(setStockThreshold(foreign,f.id,0,'1',true)).rejects.toMatchObject({key:'stock.notFound'});expect((await inContext(app,asOwnerB,()=>app.query('SELECT * FROM stock_policy'))).rows).toEqual([]);
});
it('enforces scope, units, actor, monotonic revision and no-op rules against direct SQL',async()=>{
 const f=await item('THRESHOLD-SQL','UNIT');await setStockThreshold(actor,f.id,0,'5',true);
 for(const sql of ["UPDATE stock_policy SET threshold=1,revision=2","UPDATE stock_policy SET threshold=-1000,revision=2","UPDATE stock_policy SET threshold=6000,revision=1","UPDATE stock_policy SET threshold=5000,revision=2","UPDATE stock_policy SET stock_id=gen_random_uuid(),revision=2","UPDATE stock_policy SET created_by_id=gen_random_uuid(),revision=2"]){expect(await sqlstate(()=>inContext(app,asOwnerA,()=>app.query(sql+' WHERE stock_id=$1',[f.key])))).not.toBeNull();}
 expect(await sqlstate(()=>inContext(app,asOwnerA,()=>app.query('DELETE FROM stock_policy WHERE stock_id=$1',[f.key])))).toBe('42501');
 const b=await item('THRESHOLD-FORGE');const insert=(user:string)=>app.query('INSERT INTO stock_policy(id,company_id,stock_id,threshold,created_by_id,updated_at) VALUES(gen_random_uuid(),$1,$2,0,$3,now())',[actor.companyId,b.key,user]);expect(await sqlstate(()=>inContext(app,asOwnerA,()=>insert(W.userOwnerB)))).toBe('AL004');expect(await sqlstate(()=>inContext(app,asOwnerB,()=>insert(W.userOwnerB)))).toBe('42501');
 await archiveCatalog(actor,'item',f.id,false);expect(await sqlstate(()=>inContext(app,asOwnerA,()=>app.query('UPDATE stock_policy SET threshold=6000,revision=2 WHERE stock_id=$1',[f.key])))).toBe('AL004');
 expect(await getStock(actor,f.id)).toMatchObject({threshold:5000n,policyRevision:1});
});
