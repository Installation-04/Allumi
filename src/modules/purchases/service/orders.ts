import 'server-only';
import { createHash,createHmac,timingSafeEqual } from 'node:crypto';
import { withCompany,type CompanyContext,type Tx } from '@/platform/tenant';
import { env } from '@/platform/env';
import { AppError,isConflict } from '@/platform/errors';
import { requireRole } from '@/modules/companies';
import { UUID } from '@/modules/stock';
import { calculateOrderPreview } from './order-preview';
import { canonicalOrder,canonicalJson,ORDER_STATUSES,type PurchaseOrder,type OrderStatus } from '../domain/orders';
const fail=(key:string):never=>{throw new AppError('purchaseOrders.'+key);};
export async function requireOrderAccess(tx:Tx,write=false){await requireRole(tx,write?'purchaseOrder.manage':'purchaseOrder.read');for(const a of ['contact.read','catalog.read','taxes.read'] as const)await requireRole(tx,a);}
export async function readOrder(tx:Tx,actor:CompanyContext,id:string,lock=false):Promise<PurchaseOrder>{
 if(!UUID.test(id))return fail('notFound');
 const rows=lock?await tx.$queryRaw<PurchaseOrder[]>`SELECT id,revision,status,payload,snapshot,number,reason,updated_at::text AS "updatedAt",(SELECT display_name FROM contact c WHERE c.company_id=purchase_order.company_id AND c.id=purchase_order.contact_id) AS supplier FROM purchase_order WHERE company_id=${actor.companyId}::uuid AND id=${id}::uuid FOR UPDATE`:await tx.$queryRaw<PurchaseOrder[]>`SELECT id,revision,status,payload,snapshot,number,reason,updated_at::text AS "updatedAt",(SELECT display_name FROM contact c WHERE c.company_id=purchase_order.company_id AND c.id=purchase_order.contact_id) AS supplier FROM purchase_order WHERE company_id=${actor.companyId}::uuid AND id=${id}::uuid`;
 if(!rows[0])return fail('notFound');return rows[0];
}
export async function getPurchaseOrder(actor:CompanyContext,id:string){return withCompany(actor,async tx=>{await requireOrderAccess(tx);return readOrder(tx,actor,id);});}
export async function listPurchaseOrders(actor:CompanyContext,q='',status='DRAFT'){
 if(q.trim().length>100||/[\p{Cc}\p{Zl}\p{Zp}]/u.test(q)||!['ALL',...ORDER_STATUSES].includes(status))return fail('invalid');
 return withCompany(actor,async tx=>{await requireOrderAccess(tx);const rows=await tx.$queryRaw<{id:string;revision:number;number:string|null;status:OrderStatus;supplier:string;reference:string;date:string;updatedAt:string}[]>`SELECT o.id,o.revision,o.number,o.status,coalesce(o.snapshot->>'supplier',c.display_name) AS supplier,o.payload->>'reference' AS reference,o.payload->>'date' AS date,o.updated_at::text AS "updatedAt" FROM purchase_order o JOIN contact c ON c.company_id=o.company_id AND c.id=o.contact_id WHERE o.company_id=${actor.companyId}::uuid AND(${status}='ALL' OR o.status=${status}) AND position(lower(${q.trim()}) in lower(coalesce(o.number,'')||' '||coalesce(o.snapshot->>'supplier',c.display_name)||' '||(o.payload->>'reference')))>0 ORDER BY o.updated_at DESC,o.id DESC LIMIT 201`;return {rows:rows.slice(0,200),truncated:rows.length>200};});
}
export async function savePurchaseOrder(actor:CompanyContext,id:string,revision:number,input:unknown){
 if(!UUID.test(id)||!Number.isSafeInteger(revision)||revision<0||revision>=2147483647)return fail('invalid');
 let data:ReturnType<typeof canonicalOrder>;try{data=canonicalOrder(input);}catch{return fail('invalid');}
 try{return await withCompany(actor,async tx=>{await requireOrderAccess(tx,true);
 if(revision===0){const [existing]=await tx.$queryRaw<PurchaseOrder[]>`SELECT id,revision,status,payload FROM purchase_order WHERE company_id=${actor.companyId}::uuid AND id=${id}::uuid FOR UPDATE`;if(existing){if(existing.status==='DRAFT'&&existing.revision===1&&canonicalJson(existing.payload)===canonicalJson(data))return id;return fail('stale');}await calculateOrderPreview(tx,actor,data,true);const n=await tx.$executeRaw`INSERT INTO purchase_order(id,company_id,contact_id,payload,created_by_id,updated_at) VALUES(${id}::uuid,${actor.companyId}::uuid,${data.contactId}::uuid,${JSON.stringify(data)}::jsonb,${actor.userId}::uuid,clock_timestamp()) ON CONFLICT(id) DO NOTHING`;if(n===1)return id;const old=await readOrder(tx,actor,id,true);if(old.status==='DRAFT'&&old.revision===1&&canonicalJson(old.payload)===canonicalJson(data))return id;return fail('stale');}
 const old=await readOrder(tx,actor,id,true);if(old.status!=='DRAFT')return fail('closed');if(old.revision!==revision)return fail('stale');if(canonicalJson(old.payload)===canonicalJson(data))return id;await calculateOrderPreview(tx,actor,data,true);
 await tx.$executeRaw`UPDATE purchase_order SET contact_id=${data.contactId}::uuid,payload=${JSON.stringify(data)}::jsonb,revision=revision+1 WHERE company_id=${actor.companyId}::uuid AND id=${id}::uuid`;return id;
 });}catch(e){if(isConflict(e))return fail('stale');throw e;}
}
const hash=(p:unknown)=>createHash('sha256').update(canonicalJson(p)).digest('hex');
const mac=(body:string)=>createHmac('sha256',env().AUTH_SECRET).update('allumi:purchase-order:v1:'+body).digest();
function readReview(actor:CompanyContext,id:string,token:string){try{
 if(typeof token!=='string'||token.length>4096)throw 0;const [body,sig,extra]=token.split('.');if(!body||!sig||extra!==undefined)throw 0;const received=Buffer.from(sig,'base64url'),expected=mac(body);if(received.length!==expected.length||!timingSafeEqual(received,expected))throw 0;
 const p=JSON.parse(Buffer.from(body,'base64url').toString());if(p.userId!==actor.userId||p.companyId!==actor.companyId||p.id!==id||!Number.isSafeInteger(p.revision)||p.revision<1||typeof p.hash!=='string'||!/^[0-9a-f]{64}$/.test(p.hash)||!Number.isSafeInteger(p.expires)||p.expires<Date.now()||p.expires>Date.now()+1800000)throw 0;return p as {revision:number;hash:string};
 }catch{return fail('review');}}
