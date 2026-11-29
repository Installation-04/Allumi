import { notFound } from 'next/navigation';
import { getProjectBudget } from '@/modules/projects';
import { AppError } from '@/platform/errors';
import { loadCompany } from '../../../_lib';
export async function loadProjectBudget(params:Promise<{companyId:string;projectId:string;budgetId:string}>,permission:'project.read'|'project.manage'='project.read'){
 const ctx=await loadCompany(params,permission),{projectId,budgetId}=await params;
 try{return {...ctx,budget:await getProjectBudget(ctx.actor,projectId,budgetId)};}catch(e){if(e instanceof AppError&&e.key==='projectBudget.notFound')notFound();throw e;}
}
