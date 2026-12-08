import { NAVIGATION_GROUPS, matchesNavigationPath } from "@/app/c/[companyId]/navigation-groups";
import { describe, expect, it } from "vitest";
import { canAccessArea, canAccessRoute, ROUTE_ACCESS, visibleAreaRoutes } from "@/app/c/[companyId]/navigation-access";
import { AREAS } from "@/app/c/[companyId]/sections";
import type { AccessContext } from "@/modules/companies";

describe("company navigation authorization", () => {
  it("offers official tax sources with Taxes read access independently of Accounting",()=>{
    expect(canAccessRoute({role:"USER",moduleAccess:{taxes:"read",accounting:"none"}},"sources-fiscales")).toBe(true);
    expect(canAccessRoute({role:"USER",moduleAccess:{taxes:"none",accounting:"read"}},"sources-fiscales")).toBe(false);
  });
  it("allows company search for directory-only members without granting financial routes",()=>{
    const member:AccessContext={role:"USER",moduleAccess:{contacts:"read",sales:"none",accounting:"none",catalog:"none"}};
    expect(canAccessRoute(member,"recherche")).toBe(true);expect(canAccessRoute(member,"factures")).toBe(false);expect(canAccessRoute(member,"journal")).toBe(false);
  });
  it("requires accounting and contacts, but not sales, for supplier statements", () => {
    expect(canAccessRoute({role:"READ_ONLY",moduleAccess:{sales:"none"}},"releves-fournisseurs")).toBe(true);
    for (const moduleAccess of [{accounting:"none"},{contacts:"none"}] as const) {
      const member:AccessContext={role:"READ_ONLY",moduleAccess};
      expect(canAccessRoute(member,"releves-fournisseurs")).toBe(false);
      expect(visibleAreaRoutes(member,"rapports")).not.toContain("releves-fournisseurs");
    }
  });
  it("does not expose administrator shortcuts to accountants or readers", () => {
    for (const role of ["ACCOUNTANT", "READ_ONLY", "USER"] as const) {
      expect(visibleAreaRoutes({ role }, "banque")).toContain("transactions");
      expect(visibleAreaRoutes({ role }, "banque")).not.toContain("integrations");
      expect(canAccessRoute({ role }, "utilisateurs")).toBe(false);
    }
    expect(visibleAreaRoutes({ role: "OWNER" }, "banque")).toContain("integrations");
  });

  it("keeps a directory-only member out of financial activity hubs", () => {
    const member: AccessContext = { role: "USER", moduleAccess: { contacts: "read", catalog: "none", sales: "none", accounting: "none", taxes: "none", audit: "none" } };
    expect(visibleAreaRoutes(member, "depenses")).toEqual(["contacts"]);
    expect(canAccessArea(member, "depenses")).toBe(true);
    for (const area of ["ventes", "banque", "rapports", "comptabilite", "tresorerie", "taxes"] as const) expect(canAccessArea(member, area), area).toBe(false);
    expect(canAccessRoute(member, "contacts")).toBe(true);
    expect(canAccessRoute(member, "entreprise")).toBe(true);
  });

  it("requires both sales and accounting for receivables aging", () => {
    const member: AccessContext = { role: "READ_ONLY", moduleAccess: { sales: "none" } };
    expect(visibleAreaRoutes(member, "rapports")).toContain("bilan");
    expect(canAccessRoute(member,"age-fournisseurs")).toBe(true);
    expect(canAccessRoute({...member,moduleAccess:{accounting:"none"}},"age-fournisseurs")).toBe(false);
    expect(visibleAreaRoutes(member, "rapports")).not.toContain("age-clients");
    expect(canAccessRoute({ ...member, moduleAccess: { accounting: "none" } }, "age-clients")).toBe(false);
    expect(canAccessRoute({ role: "READ_ONLY" }, "age-clients")).toBe(true);
  });

  it("requires accounting and tax access for the tax summary",()=>{
    expect(canAccessRoute({role:"READ_ONLY"},"sommaire-taxes")).toBe(true);
    for(const moduleAccess of [{accounting:"none",taxes:"read"},{accounting:"read",taxes:"none"}])expect(canAccessRoute({role:"READ_ONLY",moduleAccess},"sommaire-taxes")).toBe(false);
  });

  it("keeps cash movement reporting under accounting access only",()=>{
    expect(canAccessRoute({role:"READ_ONLY",moduleAccess:{contacts:"none",sales:"none",taxes:"none"}},"flux-tresorerie")).toBe(true);
    expect(canAccessRoute({role:"READ_ONLY",moduleAccess:{accounting:"none"}},"flux-tresorerie")).toBe(false);
    expect(visibleAreaRoutes({role:"READ_ONLY"},"tresorerie")).toContain("flux-tresorerie");
  });
  it("requires an explicit policy for each current shortcut and rejects unknown routes", () => {
    for (const area of Object.values(AREAS)) for (const route of area.links) expect(Object.hasOwn(ROUTE_ACCESS, route), route).toBe(true);
    expect(canAccessRoute({ role: "OWNER" }, "future-unregistered-page")).toBe(false);
    expect(canAccessRoute({ role: "OWNER" }, "constructor")).toBe(false);
  });
});


describe("contextual navigation", () => {
  it("assigns each tool to only one parent and an explicit permission policy", () => {
    const routes = Object.values(NAVIGATION_GROUPS).flat();
    expect(new Set(routes).size).toBe(routes.length);
    for (const route of routes) expect(Object.hasOwn(ROUTE_ACCESS, route)).toBe(true);
  });
  it("retains the active tab on child pages without matching a route prefix", () => {
    expect(matchesNavigationPath("/c/acme/factures/validees/123", "/c/acme/factures")).toBe(true);
    expect(matchesNavigationPath("/c/acme/factures", "/c/acme/factures")).toBe(true);
    expect(matchesNavigationPath("/c/acme/factures-autres", "/c/acme/factures")).toBe(false);
    expect(matchesNavigationPath("/c/other/factures", "/c/acme/factures")).toBe(false);
  });
});

it("requires sales and accounting, but not Contacts, for customer payment histories",()=>{
 for(const route of ["encaissements","remboursements"]){
  expect(canAccessRoute({role:"READ_ONLY",moduleAccess:{contacts:"none"}},route)).toBe(true);
  for(const moduleAccess of [{sales:"none"},{accounting:"none"}] as const)expect(canAccessRoute({role:"READ_ONLY",moduleAccess},route)).toBe(false);
 }
});

it('offers physical inventory to Catalogue-only members without financial permissions',()=>{
 const member:AccessContext={role:'USER',moduleAccess:{catalog:'write',sales:'none',accounting:'none',taxes:'none',contacts:'none'}};expect(canAccessArea(member,'stocks')).toBe(true);expect(canAccessRoute(member,'stocks')).toBe(true);expect(canAccessRoute(member,'journal')).toBe(false);expect(canAccessArea({...member,moduleAccess:{catalog:'none'}},'stocks')).toBe(false);
});

it('requires all four read modules for the non-financial supplier order preview',()=>{
 const moduleAccess={accounting:'read',contacts:'read',catalog:'read',taxes:'read',sales:'none'} as const;const member:AccessContext={role:'READ_ONLY',moduleAccess};expect(canAccessRoute(member,'apercu-commande')).toBe(true);
 for(const key of ['accounting','contacts','catalog','taxes'] as const){const hidden={...member,moduleAccess:{...moduleAccess,[key]:'none' as const}};expect(canAccessRoute(hidden,'apercu-commande')).toBe(false);expect(visibleAreaRoutes(hidden,'depenses')).not.toContain('apercu-commande');}
});
