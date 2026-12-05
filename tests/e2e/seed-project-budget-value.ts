/** Fictional linked and unlinked time using the production services. */
import { closePrisma } from '@/platform/db';
import { createProject } from '@/modules/projects';
import { createTimeEntry } from '@/modules/time';
import { E2E_DB } from './db';
for(const key of ['DATABASE_URL','APP_DATABASE_URL'])if(new URL(process.env[key]??'').pathname!==`/${E2E_DB}`)throw new Error('Refusing non-E2E database');
process.env.APP_URL??=`http://127.0.0.1:${process.env.E2E_PORT??3100}`;
process.env.AUTH_SECRET??='e2e-time-budget-only-e2e-time-budget-only';
process.env.ENCRYPTION_KEY??=Buffer.alloc(32,7).toString('base64');
const [userId,companyId]=process.argv.slice(2);if(![userId,companyId].every(v=>v&&/^[0-9a-f-]{36}$/.test(v)))throw new Error('Invalid fixture identifiers');
const actor={userId:userId!,companyId:companyId!};
try{
 const project=await createProject(actor,{code:'WEB117',name:'Services — projet de référence',description:''}),other=await createProject(actor,{code:'WEB117-X',name:'Autre projet exemple',description:''});
 for(const [id,minutes,usage,date]of [[project,120,'BILLABLE','2019-03-01'],[project,30,'BILLABLE','2019-03-31'],[project,45,'NON_BILLABLE','2019-03-15'],[project,999,'BILLABLE','2019-02-28'],[null,999,'BILLABLE','2019-03-01'],[other,999,'BILLABLE','2019-03-01']] as const)
  await createTimeEntry(actor,{projectId:id,project:'Services — projet de référence',date,minutes,usage,person:'PF117-PRIVATE-PERSON',task:'PF117-PRIVATE-TASK',notes:'PF117-PRIVATE-NOTES'});
 const rounding=await createProject(actor,{code:'WEB117-R',name:'Arrondi exemple',description:''});
 for(let i=0;i<2;i++)await createTimeEntry(actor,{projectId:rounding,project:'',date:'2019-03-01',minutes:1,usage:'BILLABLE',person:'PF117-PRIVATE',task:'PF117-PRIVATE',notes:''});
 process.stdout.write(JSON.stringify({project,rounding}));
}finally{await closePrisma();}
