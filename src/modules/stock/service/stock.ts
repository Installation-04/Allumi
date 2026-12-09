import 'server-only';
import { randomUUID } from 'node:crypto';
import { requireRole } from '@/modules/companies';
import { todayIso } from '@/modules/ledger';
import { AppError,isConflict } from '@/platform/errors';
import { withCompany,type CompanyContext,type Tx } from '@/platform/tenant';
import { UNITS,UUID,MAX_STOCK,PAGE_SIZE,EXPORT_LIMIT,parseQuantity,validDate,type StockUnit,type StockDetail,type StockMove,stockStatus,type StockFilter,type StockRow,STOCK_LIST_LIMIT,STOCK_LIST_EXPORT_LIMIT } from '../domain/stock';
function fail(key:string):never {throw new AppError('stock.'+key);}
export async function enableStock(actor:CompanyContext,itemId:string,unit:string,requestKey:string,confirmed:boolean){
 if(!confirmed)fail('confirm');if(!UUID.test(itemId)||!UUID.test(requestKey)||!(UNITS as readonly string[]).includes(unit))fail('invalid');
 try{return await withCompany(actor,async tx=>{await requireRole(tx,'catalog.manage');const [item]=await tx.$queryRaw<{active:boolean}[]>`SELECT is_active AS active FROM item WHERE company_id=${actor.companyId}::uuid AND id=${itemId}::uuid FOR UPDATE`;if(!item)fail('notFound');const old=await tx.$queryRaw<{id:string;unit:string}[]>`SELECT id,unit FROM stock_item WHERE company_id=${actor.companyId}::uuid AND item_id=${itemId}::uuid`;if(old[0]){if(old[0].id===requestKey&&old[0].unit===unit)return old[0].id;return fail('enabled');}
 if(!item.active)fail('archived');
 await tx.$executeRaw`INSERT INTO stock_item(id,company_id,item_id,unit,created_by_id) VALUES(${requestKey}::uuid,${actor.companyId}::uuid,${itemId}::uuid,${unit},${actor.userId}::uuid)`;return requestKey;});}catch(e){if(isConflict(e))return fail('enabled');throw e;}
}
async function locked(tx:Tx,actor:CompanyContext,itemId:string){
 const [s]=await tx.$queryRaw<{id:string;unit:StockUnit;active:boolean}[]>`SELECT s.id,s.unit,i.is_active AS active FROM stock_item s JOIN item i ON i.company_id=s.company_id AND i.id=s.item_id WHERE s.company_id=${actor.companyId}::uuid AND s.item_id=${itemId}::uuid FOR UPDATE OF s FOR SHARE OF i`;if(!s)fail('notFound');return s;
}
export type MovementInput={requestKey:string;date:string;kind:'RECEIPT'|'ISSUE'|'REVERSAL';amount:string;before:string;reason:string;reversesId?:string};
export async function recordStock(actor:CompanyContext,itemId:string,input:MovementInput,confirmed:boolean){
 if(!confirmed)fail('confirm');const x={...input,reason:input.reason.trim()},n=parseQuantity(x.amount);
 if(!UUID.test(itemId)||!UUID.test(x.requestKey)||!['RECEIPT','ISSUE','REVERSAL'].includes(x.kind)||!/^\d{1,16}$/.test(x.before)||BigInt(x.before)>MAX_STOCK||!x.reason||[...x.reason].length>500||/[\p{Cc}\p{Zl}\p{Zp}]/u.test(x.reason)||!validDate(x.date,todayIso(),null))fail('invalid');
 if(x.kind==='REVERSAL'?!UUID.test(x.reversesId??''):n===null||n<=0n)fail('quantity');
 try{return await withCompany(actor,async tx=>{await requireRole(tx,'catalog.manage');const s=await locked(tx,actor,itemId);
 let delta:bigint;if(x.kind==='REVERSAL'){const [original]=await tx.$queryRaw<{delta:bigint;kind:string;linked:boolean}[]>`SELECT delta,kind,order_receipt_id IS NOT NULL AS linked FROM stock_movement WHERE company_id=${actor.companyId}::uuid AND stock_id=${s.id}::uuid AND id=${x.reversesId}::uuid`;if(!original||original.kind==='REVERSAL')fail('reversal');if(original.linked)fail('linked');delta=-original.delta;}else delta=x.kind==='ISSUE'?-n!:n!;
 const [old]=await tx.$queryRaw<{id:string;stockId:string;date:string;kind:string;delta:bigint;before:bigint;reason:string;reversesId:string|null}[]>`SELECT id,stock_id AS "stockId",to_char(work_date,'YYYY-MM-DD') AS date,kind,delta,balance_before AS before,reason,reverses_id AS "reversesId" FROM stock_movement WHERE company_id=${actor.companyId}::uuid AND request_key=${x.requestKey}::uuid`;
 if(old){if(old.stockId===s.id&&old.date===x.date&&old.kind===x.kind&&old.delta===delta&&old.before===BigInt(x.before)&&old.reason===x.reason&&old.reversesId===(x.kind==='REVERSAL'?x.reversesId:null))return old.id;return fail('request');}
 if(!s.active)fail('archived');const [state]=await tx.$queryRaw<{balance:string;latest:string|null}[]>`SELECT coalesce(sum(delta),0)::text AS balance,to_char(max(work_date),'YYYY-MM-DD') AS latest FROM stock_movement WHERE company_id=${actor.companyId}::uuid AND stock_id=${s.id}::uuid`;const balance=BigInt(state!.balance);if(balance!==BigInt(x.before))fail('stale');if(!validDate(x.date,todayIso(),state!.latest))fail('date');if(balance+delta<0n||balance+delta>MAX_STOCK)fail('balance');if(s.unit==='UNIT'&&delta%1000n!==0n)fail('quantity');
 if(x.kind==='REVERSAL'){const [reversed]=await tx.$queryRaw<{id:string}[]>`SELECT id FROM stock_movement WHERE company_id=${actor.companyId}::uuid AND reverses_id=${x.reversesId}::uuid`;if(reversed)fail('reversal');}
 const id=randomUUID();await tx.$executeRaw`INSERT INTO stock_movement(id,company_id,stock_id,request_key,kind,work_date,delta,balance_before,reason,reverses_id,created_by_id) VALUES(${id}::uuid,${actor.companyId}::uuid,${s.id}::uuid,${x.requestKey}::uuid,${x.kind},${x.date}::date,${delta},${balance},${x.reason},${x.kind==='REVERSAL'?x.reversesId:null}::uuid,${actor.userId}::uuid)`;return id;});}catch(e){if(isConflict(e))return fail('request');throw e;}
}
export async function getStock(actor:CompanyContext,itemId:string,page=1,all=false):Promise<StockDetail>{
 if(!UUID.test(itemId)||!Number.isSafeInteger(page)||page<1)fail('notFound');return withCompany(actor,async tx=>{await requireRole(tx,'catalog.read');
 const [r]=await tx.$queryRaw<{itemId:string;stockId:string|null;name:string;code:string|null;active:boolean;unit:StockUnit|null;balance:string;threshold:string|null;policyRevision:number;latest:string|null;count:string;page:string;pages:string;moves:(Omit<StockMove,'delta'|'before'>&{delta:string;before:string})[]}[]>`
 WITH selected AS(SELECT i.id AS item_id,s.id AS stock_id,i.name,i.code,i.is_active AS active,s.unit FROM item i LEFT JOIN stock_item s ON s.company_id=i.company_id AND s.item_id=i.id WHERE i.company_id=${actor.companyId}::uuid AND i.id=${itemId}::uuid),summary AS(SELECT count(*) AS n,coalesce(sum(delta),0) AS balance,max(work_date) AS latest FROM stock_movement WHERE company_id=${actor.companyId}::uuid AND stock_id=(SELECT stock_id FROM selected)),paging AS(SELECT *,least(${page}::bigint,greatest(1,(n+${PAGE_SIZE-1})/${PAGE_SIZE})) AS page,greatest(1,(n+${PAGE_SIZE-1})/${PAGE_SIZE}) AS pages FROM summary)
 SELECT item_id AS "itemId",selected.stock_id AS "stockId",name,code,active,unit,balance::text,p.threshold::text,coalesce(p.revision,0) AS "policyRevision",to_char(latest,'YYYY-MM-DD') AS latest,n::text AS count,page::text,pages::text,coalesce((SELECT jsonb_agg(detail ORDER BY detail.date DESC,detail.created DESC,detail.id DESC) FROM(SELECT m.id,m.kind,m.order_receipt_id IS NOT NULL AS linked,to_char(m.work_date,'YYYY-MM-DD') AS date,m.created_at AS created,m.delta::text,m.balance_before::text AS before,m.reason,m.reverses_id AS "reversesId",EXISTS(SELECT 1 FROM stock_movement r WHERE r.company_id=m.company_id AND r.reverses_id=m.id) AS reversed FROM stock_movement m WHERE m.company_id=${actor.companyId}::uuid AND m.stock_id=selected.stock_id ORDER BY m.work_date DESC,m.created_at DESC,m.id DESC LIMIT ${all?EXPORT_LIMIT+1:PAGE_SIZE} OFFSET(SELECT CASE WHEN ${all} THEN 0 ELSE(page-1)*${PAGE_SIZE} END FROM paging))detail),'[]'::jsonb) AS moves FROM selected CROSS JOIN paging LEFT JOIN stock_policy p ON p.company_id=${actor.companyId}::uuid AND p.stock_id=selected.stock_id`;
 if(!r)fail('notFound');if(all&&Number(r.count)>EXPORT_LIMIT)fail('limit');return {...r,balance:BigInt(r.balance),threshold:r.threshold===null?null:BigInt(r.threshold),count:Number(r.count),page:Number(r.page),pages:Number(r.pages),moves:r.moves.map(m=>({...m,delta:BigInt(m.delta),before:BigInt(m.before)}))};});
}

