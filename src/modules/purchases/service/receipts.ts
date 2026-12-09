import 'server-only';
import { randomUUID,createHash,createHmac,timingSafeEqual } from 'node:crypto';
import { withCompany,type CompanyContext,type Tx } from '@/platform/tenant';
import { env } from '@/platform/env';
import { AppError,isConflict } from '@/platform/errors';
import { requireRole } from '@/modules/companies';
import { UUID,parseQuantity,quantity,validDate,MAX_STOCK } from '@/modules/stock';
import { todayIso } from '@/modules/ledger';
import { canonicalJson } from '../domain/orders';
import { receiptInputSchema,RECEIPT_PAGE,RECEIPT_EXPORT_LIMIT,type ReceiptInput,type ReceiptLedger,type ReceiptLine,type ReceiptEntry,type ReceiptPreview } from '../domain/receipts';
function fail(key:string):never{throw new AppError('orderReceipts.'+key);}
async function access(tx:Tx,write=false){await requireRole(tx,write?'purchaseOrder.manage':'purchaseOrder.read');await requireRole(tx,write?'catalog.manage':'catalog.read');await requireRole(tx,'contact.read');await requireRole(tx,'taxes.read');}
async function state(tx:Tx,actor:CompanyContext,id:string,page=1,all=false):Promise<ReceiptLedger>{
 if(!UUID.test(id)||!Number.isSafeInteger(page)||page<1||page>1000000)fail('notFound');
 const [r]=await tx.$queryRaw<(Omit<ReceiptLedger,'count'|'page'|'pages'>&{count:string;page:string;pages:string})[]>`
 WITH target AS(SELECT * FROM purchase_order WHERE company_id=${actor.companyId}::uuid AND id=${id}::uuid),
 total AS(SELECT count(*) AS n FROM order_receipt WHERE company_id=${actor.companyId}::uuid AND order_id=${id}::uuid),
 paging AS(SELECT n,least(${page}::bigint,greatest(1,(n+${RECEIPT_PAGE-1})/${RECEIPT_PAGE})) AS page,greatest(1,(n+${RECEIPT_PAGE-1})/${RECEIPT_PAGE}) AS pages FROM total)
 SELECT o.id AS "orderId",o.number,o.status,o.revision,n::text AS "receiptCount",n::text AS count,page::text,pages::text,
 coalesce((SELECT jsonb_agg(jsonb_build_object('index',l.ordinal-1,'description',coalesce(o.snapshot->'lines'->(l.ordinal::int-1)->>'description',l.value->>'description'),'itemId',l.value->>'itemId','stockId',s.id,'unit',l.value->>'unit','stockUnit',s.unit,'active',coalesce(i.is_active,false),'ordered',(((l.value->>'quantity')::numeric*1000)::bigint)::text,'received',coalesce((SELECT sum(delta) FROM order_receipt WHERE company_id=o.company_id AND order_id=o.id AND line_index=l.ordinal-1),0)::text,'balance',coalesce((SELECT sum(delta) FROM stock_movement WHERE company_id=o.company_id AND stock_id=s.id),0)::text,'stockCount',(SELECT count(*)::text FROM stock_movement WHERE company_id=o.company_id AND stock_id=s.id),'latest',(SELECT to_char(max(work_date),'YYYY-MM-DD') FROM stock_movement WHERE company_id=o.company_id AND stock_id=s.id)) ORDER BY l.ordinal)
 FROM jsonb_array_elements(o.payload->'lines') WITH ORDINALITY l(value,ordinal) LEFT JOIN stock_item s ON s.company_id=o.company_id AND s.item_id=NULLIF(l.value->>'itemId','')::uuid LEFT JOIN item i ON i.company_id=o.company_id AND i.id=s.item_id),'[]') AS lines,
 coalesce((SELECT jsonb_agg(e ORDER BY e.created DESC,e.id DESC) FROM(SELECT r.id,r.line_index AS "lineIndex",r.kind,r.delta::text,to_char(r.work_date,'YYYY-MM-DD') AS date,r.balance_before::text AS before,r.received_before::text AS "receivedBefore",r.reason,r.reverses_id AS "reversesId",r.created_at AS created,EXISTS(SELECT 1 FROM order_receipt v WHERE v.company_id=r.company_id AND v.reverses_id=r.id) AS reversed FROM order_receipt r WHERE r.company_id=o.company_id AND r.order_id=o.id ORDER BY r.created_at DESC,r.id DESC LIMIT ${all?RECEIPT_EXPORT_LIMIT+1:RECEIPT_PAGE} OFFSET(SELECT CASE WHEN ${all} THEN 0 ELSE(page-1)*${RECEIPT_PAGE} END FROM paging))e),'[]') AS entries
 FROM target o CROSS JOIN paging`;
 if(!r)fail('notFound');if(BigInt(r.count)>BigInt(Number.MAX_SAFE_INTEGER)||(all&&BigInt(r.count)>BigInt(RECEIPT_EXPORT_LIMIT)))fail('limit');return {...r,count:Number(r.count),page:Number(r.page),pages:Number(r.pages)};
}
export async function getReceiptLedger(actor:CompanyContext,id:string,page=1,all=false){return withCompany(actor,async tx=>{await access(tx);return state(tx,actor,id,page,all);});}
async function original(tx:Tx,actor:CompanyContext,id:string,orderId:string){const [r]=await tx.$queryRaw<(ReceiptEntry&{createdById:string})[]>`SELECT id,created_by_id AS "createdById",line_index AS "lineIndex",kind,delta::text,to_char(work_date,'YYYY-MM-DD') AS date,reason,reverses_id AS "reversesId",EXISTS(SELECT 1 FROM order_receipt x WHERE x.company_id=r.company_id AND x.reverses_id=r.id) AS reversed FROM order_receipt r WHERE r.company_id=${actor.companyId}::uuid AND r.order_id=${orderId}::uuid AND r.id=${id}::uuid`;return r;}
function input(value:unknown):ReceiptInput{const p=receiptInputSchema.safeParse(value);if(!p.success)fail('invalid');return {...p.data,amount:p.data.kind==='RECEIPT'?quantity(parseQuantity(p.data.amount)!):'',reversesId:p.data.reversesId.toLowerCase()};}
async function preview(tx:Tx,actor:CompanyContext,r:ReceiptLedger,x:ReceiptInput):Promise<ReceiptPreview>{
 const l=r.lines[x.lineIndex];if(!l||!l.stockId||l.stockUnit!==l.unit||!l.active)fail('item');
 if(!['CONFIRMED','CANCELLED'].includes(r.status)||(x.kind==='RECEIPT'&&r.status!=='CONFIRMED'))fail('closed');
 let delta=parseQuantity(x.amount)??0n;
 if(x.kind==='REVERSAL'){const old=await original(tx,actor,x.reversesId,r.orderId);if(!old||old.lineIndex!==x.lineIndex||old.kind!=='RECEIPT'||old.reversed)fail('inverse');delta=-BigInt(old.delta);if(x.date<old.date)fail('date');}
 if(!validDate(x.date,todayIso(),l.latest))fail('date');const balance=BigInt(l.balance),received=BigInt(l.received),ordered=BigInt(l.ordered);
 if(delta===0n||(l.unit==='UNIT'&&delta%1000n!==0n)||received+delta<0n||received+delta>ordered)fail('quantity');if(balance+delta<0n||balance+delta>MAX_STOCK)fail('balance');
 return {number:r.number!,lineIndex:l.index,description:l.description,unit:l.unit,kind:x.kind,date:x.date,reason:x.reason,delta:delta.toString(),balance:l.balance,after:(balance+delta).toString(),received:l.received,receivedAfter:(received+delta).toString(),ordered:l.ordered};
}
const hash=(x:unknown)=>createHash('sha256').update(canonicalJson(x)).digest('hex');
const mac=(s:string)=>createHmac('sha256',env().AUTH_SECRET).update('allumi:order-receipt:v1:'+s).digest();
const fingerprint=(r:ReceiptLedger,l:ReceiptLine)=>hash({revision:r.revision,status:r.status,count:r.receiptCount,line:l});
export async function prepareReceipt(actor:CompanyContext,id:string,value:unknown){const x=input(value);return withCompany(actor,async tx=>{await access(tx,true);const r=await state(tx,actor,id),p=await preview(tx,actor,r,x),l=r.lines[x.lineIndex]!;const body=Buffer.from(JSON.stringify({userId:actor.userId,companyId:actor.companyId,orderId:id,requestKey:randomUUID(),input:x,hash:fingerprint(r,l),expires:Date.now()+1800000})).toString('base64url');return {preview:p,token:body+'.'+mac(body).toString('base64url')};});}
function review(actor:CompanyContext,id:string,token:string){try{
 if(typeof token!=='string'||token.length>16384)throw 0;const [body,sig,extra]=token.split('.');if(!body||!sig||extra!==undefined)throw 0;const actual=Buffer.from(sig,'base64url'),expected=mac(body);if(actual.length!==expected.length||!timingSafeEqual(actual,expected))throw 0;
 const p=JSON.parse(Buffer.from(body,'base64url').toString());if(p.userId!==actor.userId||p.companyId!==actor.companyId||p.orderId!==id||typeof p.requestKey!=='string'||!UUID.test(p.requestKey)||typeof p.hash!=='string'||!/^[0-9a-f]{64}$/.test(p.hash)||!Number.isSafeInteger(p.expires)||p.expires<Date.now()||p.expires>Date.now()+1800000)throw 0;
 return {requestKey:p.requestKey as string,hash:p.hash as string,input:input(p.input)};
 }catch{return fail('review');}}
