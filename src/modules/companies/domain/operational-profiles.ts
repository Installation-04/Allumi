import { MODULES, type Level, type Module } from './module-access';

export const OPERATIONAL_PROFILES = ['catalogWriter', 'catalogReader', 'buyer'] as const;
export type OperationalProfile = typeof OPERATIONAL_PROFILES[number];

/** Explicit company scopes: a form template never inherits financial role defaults. */
export function operationalProfile(profile: OperationalProfile) {
  const moduleAccess = Object.fromEntries(MODULES.map(module => [module, 'none'])) as Record<Module, Level>;
  switch (profile) {
    case 'catalogWriter': moduleAccess.catalog = 'write'; break;
    case 'catalogReader': moduleAccess.catalog = 'read'; break;
    case 'buyer':
      moduleAccess.purchases = 'write';
      moduleAccess.contacts = moduleAccess.catalog = moduleAccess.taxes = 'read';
      break;
    default: throw new RangeError('Unknown operational profile');
  }
  return { role: profile === 'catalogReader' ? 'READ_ONLY' as const : 'USER' as const, moduleAccess };
}
