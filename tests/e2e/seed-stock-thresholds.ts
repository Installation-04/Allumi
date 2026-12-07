/** Fictional tracked article with exact opening quantity, created through application services. */
import { closePrisma } from '@/platform/db';
import { randomUUID } from 'node:crypto';
import { enableStock,recordStock } from '@/modules/stock';
import { saveItem } from '@/modules/taxes';
import { E2E_DB } from './db';
for(const key of ['DATABASE_URL','APP_DATABASE_URL'])if(new URL(process.env[key]??'').pathname!==`/${E2E_DB}`)throw new Error('Refusing non-E2E database');
process.env.APP_URL??=`http://127.0.0.1:${process.env.E2E_PORT??3100}`;
process.env.AUTH_SECRET??='e2e-stock-only-e2e-stock-only-e2e-stock-only';
process.env.ENCRYPTION_KEY??=Buffer.alloc(32,7).toString('base64');
const [userId,companyId]=process.argv.slice(2);if(![userId,companyId].every(v=>v&&/^[0-9a-f-]{36}$/.test(v)))throw new Error('Invalid fixture identifiers');
try{const itemId=await saveItem({userId:userId!,companyId:companyId!},{code:'STOCK124',name:'Matière exemple',description:'Article fictif pour suivi physique',unitPrice:'0',incomeAccountId:'',expenseAccountId:'',defaultTaxCodeId:''});await enableStock({userId:userId!,companyId:companyId!},itemId,'KG',randomUUID(),true);await recordStock({userId:userId!,companyId:companyId!},itemId,{requestKey:randomUUID(),date:'2017-03-01',kind:'RECEIPT',amount:'12.375',before:'0',reason:'Ouverture fictive pour seuil'},true);process.stdout.write(JSON.stringify({itemId}));}finally{await closePrisma();}
