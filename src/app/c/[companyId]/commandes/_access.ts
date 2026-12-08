import { notFound } from 'next/navigation';
import { can } from '@/modules/companies';
import { loadCompany } from '../_lib';
export async function orderCompany(params:Promise<{companyId:string}>,write=false){const result=await loadCompany(params,write?'purchaseOrder.manage':'purchaseOrder.read');if(['contact.read','catalog.read','taxes.read'].some(a=>!can(result.company,a as 'contact.read'|'catalog.read'|'taxes.read')))notFound();return result;}
