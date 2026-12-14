/** Fictional confirmed order and tracked material for linked receipt verification. */
import pg from 'pg';
import { hash } from '@node-rs/argon2';
import { randomUUID } from 'node:crypto';
import { closePrisma } from '@/platform/db';
import { saveContact } from '@/modules/contacts';
import { listAccounts } from '@/modules/ledger';
import { createTax,createTaxCode,saveItem } from '@/modules/taxes';
import { enableStock } from '@/modules/stock';
import { savePurchaseOrder,preparePurchaseOrder,confirmPurchaseOrder } from '@/modules/purchases';
import { E2E_DB } from './db';
for(const key of ['DATABASE_URL','APP_DATABASE_URL'])if(new URL(process.env[key]??'').pathname!==`/${E2E_DB}`)throw new Error('Refusing non-E2E database');
process.env.APP_URL??=`http://127.0.0.1:${process.env.E2E_PORT??3100}`;process.env.AUTH_SECRET??='e2e-order-preview-only-e2e-order-preview-only';process.env.ENCRYPTION_KEY??=Buffer.alloc(32,7).toString('base64');
const [userId,companyId]=process.argv.slice(2);if(![userId,companyId].every(v=>v&&/^[0-9a-f-]{36}$/.test(v)))throw new Error('Invalid fixture identifiers');const actor={userId:userId!,companyId:companyId!};
try{
 const supplier=await saveContact(actor,{kind:'SUPPLIER',displayName:'Fournitures Exemple — réception',addressLine1:'129 rue Exemple',city:'Québec',province:'QC',notes:'RECEIPT129-PRIVATE-NOTES',email:'private-receipt129@example.test'});
 const allAccounts=await listAccounts(actor);const accounts=allAccounts.filter(a=>a.type==='LIABILITY'&&a.subtype==='SALES_TAX'&&a.isActive);const recoverable=allAccounts.filter(a=>a.type==='ASSET'&&a.subtype==='SALES_TAX'&&a.isActive);if(accounts.length<2||recoverable.length<2)throw new Error('Missing tax accounts');
 const taxes:string[]=[];for(const [i,[code,percent]]of [['RECEIPT129-GST','5'],['RECEIPT129-QST','9.975']].entries())taxes.push(await createTax(actor,{code,nameFr:code,nameEn:code,percent,from:'2000-01-01',payableAccountId:accounts[i]!.id,recoverableAccountId:recoverable[i]!.id}));
 const code=await createTaxCode(actor,{code:'RECEIPT129-TAX',nameFr:'TPS et TVQ exemple',nameEn:'Example GST and QST',treatment:'STANDARD',taxIds:taxes});
 const item=await saveItem(actor,{code:'RECEIPT129',name:'Matière exemple',description:'Article fictif',unitPrice:'999',incomeAccountId:allAccounts.find(a=>a.type==='REVENUE'&&a.isActive)?.id??'',expenseAccountId:allAccounts.find(a=>a.type==='EXPENSE'&&a.isActive)?.id??'',defaultTaxCodeId:code});await enableStock(actor,item,'KG',randomUUID(),true);const db=new pg.Client({connectionString:process.env.DATABASE_URL});await db.connect();let buyer='';try{buyer=randomUUID();await db.query("INSERT INTO app_user(id,email,display_name,updated_at) VALUES($1,'buyer-receipt129@example.test','Réception exemple',now())",[buyer]);await db.query('INSERT INTO user_credential(user_id,password_hash,password_changed_at,updated_at) VALUES($1,$2,now(),now())',[buyer,await hash('une phrase de passe très longue 2026')]);await db.query("INSERT INTO membership(id,company_id,user_id,role,updated_at) VALUES(gen_random_uuid(),$1,$2,'USER',now())",[companyId,buyer]);}finally{await db.end();}const order=randomUUID();await savePurchaseOrder(actor,order,0,{contactId:supplier.id,date:'2026-03-01',expectedDate:'',reference:'RECEPTION-EXEMPLE',memo:'',lines:[{itemId:item,description:'Matière de réception exemple',unit:'KG',quantity:'12.375',unitPrice:'10',taxCodeId:code}]});await confirmPurchaseOrder(actor,order,(await preparePurchaseOrder(actor,order)).token,true);process.stdout.write(JSON.stringify({supplier:supplier.id,item,code,buyer,order}));
}finally{await closePrisma();}