export async function preparePurchaseOrder(actor:CompanyContext,id:string){return withCompany(actor,async tx=>{await requireOrderAccess(tx);const old=await readOrder(tx,actor,id);if(old.status!=='DRAFT')return fail('closed');const preview=await calculateOrderPreview(tx,actor,old.payload,true),current=await readOrder(tx,actor,id);if(current.revision!==old.revision||current.status!=='DRAFT')return fail('stale');const body=Buffer.from(JSON.stringify({userId:actor.userId,companyId:actor.companyId,id,revision:old.revision,hash:hash(preview),expires:Date.now()+1800000})).toString('base64url');return {preview,token:body+'.'+mac(body).toString('base64url')};});}
export async function confirmPurchaseOrder(actor:CompanyContext,id:string,token:string,confirmed:boolean){
 if(!confirmed)return fail('confirm');const review=readReview(actor,id,token);
 return withCompany(actor,async tx=>{await requireOrderAccess(tx,true);const old=await readOrder(tx,actor,id,true);
 if(old.status==='CONFIRMED'&&old.revision===review.revision+1&&hash(old.snapshot)===review.hash)return id;
 if(old.status!=='DRAFT')return fail('closed');if(old.revision!==review.revision)return fail('stale');const preview=await calculateOrderPreview(tx,actor,old.payload,true);if(hash(preview)!==review.hash)return fail('changed');
 const [saved]=await tx.$queryRaw<{snapshot:unknown}[]>`UPDATE purchase_order SET status='CONFIRMED',revision=revision+1 WHERE company_id=${actor.companyId}::uuid AND id=${id}::uuid RETURNING snapshot`;
 if(!saved||hash(saved.snapshot)!==review.hash)return fail('changed');return id;
 });
}
export async function closePurchaseOrder(actor:CompanyContext,id:string,revision:number,reason:string,confirmed:boolean){
 if(!confirmed)return fail('confirm');if(!Number.isSafeInteger(revision)||revision<1||revision>=2147483647||typeof reason!=='string'||!reason.trim()||reason.trim().length>500||/[\p{Cc}\p{Zl}\p{Zp}]/u.test(reason))return fail('invalid');reason=reason.trim();
 return withCompany(actor,async tx=>{await requireOrderAccess(tx,true);const old=await readOrder(tx,actor,id,true);if(old.revision===revision+1&&['CANCELLED','DISCARDED'].includes(old.status)&&old.reason===reason)return id;if(old.status!=='DRAFT'&&old.status!=='CONFIRMED')return fail('closed');if(old.revision!==revision)return fail('stale');const status=old.status==='DRAFT'?'DISCARDED':'CANCELLED';await tx.$executeRaw`UPDATE purchase_order SET status=${status},reason=${reason},revision=revision+1 WHERE company_id=${actor.companyId}::uuid AND id=${id}::uuid`;return id;});
}