export async function listStock(actor:CompanyContext,q='',archived=false,status:StockFilter='ALL',all=false){
 if(q.length>100||/[\p{Cc}\p{Zl}\p{Zp}]/u.test(q)||!['ALL','LOW','OK','NONE'].includes(status))fail('invalid');
 return withCompany(actor,async tx=>{await requireRole(tx,'catalog.read');const limit=all?STOCK_LIST_EXPORT_LIMIT:STOCK_LIST_LIMIT;
 const rows=await tx.$queryRaw<(Omit<StockRow,'balance'|'threshold'|'status'>&{balance:string;threshold:string|null})[]>`
 WITH balances AS(SELECT s.item_id AS "itemId",i.name,i.code,s.unit,i.is_active AS active,p.threshold,coalesce((SELECT sum(delta) FROM stock_movement m WHERE m.company_id=s.company_id AND m.stock_id=s.id),0) AS balance,s.id
 FROM stock_item s JOIN item i ON i.company_id=s.company_id AND i.id=s.item_id LEFT JOIN stock_policy p ON p.company_id=s.company_id AND p.stock_id=s.id
 WHERE s.company_id=${actor.companyId}::uuid AND(${archived} OR i.is_active) AND position(lower(${q.trim()}) in lower(coalesce(i.code,'')||' '||i.name))>0)
 SELECT "itemId",name,code,unit,active,balance::text,threshold::text FROM balances WHERE ${status}='ALL' OR(active AND CASE WHEN threshold IS NULL THEN 'NONE' WHEN balance<=threshold THEN 'LOW' ELSE 'OK' END=${status}) ORDER BY lower(name),id LIMIT ${limit+1}`;
 if(all&&rows.length>limit)fail('listLimit');
 return {rows:rows.slice(0,limit).map(r=>{const balance=BigInt(r.balance),threshold=r.threshold===null?null:BigInt(r.threshold);return {...r,balance,threshold,status:stockStatus(balance,threshold,r.active)};}),truncated:rows.length>limit};});
}
export async function setStockThreshold(actor:CompanyContext,itemId:string,revision:number,input:string,confirmed:boolean){
 if(!confirmed)fail('confirm');if(!UUID.test(itemId)||!Number.isSafeInteger(revision)||revision<0||revision>=2147483647||typeof input!=='string')fail('invalid');
 const threshold=input.trim()===''?null:parseQuantity(input);if(threshold===null&&input.trim()!=='')fail('policyQuantity');
 try{return await withCompany(actor,async tx=>{await requireRole(tx,'catalog.manage');
 const [s]=await tx.$queryRaw<{id:string;unit:StockUnit;active:boolean}[]>`SELECT s.id,s.unit,i.is_active AS active FROM stock_item s JOIN item i ON i.company_id=s.company_id AND i.id=s.item_id WHERE s.company_id=${actor.companyId}::uuid AND s.item_id=${itemId}::uuid`;
 if(!s)fail('notFound');if(!s.active)fail('archived');if(s.unit==='UNIT'&&threshold!==null&&threshold%1000n!==0n)fail('policyQuantity');
 const [old]=await tx.$queryRaw<{id:string;revision:number;threshold:bigint|null}[]>`SELECT id,revision,threshold FROM stock_policy WHERE company_id=${actor.companyId}::uuid AND stock_id=${s.id}::uuid FOR UPDATE`;
 if((old?.revision??0)!==revision)fail('policyStale');if((old?.threshold??null)===threshold)fail('policyNoChange');
 if(old)await tx.$executeRaw`UPDATE stock_policy SET threshold=${threshold}::bigint,revision=revision+1 WHERE company_id=${actor.companyId}::uuid AND id=${old.id}::uuid`;
 else await tx.$executeRaw`INSERT INTO stock_policy(id,company_id,stock_id,threshold,created_by_id,updated_at) VALUES(${randomUUID()}::uuid,${actor.companyId}::uuid,${s.id}::uuid,${threshold}::bigint,${actor.userId}::uuid,clock_timestamp())`;
 return revision+1;});}catch(e){if(isConflict(e))return fail('policyStale');throw e;}
}
