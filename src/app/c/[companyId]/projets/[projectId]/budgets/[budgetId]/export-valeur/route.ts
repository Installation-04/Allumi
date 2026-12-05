import { getTranslations } from '@/platform/i18n/server';
import { getProjectBudget,projectBudgetValueCsv } from '@/modules/projects';
import { AppError } from '@/platform/errors';
import { loadCompany } from '../../../../../_lib';
export const dynamic='force-dynamic';
export async function GET(_request:Request,{params}:{params:Promise<{companyId:string;projectId:string;budgetId:string}>}){
 const {actor,locale}=await loadCompany(params,'project.read'),{projectId,budgetId}=await params,headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
 try{const r=await getProjectBudget(actor,projectId,budgetId),t=await getTranslations('projectBudgetValue');return new Response('\uFEFF'+projectBudgetValueCsv(r,locale,t),{headers:{...headers,'Content-Type':'text/csv; charset=utf-8','Content-Disposition':`attachment; filename="project_time_value_${r.code}_${r.id}.csv"`}});}catch(e){if(e instanceof AppError&&e.key==='projectBudget.notFound')return new Response(null,{status:404,headers});throw e;}
}