export async function confirmReceipt(actor:CompanyContext,id:string,token:string,confirmed:boolean){
 if(!confirmed)fail('confirm');const v=review(actor,id,token),x=v.input;
 try{return await withCompany(actor,async tx=>{await access(tx,true);if(!UUID.test(id))fail('notFound');const locks=await tx.$queryRaw`SELECT id FROM purchase_order WHERE company_id=${actor.companyId}::uuid AND id=${id}::uuid FOR UPDATE`;if(!(locks as unknown[]).length)fail('notFound');
 const old=await original(tx,actor,v.requestKey,id);if(old){if(old.createdById===actor.userId&&old.lineIndex===x.lineIndex&&old.kind===x.kind&&old.date===x.date&&old.reason===x.reason&&old.reversesId===(x.reversesId||null)&&(x.kind==='REVERSAL'||old.delta===parseQuantity(x.amount)!.toString()))return old.id;fail('stale');}
 let r=await state(tx,actor,id),l=r.lines[x.lineIndex];if(!l?.stockId)fail('item');await tx.$queryRaw`SELECT s.id FROM stock_item s JOIN item i ON i.company_id=s.company_id AND i.id=s.item_id WHERE s.company_id=${actor.companyId}::uuid AND s.id=${l.stockId}::uuid FOR UPDATE OF s FOR SHARE OF i`;
 r=await state(tx,actor,id);l=r.lines[x.lineIndex]!;if(fingerprint(r,l)!==v.hash)fail('stale');const p=await preview(tx,actor,r,x);
 await tx.$executeRaw`INSERT INTO order_receipt(id,company_id,order_id,line_index,stock_id,kind,delta,work_date,balance_before,received_before,reason,reverses_id,created_by_id) VALUES(${v.requestKey}::uuid,${actor.companyId}::uuid,${id}::uuid,${x.lineIndex},${l.stockId}::uuid,${x.kind},${BigInt(p.delta)},${x.date}::date,${BigInt(l.balance)},${BigInt(l.received)},${x.reason},${x.reversesId||null}::uuid,${actor.userId}::uuid)`;return v.requestKey;
 });}catch(e){if(isConflict(e))fail('stale');throw e;}
}
