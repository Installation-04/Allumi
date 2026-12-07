import { notFound } from 'next/navigation';
import { getTranslations } from '@/platform/i18n/server';
import { getStock,stockCsv } from '@/modules/stock';
import { AppError } from '@/platform/errors';
import { loadCompany } from '../../../_lib';
export const dynamic='force-dynamic';
export async function GET(_request:Request,{params}:{params:Promise<{companyId:string;itemId:string}>}){const {actor,locale}=await loadCompany(params,'catalog.read'),{itemId}=await params,headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};try{const r=await getStock(actor,itemId,1,true);if(!r.stockId)notFound();return new Response('\uFEFF'+stockCsv(r,locale,await getTranslations('stock')),{headers:{...headers,'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="stock-movements.csv"'}});}catch(e){if(e instanceof AppError&&e.key==='stock.notFound')notFound();if(e instanceof AppError&&e.key==='stock.limit')return new Response((await getTranslations('stock'))('exportLimit'),{status:422,headers});throw e;}}
