/** Fictional linked and unlinked time using the production services. */
import { closePrisma } from '@/platform/db';
import { createAccount,listAccounts } from '@/modules/ledger';
import { createTax,createTaxCode } from '@/modules/taxes';
import { createProject } from '@/modules/projects';
import { saveContact } from '@/modules/contacts';
import { createTimeEntry } from '@/modules/time';
import { E2E_DB } from './db';
for(const key of ['DATABASE_URL','APP_DATABASE_URL'])if(new URL(process.env[key]??'').pathname!==`/${E2E_DB}`)throw new Error('Refusing non-E2E database');
process.env.APP_URL??=`http://127.0.0.1:${process.env.E2E_PORT??3100}`;
process.env.AUTH_SECRET??='e2e-time-budget-only-e2e-time-budget-only';
process.env.ENCRYPTION_KEY??=Buffer.alloc(32,7).toString('base64');
const [userId,companyId]=process.argv.slice(2);if(![userId,companyId].every(v=>v&&/^[0-9a-f-]{36}$/.test(v)))throw new Error('Invalid fixture identifiers');
const actor={userId:userId!,companyId:companyId!};
try{
 const revenue=await createAccount(actor,{code:'PF120-REV',nameFr:'Services aperçu',nameEn:'Preview services',type:'REVENUE',subtype:'OPERATING_REVENUE'});
 const taxAccounts=(await listAccounts(actor)).filter(a=>a.type==='LIABILITY'&&a.subtype==='SALES_TAX'&&a.isActive);if(taxAccounts.length<2)throw new Error('Missing fixture tax accounts');
 const taxIds:string[]=[];for(const [i,[code,percent]] of [['PF120-GST','5'],['PF120-QST','9.975']].entries()){const payable=taxAccounts[i]!;taxIds.push(await createTax(actor,{code,nameFr:code,nameEn:code,percent,from:'2000-01-01',payableAccountId:payable.id,recoverableAccountId:''}));}
 const tax=await createTaxCode(actor,{code:'PF120-TAX',nameFr:'TPS et TVQ exemple',nameEn:'Example GST and QST',treatment:'STANDARD',taxIds});
 const customer=await saveContact(actor,{kind:'CUSTOMER',displayName:'Client exemple — aperçu horaire'});
 const project=await createProject(actor,{customerId:customer.id,code:'WEB120',name:'Services — projet de référence',description:''}),other=await createProject(actor,{code:'WEB120-X',name:'Autre projet exemple',description:''});
 const entries:string[]=[];let unreserved='';
 for(const [id,minutes,usage,date]of [[project,120,'BILLABLE','2026-03-01'],[project,30,'BILLABLE','2026-03-31'],[project,45,'NON_BILLABLE','2026-03-15'],[project,999,'BILLABLE','2026-02-28'],[null,999,'BILLABLE','2026-03-01'],[other,999,'BILLABLE','2026-03-01']] as const)
  {const entry=await createTimeEntry(actor,{projectId:id,project:'Services — projet de référence',date,minutes,usage,person:'Camille Exemple',task:'Services convenus',notes:'Note interne exemple'});if(id===project&&usage==='BILLABLE'&&date.startsWith('2026-03'))entries.push(entry);if(id===project&&date==='2026-02-28')unreserved=entry;}
 const rounding=await createProject(actor,{code:'WEB120-R',name:'Arrondi exemple',description:''});
 for(let i=0;i<2;i++)await createTimeEntry(actor,{projectId:rounding,project:'',date:'2026-03-01',minutes:1,usage:'BILLABLE',person:'PF120-PRIVATE',task:'PF120-PRIVATE',notes:''});
 process.stdout.write(JSON.stringify({project,rounding,entries,unreserved,account:revenue.id,tax}));
}finally{await closePrisma();}
