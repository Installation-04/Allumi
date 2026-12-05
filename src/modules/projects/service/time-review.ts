import 'server-only';
import { createHash, createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { env } from '@/platform/env';
import { AppError } from '@/platform/errors';
import type { CompanyContext } from '@/platform/tenant';
import { projectInvoicePreviewInput, type ProjectInvoicePreviewInput } from '../domain/time-invoice';
export const reviewHash = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const signature = (body: string) => createHmac('sha256', env().AUTH_SECRET).update('allumi:project-time-invoice:v1:'+body).digest();
export function signTimeReview(actor: CompanyContext, projectId: string, input: ProjectInvoicePreviewInput, hash: string) {
 const body = Buffer.from(JSON.stringify({ userId: actor.userId, companyId: actor.companyId, projectId, input: { ...input, hourlyRateCents: input.hourlyRateCents.toString() }, hash, key: randomUUID(), expires: Date.now()+30*60*1000 })).toString('base64url');
 return body+'.'+signature(body).toString('base64url');
}
export function readTimeReview(actor: CompanyContext, projectId: string, token: string) {
 try {
  if(typeof token!=='string'||token.length>40000)throw 0;
  const [body,mac,extra]=token.split('.');if(!body||!mac||extra!==undefined)throw 0;
  const received=Buffer.from(mac,'base64url'),expected=signature(body);if(received.length!==expected.length||!timingSafeEqual(received,expected))throw 0;
  const p=JSON.parse(Buffer.from(body,'base64url').toString());
  if(p.userId!==actor.userId||p.companyId!==actor.companyId||p.projectId!==projectId||!Number.isSafeInteger(p.expires)||p.expires<Date.now()||p.expires>Date.now()+30*60*1000||typeof p.hash!=='string'||!/^[0-9a-f]{64}$/.test(p.hash)||typeof p.key!=='string'||!/^[0-9a-f-]{36}$/.test(p.key)||!/^\d{1,15}$/.test(p.input?.hourlyRateCents))throw 0;
  const input=projectInvoicePreviewInput.parse({...p.input,hourlyRateCents:BigInt(p.input.hourlyRateCents)});
  return {input,key:p.key as string,hash:p.hash as string};
 }catch{throw new AppError('projectInvoice.review');}
}
