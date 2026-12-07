/** Fictional untracked article; activation and physical movements are performed in the browser. */
import { closePrisma } from '@/platform/db';
import { saveItem } from '@/modules/taxes';
import { E2E_DB } from './db';
for(const key of ['DATABASE_URL','APP_DATABASE_URL'])if(new URL(process.env[key]??'').pathname!==`/${E2E_DB}`)throw new Error('Refusing non-E2E database');
process.env.APP_URL??=`http://127.0.0.1:${process.env.E2E_PORT??3100}`;
process.env.AUTH_SECRET??='e2e-stock-only-e2e-stock-only-e2e-stock-only';
process.env.ENCRYPTION_KEY??=Buffer.alloc(32,7).toString('base64');
const [userId,companyId]=process.argv.slice(2);if(![userId,companyId].every(v=>v&&/^[0-9a-f-]{36}$/.test(v)))throw new Error('Invalid fixture identifiers');
try{const itemId=await saveItem({userId:userId!,companyId:companyId!},{code:'STOCK123',name:'Matière exemple',description:'Article fictif pour suivi physique',unitPrice:'0',incomeAccountId:'',expenseAccountId:'',defaultTaxCodeId:''});process.stdout.write(JSON.stringify({itemId}));}finally{await closePrisma();}
