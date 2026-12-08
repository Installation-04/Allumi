/** Product areas and real shortcuts; planned capabilities are described separately in the hub. */
export const AREAS = {
  ventes: { icon: "contacts", links: ["devis", "contrats", "factures", "recurrences", "relances", "avoirs", "encaissements", "remboursements", "age-clients", "contacts", "catalogue", "stocks", "journal"] },
  depenses: { icon: "journal", links: ["commandes", "apercu-commande", "achats", "depenses", "credits-fournisseurs", "decaissements", "remboursements-fournisseurs", "contacts", "catalogue", "stocks", "journal"] },
  banque: { icon: "accounts", links: ["integrations", "transactions", "depots", "rapprochement", "comptes", "journal"] },
  tresorerie: { icon: "trial", links: ["flux-tresorerie", "previsions-tresorerie", "balance", "journal"] },
  rapports: { icon: "trial", links: ["budgets", "resultats", "bilan", "grand-livre", "releves-clients", "releves-fournisseurs", "age-clients", "age-fournisseurs", "sommaire-taxes", "flux-tresorerie", "balance"] },
  taxes: { icon: "fiscal", links: ["taxes", "sources-fiscales", "sommaire-taxes", "comptes"] },
  comptabilite: { icon: "accounts", links: ["comptes", "journal", "grand-livre", "balance", "resultats", "bilan", "exercices"] },
  stocks: { icon: "accounts", links: ["stocks", "catalogue"] },
  projets: { icon: "overview", links: ["projets", "temps"] },
  paie: { icon: "contacts", links: [] },
  kilometrage: { icon: "arrow", links: ["kilometrage"] },
  applications: { icon: "overview", links: [] },
} as const;
export type Area = keyof typeof AREAS;
