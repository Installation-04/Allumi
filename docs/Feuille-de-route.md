# Feuille de route

| Phase | Contenu | État |
|---|---|---|
| 0 | Infrastructure Docker, scripts, wiki | Fait |
| 1 | Architecture finale, schéma de base de données, plan de tests ([[Architecture]], [[Schema-de-donnees]], [[Plan-de-tests]]) | Fait |
| 2 | Squelette : auth, i18n, `/api/health`, `/setup`, build Docker ([[Premier-demarrage]], [[Authentification]]) | Fait |
| 3 | Moteur comptable : plan comptable, journal, périodes, audit ([[Plan-comptable]], [[Journal-et-ecritures]], [[Exercices-et-periodes]], [[Piste-d-audit]]) | Fait (PR #2 intégrée) |
| 4 | Contacts, taxes (moteur de calcul), factures, paiements, dépenses, pièces jointes | Contacts, taxes/catalogue et brouillons disponibles; validation des factures disponible; brouillons d’avoirs disponibles; validation, affectation et annulation des avoirs disponibles; avoirs disponibles sur factures payées et remboursements comptabilisés ([[Avoirs-disponibles-et-remboursements]]) |
| 5 | Banque (CSV/OFX), rapprochement | Import des transactions Stripe et PayPal ([[Integrations]]) et des relevés CSV et OFX ([[Import-de-releves]]) disponibles; appariement aux écritures, enregistrement d’une ligne et virements entre comptes disponibles ([[Appariement-bancaire]]); rapprochement de fin de période disponible ([[Rapprochement-bancaire]]); règles avec aperçu et confirmation explicite disponibles ([[Regles-bancaires]]); dépôts groupés des fonds non déposés disponibles ([[Depots-bancaires]]) |
| 6 | Rapports (dont le sommaire TPS/TVQ), exports CSV/PDF | État des résultats et bilan ([[Etats-financiers]]), grand livre avec filtre par contact ([[Grand-livre]], [[Grand-livre-par-contact]]) et âge des comptes clients ([[Age-des-comptes]]) avec export CSV disponibles; âge des comptes fournisseurs également disponible ([[Age-des-comptes-fournisseurs]]); sommaire des taxes comptabilisées avec contrôle et CSV disponible ([[Sommaire-des-taxes]]); comparaison des résultats disponible ([[Comparaison-des-resultats]]) et des bilans ([[Comparaison-des-bilans]]); relevés de compte client et fournisseur datés, CSV et impression complète disponibles ([[Releve-de-compte-client]], [[Releve-de-compte-fournisseur]]); suivi de trésorerie comptabilisée disponible ([[Suivi-de-tresorerie]]); impression/PDF navigateur des états et comparatifs disponible ([[Impression-des-etats-financiers]]); formulaires/dépôt des déclarations et génération PDF serveur à faire |
| 7 | Version bêta publique | À faire |

## Idées pour plus tard
Stockage S3, API publique, paie, inventaire, multidevise, import depuis d'autres logiciels (formats ouverts), application mobile native (le web adaptatif est une priorité actuelle).

Les priorités changent selon les contributions : ouvre une discussion.

## Reprise du mandat et priorité interface

Codex reprend le mandat de développement décrit dans `CLAUDE_CODE_PROMPT.md`. Les règles de [[Architecture]], [[Regles-comptables]] et `CLAUDE.md` restent le contrat technique. Le travail continue par module, avec tests, documentation bilingue dans l’interface, changelog et revue par PR.

Avant les fonctionnalités de phase 4 :

1. **Web mobile** : PR #5, parcours tactile et saisie adaptative validés; intégrée à `main`.
2. **Espace comptable** : PR #6 intégrée à `main`; refonte de l’interface, navigation latérale sur ordinateur, navigation inférieure sur téléphone, palette verte et neutre, tableau de bord alimenté par le grand livre. Voir [[Interface-et-navigation]]. Cette refonte conserve les contrôles et permissions du moteur existant.

La référence produit est l’ergonomie familière d’un logiciel de comptabilité en ligne comme QuickBooks Online. Allumi conserve une identité, des composants, des icônes et des textes originaux.

## Phase 4 — ordre de livraison

| Lot | Résultat utilisable | Dépendances et critères spécifiques |
|---|---|---|
| 4.1 Contacts | Clients et fournisseurs : liste, recherche, création, modification, archivage | Isolation par entreprise, permissions, audit; pas de suppression de contacts référencés |
| 4.2 Taxes et catalogue | TPS/TVQ, taux datés, codes de taxe, produits et services | Calcul en cents/Decimal; arrondis, dates d’effet, exonérations et tests de propriétés avant facturation |
| 4.3 Ventes | Brouillons de factures, validation, avoirs | Contacts et taxes; écritures via `ledger` seulement, pièces validées immuables, numérotation et contre-passation |
| 4.4 Achats | Factures fournisseurs, crédits et dépenses | Même contrat de calcul, validation comptable et audit que les ventes |
| 4.5 Paiements | Encaissements, décaissements, affectations et dépôts | Factures et achats; affectations partielles, trop-perçus, annulations, fonds non déposés |
| 4.6 Pièces jointes | Ajout et consultation sur les pièces | Stockage abstrait, validation de taille/type, contrôle d’accès et chemins sûrs |

Chaque lot doit livrer un parcours réel complet sur ordinateur et téléphone. Pas de boutons factices ni de montants de démonstration dans les écrans de production. La validation comprend lint, types, tests métier et d’isolation, parcours navigateur, documentation et CI Docker verte.

Les phases 5 (imports et rapprochement), 6 (rapports et exports) et 7 (bêta) suivent ces lots. Les invitations, permissions modulaires et la récupération de mot de passe sont disponibles. Avant la bêta, compléter les essais d’administration multi-entreprise sur appareils physiques et Safari iOS. Le schéma existant ne constitue pas à lui seul une fonctionnalité livrée.

Lot 4.1 : implémentation intégrée à `main`, guide [[Contacts]].

Lot 4.2 : taxes configurables, moteur de calcul exact et catalogue, guide [[Taxes-et-catalogue]].

Lot 4.3a : brouillons de factures disponibles, guide [[Brouillons-de-factures]]. Validation comptable et numérotation définitive disponibles : [[Validation-des-factures]]. Brouillons d’avoirs disponibles : [[Brouillons-d-avoirs]]. Validation et annulation des avoirs disponibles : [[Validation-des-avoirs]]. Encaissements de factures disponibles : [[Encaissements]]. Envoi manuel SMTP des factures validées disponible : [[Envoi-des-factures]].

Annulation des factures validées disponible avec contre-passation et historique conservé : [[Annulation-des-factures]].


Lot 4.5 : encaissements sur facture et [[Encaissements-au-compte]] disponibles, avec affectations partielles sur plusieurs factures du même client et désaffectations datées. Dépôts groupés disponibles : [[Depots-bancaires]]. Remboursements liés aux avoirs disponibles : [[Avoirs-disponibles-et-remboursements]]. Paiements fournisseurs disponibles : [[Factures-fournisseurs]]. Ces parcours comptabilisent les fonds reçus ou envoyés séparément; ils ne transmettent aucun ordre bancaire.

Budgets annuels par exercice et compte, comparaison au réel et CSV disponibles : [[Budgets-annuels]]. La répartition sur douze périodes fiscales et le rapport mensuel sont disponibles : [[Budgets-mensuels]]. La [[Duplication-des-budgets-mensuels]] reprend aussi les répartitions définies selon les douze périodes vérifiées. L’[[Import-CSV-des-budgets-mensuels]] remplace les répartitions des comptes listés après aperçu, en conservant les annuels et les autres comptes. La [[Previsions-de-tresorerie]] propose une lecture sur 7/30/60/90 jours des échéances ouvertes avec exclusions explicites; les hypothèses de délai clients/fournisseurs de 0/7/14/30 jours sont disponibles, avec comparaison et exports. Les [[Configurations-de-prevision]] conservent les réglages d’horizon/délais sans montants. Les copies comptables annuelles/mensuelles avec période conservée sont disponibles : [[Impression-des-budgets]]. Les scénarios de montants et autres mouvements manuels restent à faire.

[[Duplication-des-budgets]] : reprise des objectifs vers un scénario/exercice de la même entreprise, aperçu, exclusions explicites des comptes inactifs et refus des aperçus périmés. Aucune écriture financière.

[[Import-CSV-des-budgets]] : objectifs annuels importés dans un nouveau scénario depuis un CSV UTF-8 français/anglais, aperçu local, confirmation, comptes locaux actifs et création atomique auditée. Aucun budget existant écrasé ni mouvement financier importé.


[[Migration-QuickBooks]] : reprise CSV des listes Online/Desktop et balance de bascule avec ajustements des comptes ordinaires. Les contrôles clients/fournisseurs/taxes doivent déjà être rapprochés via les parcours natifs; reprise automatique des postes ouverts, historique et fichiers natifs restent hors périmètre.


Des modèles CSV/TSV vierges des cinq types de lots, dans les deux langues et trois séparateurs, complètent la préparation de [[Migration-QuickBooks]]. Ils ne contiennent aucune donnée d’entreprise et ne créent aucun import lors du téléchargement.

## Carnet manuel de kilométrage

Le [[Carnet-de-kilometrage]] remplace la rubrique de prévision : saisie partagée, usages professionnel/personnel, précision au mètre, historique audité, filtres et CSV. Les trajets ne créent pas d’écriture. Le GPS, les itinéraires, indemnités et déductions automatiques restent à définir; la paie reste non livrée.

Disponible : copie dédiée [[Impression-du-kilometrage]] du carnet partagé, complète jusqu’à 1 000 trajets, avec les mêmes filtres, totaux et droits. PDF dans le navigateur; GPS, indemnités et paie restent hors de ce lot.

Disponible : [[Contrats-et-signatures]] avec conditions longues et tarif variable, partage privé et suivi d’ouverture, signature déclarée avec preuve figée. Les intégrations de signature qualifiée, l’identité vérifiée et les signatures dessinées ne font pas partie de cette livraison.

Disponible : [[Suivi-des-contrats]] avec filtres par type/étape/disponibilité, dates et contrôles d’envoi liés à l’état de la source. Aucun suivi automatique de lecture du courriel ni signature supplémentaire.

Disponible : [[Duplication-des-contrats]] en nouveau brouillon indépendant après revue; aucun lien privé, signature ou envoi repris, aucune synchronisation automatique avec l’original.

Disponible : [[Export-et-nettoyage-des-contrats]], CSV complet jusqu’à 5 000 résultats filtrés sans données de lien/preuve, et suppression confirmée des seuls brouillons avec audit et révision. Aucun document publié supprimé ni mouvement financier.

Disponible : [[Dossier-de-preuve-des-documents]], contenu publié et informations de signature déclarées en JSON privé, vérification de l’empreinte du contenu et conservation après expiration/révocation. Aucun scellement numérique du fichier ni contrôle d’identité.

Disponible : [[Choisir-un-client-pour-un-contrat]], recherche privée de clients actifs et sélection du nom/courriel pour revue, avec Ventes écriture et Contacts lecture. Saisie manuelle conservée et aucune synchronisation permanente avec le répertoire.

Disponible : [[Recherche-des-contrats]], recherche globale par titre/client/référence complète, étapes de consultation/signature, date de création à Toronto et suggestions internes. Ventes lecture, sans contenu ni donnée de lien et sans montant financier associé aux copies.

Copie imprimable des contrats et partages publiés : téléchargement HTML autonome, lecture hors ligne et impression PDF via le navigateur, contenu et signature déclarée, contrôle d’intégrité et permissions Ventes. Voir [[Copie-imprimable-des-documents]].

Revue des soumissions signées : acceptation interne confirmée, contrôle d’intégrité et de révision, audit lié à la preuve, permissions Ventes modulaires. Conversion en facture et identité du signataire restent distinctes. Voir [[Acceptation-des-soumissions-signees]].

[[Copie-client-du-document-signe]] : contrat ou soumission signé téléchargeable en HTML autonome depuis un lien actif, sous contrôle d’intégrité. Aucun compte employé, nouvelle consultation ou mouvement financier; PDF via navigateur et identité déclarative.

[[Carnet-de-temps]] : saisie manuelle partagée, libellés de projet/intervenant, durées exactes en minutes, suivi facturable/non facturable, révisions/audit et CSV complet. Le registre facultatif et les heures liées sont disponibles dans [[Projets-et-heures-liees]]; tarifs, facturation, paie et rentabilité restent distincts.

[[Impression-du-temps]] : copie filtrée complète jusqu’à 1 000 saisies, toutes pages et notes internes incluses, durées exactes, papier paysage clair et PDF navigateur. Les données sont relues à l’ouverture, sous Comptabilité lecture.

[[Projets-et-heures-liees]] : code stable unique, client facultatif sous Contacts lecture, archivage/réactivation, rattachement explicite des heures et noms historiques conservés; Comptabilité modulaire, révisions/audit et aucune opération financière automatique.

[[Budgets-des-projets]] : scénarios de revenus/charges par période fixe, comparaison au réel classé jusqu’à aujourd’hui, objectifs facultatifs et écarts neutres. CSV et impression de synthèse disponibles; coûts des heures, engagements et marge complète restent distincts.

[[Objectifs-de-temps-des-projets]] : objectifs facturables/non facturables facultatifs sur les scénarios de projet, réalisé des saisies explicitement liées à leur date jusqu’à aujourd’hui, écarts h:mm et exports/impression de synthèse. Comptabilité lecture/écriture, révision partagée et aucun coût horaire ou mouvement financier automatique.

[[Tarif-et-valeur-indicative-des-heures]] : tarif horaire facultatif du scénario, valeur hors taxes des minutes facturables liées et écarts entre montants arrondis. Révision partagée, Comptabilité lecture/écriture, CSV privé et impression; sans statut de facturation ni création de facture ou écriture.

[[Apercu-de-facture-des-heures]] : sélection explicite de 1 à 100 saisies facturables liées, tarif confirmé, compte de revenu et code fiscal, puis aperçu exact selon le moteur Ventes. Révisions et droits modulaires vérifiés, sans notes internes ni création de facture ou réservation; aucun statut d’heures non facturées.

Depuis alpha.119, [[Brouillons-de-factures-depuis-les-heures]] crée un brouillon après confirmation de l’aperçu, avec réservation atomique des saisies et ligne figée. La suppression du brouillon libère les heures et conserve l’historique; validation et annulation les gardent réservées. Ventes et Comptabilité écriture requis pour créer/supprimer; aucune écriture avant validation.

[[Heures-reservees-dans-le-carnet]] affiche la réservation dans le carnet et la fiche, même sans Ventes. La fiche masque les commandes indisponibles et une action périmée reçoit un refus explicite. Aucune donnée de facture supplémentaire; CSV/impression et totaux de durées conservés.

[[Factures-de-temps-et-projets]] : les nouvelles validations de factures issues du temps classent leur écriture au projet de provenance actif, avec Ventes et Comptabilité écriture; les contre-passations héritent du classement courant. Aucun rattrapage des anciennes factures ni extension des droits.

[[Avoirs-des-factures-de-temps-et-projets]] : les nouveaux avoirs de factures issues du temps reprennent le classement courant source à leur validation puis gardent leur propre classement. Projet archivé : refus atomique; source détachée : pas de projet automatique. Les autres avoirs restent à classer manuellement.

[[Registre-physique-des-stocks]] : suivi facultatif des quantités par article, unité fixe, entrées/sorties motivées et inverses immuables, stock négatif refusé, pagination et CSV complet borné. Droits Catalogue; aucune valorisation, comptabilisation ou déduction automatique depuis les factures.

[[Seuils-et-surveillance-des-stocks]] : seuil minimal facultatif par article actif suivi, aperçu/confirmation et audit/révision, filtre des quantités au niveau ou sous le seuil et CSV courant borné. Vide et zéro distincts; sans notifications, commandes ni valorisation.

[[Apercu-de-commande-fournisseur]] : proposition privée en CAD, jusqu’à 50 lignes, prix d’achat explicites et taxes effectives exactes, impression/CSV marqués non enregistrés/non envoyés. Lectures Comptabilité/Contacts/Catalogue/Taxes requises; aucune commande persistante, réception ou écriture créée.

[[Commandes-fournisseurs]] : brouillons persistants, confirmation après aperçu signé, numéro PO et document figé, annulation/abandon motivés, copies imprimables/CSV et permissions commerciales indépendantes. Réception, réservation, conversion en facture et valorisation restent distinctes.

[[Profils-operationnels]] : modèles ajustables des accès/invitations Catalogue/Stocks et Acheteur, avec Catalogue autonome et plafond lecture seule. Aucune réception physique ou droit serveur n’en découle.

[[Receptions-de-commandes-fournisseurs]] : réceptions physiques explicites et partielles, corrections liées, copies complètes FR/EN et gardes de quantités/dates/droits. La conversion en facture, la valorisation et le coût des ventes restent séparés.
