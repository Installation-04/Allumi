import { beforeAll,afterAll,it,expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { enableStock,recordStock,getStock,listStock,stockCsv,type MovementInput } from '@/modules/stock';
import { saveItem,archiveCatalog } from '@/modules/taxes';
import { owner } from './helpers';
import { W,seedWorld,appClient,inContext,asOwnerA,asOwnerB,sqlstate } from './world';
let db:pg.Client,app:pg.Client;const actor={companyId:W.companyA,userId:W.userOwnerA},writer={...actor,userId:W.userAccountant};
async function item(code:string,unit='KG'){const id=await saveItem(actor,{code,name:code,description:'',unitPrice:'0',incomeAccountId:'',expenseAccountId:'',defaultTaxCodeId:''}),key=randomUUID();await enableStock(actor,id,unit,key,true);return {id,key};}
const move=(amount='12.375',before='0',kind:'RECEIPT'|'ISSUE'='RECEIPT'):MovementInput=>({requestKey:randomUUID(),date:'2026-03-01',kind,amount,before,reason:'Fictional physical count'});
const ledger=async()=>(await db.query('SELECT (SELECT jsonb_agg(e ORDER BY id) FROM journal_entry e) AS entries,(SELECT jsonb_agg(l ORDER BY id) FROM journal_line l) AS lines')).rows;
beforeAll(async()=>{db=await owner();await seedWorld(db);app=await appClient();});afterAll(async()=>{await app?.end();await db?.end();});
it('opts in explicitly, starts at zero and maintains exact immutable physical movements without a journal',async()=>{
 const id=await saveItem(actor,{name:'Untracked',code:'STOCK0',description:'',unitPrice:'0',incomeAccountId:'',expenseAccountId:'',defaultTaxCodeId:''});expect(await getStock(actor,id)).toMatchObject({stockId:null,balance:0n,count:0});await expect(enableStock(actor,id,'KG',randomUUID(),false)).rejects.toMatchObject({key:'stock.confirm'});
 const f=await item('STOCK1'),before=await ledger(),x=move();expect(await enableStock(actor,f.id,'KG',f.key,true)).toBe(f.key);const receipt=await recordStock(actor,f.id,x,true);expect(await recordStock(actor,f.id,x,true)).toBe(receipt);await recordStock(actor,f.id,move('2.125','12375','ISSUE'),true);
 const r=await getStock(actor,f.id);expect(r).toMatchObject({balance:10250n,count:2,unit:'KG'});expect(r.moves.map(m=>m.delta)).toEqual([-2125n,12375n]);expect(await ledger()).toEqual(before);expect((await listStock(actor,'STOCK1')).rows[0]).toMatchObject({itemId:f.id,balance:10250n});
 expect((await db.query("SELECT count(*)::int AS n FROM audit_log WHERE entity_type='stock_movement' AND actor_user_id=$1",[actor.userId])).rows[0].n).toBe(2);
});
it('refuses fractional pieces, negative balance, stale forms, backdated and future movements',async()=>{
 const f=await item('PIECES','UNIT');await expect(recordStock(actor,f.id,move('0.5'),true)).rejects.toMatchObject({key:'stock.quantity'});await recordStock(actor,f.id,move('10'),true);
 for(const [x,key]of [[move('11','10000','ISSUE'),'balance'],[move('1'),'stale'],[{...move('1','10000'),date:'2026-02-28'},'date'],[{...move('1','10000'),date:'9999-01-01'},'invalid']] as const)await expect(recordStock(actor,f.id,x,true)).rejects.toMatchObject({key:'stock.'+key});expect(await getStock(actor,f.id)).toMatchObject({balance:10000n,count:1});
});
it('reverses once without editing history and refuses reversing consumed receipts or reversals',async()=>{
 const f=await item('REVERSE'),receipt=await recordStock(actor,f.id,move('10'),true),issue=await recordStock(actor,f.id,move('2','10000','ISSUE'),true);
 const reverse=(id:string,before:string):MovementInput=>({...move('',before),kind:'REVERSAL',reversesId:id});await expect(recordStock(actor,f.id,reverse(receipt,'8000'),true)).rejects.toMatchObject({key:'stock.balance'});
 const x=reverse(issue,'8000'),reversal=await recordStock(actor,f.id,x,true);expect(await recordStock(actor,f.id,x,true)).toBe(reversal);await expect(recordStock(actor,f.id,reverse(issue,'10000'),true)).rejects.toMatchObject({key:'stock.reversal'});await expect(recordStock(actor,f.id,reverse(reversal,'10000'),true)).rejects.toMatchObject({key:'stock.reversal'});
 await recordStock(actor,f.id,reverse(receipt,'10000'),true);const r=await getStock(actor,f.id,1,true);expect(r).toMatchObject({balance:0n,count:4});expect(r.moves.find(m=>m.id===receipt)?.reversed).toBe(true);expect(stockCsv(r,'en',k=>k)).toContain('REVERSAL');
});
it('keeps concurrent requests idempotent and refuses competing stale issues without overselling',async()=>{
 const f=await item('RACE'),x=move('10');const ids=await Promise.all([recordStock(actor,f.id,x,true),recordStock(actor,f.id,x,true)]);expect(ids[0]).toBe(ids[1]);const results=await Promise.allSettled([recordStock(actor,f.id,move('8','10000','ISSUE'),true),recordStock(actor,f.id,move('8','10000','ISSUE'),true)]);expect(results.filter(r=>r.status==='fulfilled')).toHaveLength(1);expect((results.find(r=>r.status==='rejected') as PromiseRejectedResult).reason).toMatchObject({key:'stock.stale'});expect(await getStock(actor,f.id)).toMatchObject({balance:2000n,count:2});
 await expect(recordStock(actor,f.id,{...x,reason:'Changed payload'},true)).rejects.toMatchObject({key:'stock.request'});
});
it('allows Catalogue writers without accounting, caps readers and hides foreign tenant data',async()=>{
 const f=await item('ACCESS');try{await db.query("UPDATE membership SET role='USER',module_access='{\"catalog\":\"write\",\"accounting\":\"none\",\"sales\":\"none\",\"taxes\":\"none\"}' WHERE company_id=$1 AND user_id=$2",[W.companyA,W.userAccountant]);await recordStock(writer,f.id,move(),true);expect((await getStock(writer,f.id)).balance).toBe(12375n);
 for(const role of ['USER','READ_ONLY']){await db.query("UPDATE membership SET role=$3::member_role,module_access=jsonb_set(module_access,'{catalog}', $4::jsonb) WHERE company_id=$1 AND user_id=$2",[W.companyA,W.userAccountant,role,JSON.stringify(role==='USER'?'read':'write')]);expect((await getStock(writer,f.id)).count).toBe(1);await expect(recordStock(writer,f.id,move('1','12375'),true)).rejects.toMatchObject({key:'forbidden'});}
 await db.query("UPDATE membership SET module_access='{\"catalog\":\"none\"}' WHERE company_id=$1 AND user_id=$2",[W.companyA,W.userAccountant]);await expect(getStock(writer,f.id)).rejects.toMatchObject({key:'forbidden'});
 }finally{await db.query("UPDATE membership SET role='ACCOUNTANT',module_access='{}' WHERE company_id=$1 AND user_id=$2",[W.companyA,W.userAccountant]);}
 await expect(getStock({companyId:W.companyB,userId:W.userOwnerB},f.id)).rejects.toMatchObject({key:'stock.notFound'});expect((await inContext(app,asOwnerB,()=>app.query('SELECT * FROM stock_movement'))).rows).toEqual([]);
});
it('preserves scope/unit and movements against SQL mutation, overselling and forged actor/tenant writes',async()=>{
 const f=await item('SQL','UNIT');await recordStock(actor,f.id,move('10'),true);expect(await sqlstate(()=>inContext(app,asOwnerA,()=>app.query('UPDATE stock_item SET id=id WHERE id=$1',[f.key])))).toBe('AL004');
 for(const sql of ['UPDATE stock_item SET unit=\'KG\'','DELETE FROM stock_item','UPDATE stock_movement SET delta=1','DELETE FROM stock_movement'])expect(await sqlstate(()=>inContext(app,asOwnerA,()=>app.query(sql)))).toBe('42501');
 const insert=(delta:number,before:number,user:string)=>app.query("INSERT INTO stock_movement(id,company_id,stock_id,request_key,kind,work_date,delta,balance_before,reason,created_by_id) VALUES(gen_random_uuid(),$1,$2,gen_random_uuid(),'ISSUE','2026-03-01',$3,$4,'Raw fixture',$5)",[W.companyA,f.key,delta,before,user]);
 expect(await sqlstate(()=>inContext(app,asOwnerA,()=>insert(-11000,10000,actor.userId)))).toBe('AL004');expect(await sqlstate(()=>inContext(app,asOwnerA,()=>insert(-1,10000,actor.userId)))).toBe('AL004');expect(await sqlstate(()=>inContext(app,asOwnerA,()=>insert(-1000,10000,W.userOwnerB)))).toBe('42501');expect(await sqlstate(()=>inContext(app,asOwnerB,()=>insert(-1000,10000,W.userOwnerB)))).toBe('42501');
});
it('retains archived balances/history and keeps sibling article histories separate',async()=>{
 const a=await item('ARCHIVE'),b=await item('SIBLING');await recordStock(actor,a.id,move('5'),true);await recordStock(actor,b.id,move('7'),true);await archiveCatalog(actor,'item',a.id,false);expect(await getStock(actor,a.id)).toMatchObject({active:false,balance:5000n,count:1});expect((await getStock(actor,b.id)).moves).toHaveLength(1);await expect(recordStock(actor,a.id,move('1','5000'),true)).rejects.toMatchObject({key:'stock.archived'});expect((await listStock(actor,'ARCHIVE')).rows).toHaveLength(0);expect((await listStock(actor,'ARCHIVE',true)).rows).toHaveLength(1);
});
it('activates concurrent identical requests once and keeps paged exports complete',async()=>{
 const id=await saveItem(actor,{name:'Pages',code:'PAGES',description:'',unitPrice:'0',incomeAccountId:'',expenseAccountId:'',defaultTaxCodeId:''}),key=randomUUID();expect(await Promise.all([enableStock(actor,id,'KG',key,true),enableStock(actor,id,'KG',key,true)])).toEqual([key,key]);
 for(let i=0;i<51;i++)await recordStock(actor,id,move('1',String(i*1000)),true);const first=await getStock(actor,id),last=await getStock(actor,id,2),all=await getStock(actor,id,1,true);expect(first).toMatchObject({count:51,pages:2,balance:51000n});expect(first.moves).toHaveLength(50);expect(last.moves).toHaveLength(1);expect(all.moves).toHaveLength(51);expect(new Set([...first.moves,...last.moves].map(m=>m.id)).size).toBe(51);expect(()=>stockCsv(first,'en',k=>k)).toThrow();expect(stockCsv(all,'en',k=>k)).toContain('51');
});
it('serializes direct SQL writers at the database guard without allowing a negative or stale balance',async()=>{
 const f=await item('RAW-RACE','UNIT');await recordStock(actor,f.id,move('10'),true);const clients=await Promise.all([appClient(),appClient()]);try{const results=await Promise.all(clients.map(c=>sqlstate(()=>inContext(c,asOwnerA,()=>c.query("INSERT INTO stock_movement(id,company_id,stock_id,request_key,kind,work_date,delta,balance_before,reason,created_by_id) VALUES(gen_random_uuid(),$1,$2,gen_random_uuid(),'ISSUE','2026-03-01',-8000,10000,'Raw concurrent issue',$3)",[W.companyA,f.key,W.userOwnerA]),{commit:true}))));expect(results.sort()).toEqual(['AL004',null].sort());expect(await getStock(actor,f.id)).toMatchObject({count:2,balance:2000n});}finally{await Promise.all(clients.map(c=>c.end()));}
});
