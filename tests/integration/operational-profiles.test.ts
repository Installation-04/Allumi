import { beforeAll,afterAll,it,expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { changeMemberRole,inviteMember,operationalProfile,listMembers } from '@/modules/companies';
import { acceptInvitation,requireServerAccess } from '@/modules/auth';
import { getItem,saveItem } from '@/modules/taxes';
import { enableStock,recordStock,getStock } from '@/modules/stock';
import { savePurchaseOrder,preparePurchaseOrder } from '@/modules/purchases';
import { withCompany } from '@/platform/tenant';
import { owner,PASSWORD } from './helpers';
import { seedWorld,W } from './world';
let db:pg.Client;const admin={companyId:W.companyA,userId:W.userOwnerA},actor={companyId:W.companyA,userId:W.userReader};
beforeAll(async()=>{db=await owner();await seedWorld(db);});afterAll(async()=>{await db?.end();});
async function configure(profile:'catalogWriter'|'catalogReader'|'buyer'){
 const membership=(await listMembers(admin)).members.find(m=>m.userId===actor.userId)!;
 const p=operationalProfile(profile);await changeMemberRole(admin,membership.id,p.role,p.moduleAccess);return membership.id;
}
it('saves a catalogue-only profile through admin, preserves defaults and keeps financial writes forbidden',async()=>{
 const item=await saveItem(admin,{code:'PROFILE127',name:'Scoped item',description:'',unitPrice:'10',incomeAccountId:W.sales,expenseAccountId:W.expenses,defaultTaxCodeId:W.taxCodeStandard});
 await configure('catalogWriter');const original={...(await getItem(actor,item))!,description:''};
 await saveItem(actor,{...original,name:'Edited by catalogue operator'},item);
 expect(await getItem(admin,item)).toMatchObject({name:'Edited by catalogue operator',incomeAccountId:W.sales,expenseAccountId:W.expenses,defaultTaxCodeId:W.taxCodeStandard});
 await expect(saveItem(actor,{...original,incomeAccountId:''},item)).rejects.toMatchObject({key:'forbidden'});
 await expect(saveItem(actor,{...original,defaultTaxCodeId:''},item)).rejects.toMatchObject({key:'forbidden'});
 await expect(withCompany(actor,tx=>tx.item.updateMany({where:{id:item,companyId:W.companyA},data:{incomeAccountId:null}}))).rejects.toBeTruthy();
 expect(await withCompany(actor,tx=>tx.account.findMany({where:{companyId:W.companyA}}))).toEqual([]);
 await expect(withCompany(actor,tx=>tx.account.updateMany({where:{id:W.sales,companyId:W.companyA},data:{nameEn:'Forged'}}))).resolves.toMatchObject({count:0});
 await enableStock(actor,item,'KG',randomUUID(),true);await recordStock(actor,item,{requestKey:randomUUID(),date:'2026-03-01',kind:'RECEIPT',amount:'12.375',before:'0',reason:'Fictional operational stock'},true);expect((await getStock(actor,item)).balance).toBe(12375n);
 const membership=await configure('catalogReader');expect((await getStock(actor,item)).balance).toBe(12375n);
 await expect(recordStock(actor,item,{requestKey:randomUUID(),date:'2026-03-01',kind:'ISSUE',amount:'1',before:'12375',reason:'Refused viewer write'},true)).rejects.toMatchObject({key:'forbidden'});
 await changeMemberRole(admin,membership,'READ_ONLY',{...operationalProfile('catalogReader').moduleAccess,catalog:'write'});
 await expect(saveItem(actor,{...original,name:'Refused'},item)).rejects.toMatchObject({key:'forbidden'});
 await expect(requireServerAccess(actor.userId)).rejects.toMatchObject({key:'forbidden'});
});
it('accepts a catalogue-only invitation without gaining any financial or instance rights',async()=>{
 const p=operationalProfile('catalogWriter'),email='catalog-template127@example.test';
 const token=await inviteMember(admin,{email,...p});await acceptInvitation({token,email,displayName:'Catalogue example',password:PASSWORD},randomUUID());
 const member=(await listMembers(admin)).members.find(m=>m.user.email===email)!;
 expect(member).toMatchObject({role:'USER',moduleAccess:p.moduleAccess,user:{canManageServer:false,isInstanceAdmin:false}});
 const who={companyId:W.companyA,userId:member.userId};const id=await saveItem(who,{name:'Basic new product',code:'NEW127',description:'',unitPrice:'1.25',incomeAccountId:'',expenseAccountId:'',defaultTaxCodeId:''});expect((await getItem(who,id))?.name).toBe('Basic new product');
 expect(await withCompany(who,tx=>tx.journalEntry.findMany({where:{companyId:W.companyA}}))).toEqual([]);
});
it('keeps buyer support and rejects missing order, sales, tax and audit dependencies',async()=>{
 const id=randomUUID();await configure('buyer');await savePurchaseOrder(actor,id,0,{contactId:W.supplier,date:'2026-03-01',expectedDate:'',reference:'BUYER127',memo:'',lines:[{itemId:'',description:'Example',unit:'UNIT',quantity:'1',unitPrice:'10',taxCodeId:W.taxCodeStandard}]});expect((await preparePurchaseOrder(actor,id)).preview.totalCents).toBe('1150');
 const none=operationalProfile('catalogWriter').moduleAccess;
 for(const access of [{...none,purchases:'write'},{...none,sales:'write'},{...none,taxes:'read'},{...none,audit:'read'}])await expect(inviteMember(admin,{email:randomUUID()+'@example.test',role:'USER',moduleAccess:access})).rejects.toMatchObject({key:'members.dependencies'});
 await expect(inviteMember(actor,{email:'forged-admin@example.test',role:'OWNER'})).rejects.toMatchObject({key:'forbidden'});
});
