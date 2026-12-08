/** One canonical home per tool keeps global navigation distinct from contextual tabs. */
export const NAVIGATION_GROUPS = {
  depenses: ["commandes", "apercu-commande", "achats", "depenses", "credits-fournisseurs", "decaissements", "remboursements-fournisseurs"],
  ventes: ["devis", "contrats", "factures", "recurrences", "relances", "avoirs", "encaissements", "remboursements", "contacts", "catalogue"],
  banque: ["transactions", "depots", "rapprochement", "integrations"],
  comptabilite: ["comptes", "journal", "balance", "exercices"],
  tresorerie: ["flux-tresorerie", "previsions-tresorerie"],
  kilometrage: ["kilometrage"],
  projets: ["projets", "temps"],
  stocks: ["stocks"],
  rapports: ["budgets", "resultats", "bilan", "grand-livre", "releves-clients", "releves-fournisseurs", "age-clients", "age-fournisseurs", "sommaire-taxes"],
} as const;

export function matchesNavigationPath(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
