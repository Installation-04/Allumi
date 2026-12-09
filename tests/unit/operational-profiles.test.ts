import { describe,expect,it } from 'vitest';
import { OPERATIONAL_PROFILES,operationalProfile } from '@/modules/companies/client';
import { MODULES,can } from '@/modules/companies';
import { canAccessRoute } from '@/app/c/[companyId]/navigation-access';

describe('operational company permission templates',()=>{
 it('never inherits financial defaults or grants company administration',()=>{
  for(const name of OPERATIONAL_PROFILES){
   const profile=operationalProfile(name);
   expect(Object.keys(profile.moduleAccess).sort()).toEqual([...MODULES].sort());
   for(const key of ['accounting','sales','audit'] as const)expect(profile.moduleAccess[key]).toBe('none');
   for(const action of ['ledger.read','entry.post','company.manage','members.manage','integration.manage','migration.manage'] as const)expect(can(profile,action),name+':'+action).toBe(false);
  }
 });
 it('offers catalogue and stock routes with a genuine read-only ceiling',()=>{
  for(const name of ['catalogWriter','catalogReader'] as const){const profile=operationalProfile(name);expect(canAccessRoute(profile,'stocks')).toBe(true);expect(canAccessRoute(profile,'catalogue')).toBe(true);expect(canAccessRoute(profile,'commandes')).toBe(false);expect(canAccessRoute(profile,'taxes')).toBe(false);expect(can(profile,'catalog.manage')).toBe(name==='catalogWriter');}
  const reader=operationalProfile('catalogReader');reader.moduleAccess.catalog='write';expect(can(reader,'catalog.manage')).toBe(false);
 });
 it('offers buyer dependencies without financial routes and returns isolated editable values',()=>{
  const a=operationalProfile('buyer');expect(canAccessRoute(a,'commandes')).toBe(true);expect(can(a,'catalog.manage')).toBe(false);a.moduleAccess.accounting='write';expect(operationalProfile('buyer').moduleAccess.accounting).toBe('none');
 });
});
