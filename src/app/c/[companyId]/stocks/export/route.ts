import { getTranslations } from '@/platform/i18n/server';
import { stockFilters,stockListCsv,listStock } from '@/modules/stock';
import { AppError } from '@/platform/errors';
import { loadCompany } from '../../_lib';
export const dynamic='force-dynamic';
export async function GET(request:Request,{params}:{params:Promise<{companyId:string}>}){
 const {actor,locale}=await loadCompany(params,'catalog.read'),t=await getTranslations('stock'),headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
 const query=new URL(request.url).searchParams;let filters:ReturnType<typeof stockFilters>;
 try{filters=stockFilters(Object.fromEntries([...new Set(query.keys())].map(k=>[k,query.getAll(k).length===1?query.get(k)!:query.getAll(k)])));}catch{return new Response('Invalid stock filters',{status:400,headers});}
 try{const r=await listStock(actor,filters.q,filters.archived,filters.status,true);return new Response('\uFEFF'+stockListCsv(r.rows,filters,locale,t),{headers:{...headers,'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="stock-watchlist.csv"'}});}catch(e){if(e instanceof AppError&&e.key==='stock.listLimit')return new Response(t('listExportLimit'),{status:422,headers});throw e;}
}
