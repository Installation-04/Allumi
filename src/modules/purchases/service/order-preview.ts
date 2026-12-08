import 'server-only';
import { requireRole } from '@/modules/companies';
import { withCompany,type CompanyContext,type Tx } from '@/platform/tenant';
import { AppError } from '@/platform/errors';
import { quantity,type StockUnit } from '@/modules/stock';
import { parseQuantity } from '@/modules/stock/client';
import { orderPreviewSchema,orderAmounts,orderPriceCents,type OrderPreview } from '../domain/order-preview';
async function access(tx:Tx,buyer=false){for(const action of [buyer?'purchaseOrder.read':'ledger.read','contact.read','catalog.read','taxes.read'] as const)await requireRole(tx,action);}
export async function getOrderPreviewOptions(actor:CompanyContext,buyer=false){return withCompany(actor,async tx=>{await access(tx,buyer);
 const [r]=await tx.$queryRaw<{suppliers:{id:string;name:string}[];items:{id:string;name:string;code:string|null;unit:StockUnit|null}[];codes:{id:string;code:string}[]}[]>`SELECT
 coalesce((SELECT jsonb_agg(v) FROM(SELECT id,display_name AS name FROM contact WHERE company_id=${actor.companyId}::uuid AND is_active AND is_supplier AND anonymized_at IS NULL ORDER BY display_name,id LIMIT 501)v),'[]'::jsonb) AS suppliers,
 coalesce((SELECT jsonb_agg(v) FROM(SELECT i.id,i.name,i.code,s.unit FROM item i LEFT JOIN stock_item s ON s.company_id=i.company_id AND s.item_id=i.id WHERE i.company_id=${actor.companyId}::uuid AND i.is_active ORDER BY i.name,i.id LIMIT 501)v),'[]'::jsonb) AS items,
 coalesce((SELECT jsonb_agg(v) FROM(SELECT id,code FROM tax_code WHERE company_id=${actor.companyId}::uuid AND is_active ORDER BY code,id LIMIT 501)v),'[]'::jsonb) AS codes`;
 return {suppliers:r!.suppliers.slice(0,500),items:r!.items.slice(0,500),codes:r!.codes.slice(0,500),truncated:[r!.suppliers,r!.items,r!.codes].some(x=>x.length>500)};});}
type Code={id:string;code:string;taxes:{id:string;code:string;active:boolean;rate:string|null;count:number}[]};
export async function previewPurchaseOrder(actor:CompanyContext,input:unknown):Promise<OrderPreview>{
 const parsed=orderPreviewSchema.safeParse(input);if(!parsed.success)throw new AppError('orderPreview.invalid');const data=parsed.data;
 return withCompany(actor,tx=>calculateOrderPreview(tx,actor,data));
}
export async function calculateOrderPreview(tx:Tx,actor:CompanyContext,input:unknown,buyer=false):Promise<OrderPreview>{
 const parsed=orderPreviewSchema.safeParse(input);if(!parsed.success)throw new AppError('orderPreview.invalid');const data=parsed.data;await access(tx,buyer);
 // A single snapshot prevents mixed supplier, unit and effective-rate revisions. No row locks or writes.
 const [r]=await tx.$queryRaw<{company:string;currency:string;rounding:'PER_LINE'|'PER_DOCUMENT';supplier:{name:string;address:string[]}|null;items:{id:string;code:string|null;unit:StockUnit|null}[];codes:Code[]}[]>`
 WITH input AS(SELECT ${JSON.stringify(data)}::jsonb AS d)
 SELECT c.name AS company,c.currency,c.tax_rounding AS rounding,
 (SELECT jsonb_build_object('name',display_name,'address',jsonb_build_array(address_line1,address_line2,city,province,postal_code,country)) FROM contact WHERE company_id=c.id AND id=${data.contactId}::uuid AND is_active AND is_supplier AND anonymized_at IS NULL) AS supplier,
 coalesce((SELECT jsonb_agg(jsonb_build_object('id',i.id,'code',i.code,'unit',s.unit)) FROM item i LEFT JOIN stock_item s ON s.company_id=i.company_id AND s.item_id=i.id WHERE i.company_id=c.id AND i.is_active AND i.id::text IN(SELECT l->>'itemId' FROM input,jsonb_array_elements(d->'lines')l)),'[]'::jsonb) AS items,
 coalesce((SELECT jsonb_agg(jsonb_build_object('id',tc.id,'code',tc.code,'taxes',coalesce((SELECT jsonb_agg(jsonb_build_object('id',t.id,'code',t.code,'active',t.is_active,'rate',(SELECT min(rate)::text FROM tax_rate WHERE company_id=c.id AND tax_id=t.id AND effective_from<=${data.date}::date AND(effective_to IS NULL OR effective_to>=${data.date}::date)),'count',(SELECT count(*)::int FROM tax_rate WHERE company_id=c.id AND tax_id=t.id AND effective_from<=${data.date}::date AND(effective_to IS NULL OR effective_to>=${data.date}::date)))) FROM tax_code_component x JOIN tax t ON t.company_id=x.company_id AND t.id=x.tax_id WHERE x.company_id=c.id AND x.tax_code_id=tc.id),'[]'::jsonb))) FROM tax_code tc WHERE tc.company_id=c.id AND tc.is_active AND tc.id::text IN(SELECT l->>'taxCodeId' FROM input,jsonb_array_elements(d->'lines')l)),'[]'::jsonb) AS codes
 FROM company c WHERE c.id=${actor.companyId}::uuid`;
 if(!r?.supplier||r.currency!=='CAD')throw new AppError('orderPreview.reference');
 const lines=data.lines.map(l=>{const item=l.itemId?r.items.find(i=>i.id===l.itemId):null,code=r.codes.find(c=>c.id===l.taxCodeId);if(l.itemId&&!item||item?.unit&&item.unit!==l.unit||!code)throw new AppError('orderPreview.reference');
 if(code.taxes.some(t=>!t.active||t.count!==1||t.rate===null))throw new AppError('orderPreview.rate');return {...l,itemCode:item?.code??'',taxCode:code.code,quantity:quantity(parseQuantity(l.quantity)!),taxes:code.taxes.map(t=>({id:t.id,rate:t.rate!}))};});
 let totals:ReturnType<typeof orderAmounts>;try{totals=orderAmounts(lines,r.rounding);}catch{throw new AppError('orderPreview.amount');}
 const taxes=new Map(r.codes.flatMap(c=>c.taxes).map(t=>[t.id,t.code]));
 return {company:r.company,supplier:r.supplier.name,address:r.supplier.address.filter((s):s is string=>typeof s==='string'&&!!s),date:data.date,expectedDate:data.expectedDate,reference:data.reference,memo:data.memo,rounding:r.rounding,lines:lines.map((l,i)=>({description:l.description,itemCode:l.itemCode,unit:l.unit,quantity:l.quantity,unitPriceCents:orderPriceCents(l.unitPrice).toString(),amountCents:totals.amounts[i]!.toString(),taxCode:l.taxCode})),taxes:totals.taxes.map(t=>({code:taxes.get(t.id)!,rate:t.rate,amountCents:t.amountCents.toString()})).sort((a,b)=>a.code<b.code?-1:a.code>b.code?1:0),subtotalCents:totals.subtotalCents.toString(),taxCents:totals.taxCents.toString(),totalCents:totals.totalCents.toString()};
}

export async function previewBuyerOrder(actor:CompanyContext,input:unknown){return withCompany(actor,tx=>calculateOrderPreview(tx,actor,input,true));}
