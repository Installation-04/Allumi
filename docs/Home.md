![Allumi — Votre comptabilité. Vos données.](images/allumi-banner.png)

# Allumi — Wiki

Allumi est un logiciel de comptabilité **open source** (MIT) et **auto-hébergeable** pour les PME et travailleurs autonomes du Québec et du Canada. Français par défaut, anglais disponible.

> **État : pré-alpha.** Comptabilité à partie double, factures et avoirs clients, encaissements et remboursements, achats et paiements fournisseurs, dépôts groupés, imports et rapprochements bancaires, rapports datés, rôles modulaires et administration serveur sont disponibles. Interface FR/EN, mobile, claire et sombre. Préversion réservée aux données fictives avant une version stable.

## Pour installer et exploiter
- [[Proxmox]] — tester dans une VM Ubuntu dédiée
- [[Client-Windows]] — installateur et mises à jour du client
- [[Application-mobile]] — ajout iOS depuis Safari
- [[Installation]] — installer sur un serveur Ubuntu en une commande
- [[Premier-demarrage]] — créer l'entreprise et l'administrateur (`/setup`)
- [[Authentification]] — connexion, sessions, vérification en deux étapes, rôles
- [[Configuration]] — toutes les variables d'environnement
- [[Sauvegardes]] — sauvegarder et restaurer (chiffré, hors site)
- [[Mise-a-jour]] — mettre à jour et revenir en arrière
- [[Versions-et-releases]] — numéros de version, tags et releases
- [[Securite-et-Loi-25]] — durcissement, vie privée, hébergement canadien
- [[Depannage]] — problèmes fréquents
- [[FAQ]]

## Pour utiliser l'application
- [[Migration-QuickBooks]] — listes Online/Desktop et balance de bascule rapprochée, avec aperçu et confirmation.

- [[Guide-utilisateur]] — parcours complet, du premier compte à la fermeture des périodes
- [[Appearance-and-language]] — English guide, light/dark/system themes
- [[Interface-et-navigation]] — tableau de bord, navigation et web mobile
- [[References-visuelles]] — captures de référence ordinateur et téléphone
- [[Fonctionnalites-et-limites]] — fonctions livrées, en revue et planifiées
- [[Plan-comptable]] — comptes, types, comptes système
- [[Journal-et-ecritures]] — écritures, contre-passation, balance de vérification
- [[Exercices-et-periodes]] — exercices, verrouillage, réouverture protégée
- [[Piste-d-audit]] — qui a fait quoi, quand

## Pour comprendre le projet
- [[Architecture]] — stack, modules, infrastructure
- [[Regles-comptables]] — les règles que le moteur comptable ne doit jamais enfreindre
- [[Schema-de-donnees]] — tables, contraintes, triggers de partie double, isolation par entreprise
- [[Plan-de-tests]] — comment le moteur comptable est testé (tests de propriétés inclus)
- [[Feuille-de-route]] — ce qui est prévu

## Pour contribuer
- [[Developpement-local]] — environnement de dev
- [[Developpement-cloud]] — développer en environnement cloud
- [[Publication-du-wiki]] — publier les pages et renouveler les captures
- Voir aussi `CONTRIBUTING.md` et `SECURITY.md` dans le dépôt.

## Avertissement
Allumi ne remplace pas un comptable. Vérifie les taux et règles de taxes auprès de Revenu Québec et de l'Agence du revenu du Canada.

Le répertoire clients et fournisseurs (lot 4.1 livré) est décrit dans [[Contacts]].

Taxes et produits/services : [[Taxes-et-catalogue]]. Consultation et import : [[Sources-fiscales-officielles]].

- [[Entreprise]]

- [[Utilisateurs-et-permissions]]
- [[Administration-serveur]]

- [[Regles-bancaires]] — conditions, aperçu, suggestions et confirmation explicite.

- [[Depots-bancaires]] — encaissements en attente, dépôt groupé et annulation contrôlée.

- [[Avoirs-disponibles-et-remboursements]] — avoir sur facture payée, remboursement comptabilisé et annulation.
- [[Affectation-des-avoirs-clients]] — régler une facture du même client avec un avoir disponible et conserver les désaffectations datées.
- [[Releve-de-compte-client]] — mouvements datés, CSV et impression complète.
- [[Releve-de-compte-fournisseur]] — historique fournisseur, CSV et impression complète.

- [[Remboursements-des-encaissements]] — remboursement du disponible reçu et annulation avec historique conservé.
- [[Encaissements-au-compte]] — fonds reçus sans facture, affectations partielles et retraits datés.
- [[Recherche-globale]] — données de l’entreprise, filtres et permissions.
- [[Credits-fournisseurs-disponibles]] — crédit conservé sur facture payée et disponible.
- [[Affectation-des-credits-fournisseurs]] — affectation aux factures du même fournisseur et retrait daté.
- [[Impression-des-achats]] — copies comptables privées et PDF navigateur.
- [[Recherche-des-paiements-fournisseurs]] — recherche, filtres et export CSV complet.
- [[Recherche-des-paiements-clients]] — client, numéro, référence, état et période.

- [[HTTPS-local]] — accès chiffré par IP, autorité privée et confiance Windows/iOS.

- [[Devis]] — propositions, finalisation, réponse, impression et conversion en facture brouillon.
- [[Envoi-des-devis]] — aperçu bilingue et envoi SMTP individuel confirmé, avec historique.

- [[Factures-recurrentes]] — calendrier, préparation contrôlée de brouillons et historique des échéances.
- [[Relances-clients]] — factures échues, aperçu bilingue et envoi SMTP manuel confirmé.

- [[Nouveautes-des-versions]] — changements de la version installée, historique et guides.

- [[Remboursements-fournisseurs]] — comptabiliser les remboursements reçus et les annuler.

- [[Export-des-remboursements-fournisseurs]] — CSV complet des résultats filtrés, sans notes privées.
- [[Impression-des-remboursements-fournisseurs]] — copie comptable et PDF navigateur, origines et annulation sans notes privées.

Rapports de taxes comparatifs : [[Comparaison-des-taxes]] — périodes mensuelles, trimestrielles, annuelles ou personnalisées, variations et contrôles séparés.

Recherche comptable : [[Recherche-comptable]] — comptes actifs/inactifs et écritures manuelles/d’ouverture, total exact et contre-passation, sans notes privées.

Comparaison fiscale : [[Comparaison-des-codes-fiscaux]] — codes existants et taux standards officiels, dates historiques et écarts par composante, en lecture seule.

Recherche bancaire : [[Recherche-bancaire]] — lignes CAD importées, montants signés, états et accès aux fiches.

Rapports dans la recherche : [[Recherche-des-rapports]] — retrouver les formulaires autorisés, sans dates ou montants fictifs.

Suggestions : [[Suggestions-de-recherche]] — résultats autorisés pendant la frappe dans l’en-tête, au clavier et au toucher.

- [[Budgets-annuels]] — objectifs par compte et comparaison au réel sur l’exercice complet.

- [[Duplication-des-budgets]] — reprendre les objectifs annuels après aperçu et contrôle des comptes inactifs.

- [[Import-CSV-des-budgets]] — créer un scénario après aperçu local et validation serveur du fichier.

- [[Budgets-mensuels]] — répartition exacte des objectifs annuels, comparaison par période fiscale et CSV.

- [[Duplication-des-budgets-mensuels]] — reprendre l’annuel et les répartitions après vérification des douze périodes.

- [[Import-CSV-des-budgets-mensuels]] — aperçu actuel/proposé, remplacement des seuls comptes listés et annuels conservés.

- [[Previsions-de-tresorerie]] — projection par échéances sur 7, 30, 60 ou 90 jours, hypothèses et exclusions explicites.

- [[Carnet-de-kilometrage]] — trajets professionnels/personnels partagés, filtres, totaux et CSV complet.

- [[Impression-du-kilometrage]] — copie complète des filtres, distances exactes et papier paysage.

- [[Contrats-et-signatures]] — conditions longues, tarif réutilisable, liens clients, consultation et signature déclarée.

- [[Suivi-des-contrats]] : filtres combinables, dates et disponibilité des liens.

- [[Duplication-des-contrats]] : préparer un nouveau brouillon depuis un contrat existant.

- [[Export-et-nettoyage-des-contrats]] : suivi CSV complet et suppression confirmée des brouillons.

- [[Dossier-de-preuve-des-documents]] : téléchargement JSON privé du contenu publié et de la signature déclarée, avec empreinte contrôlée et limites explicites.

- [[Choisir-un-client-pour-un-contrat]] : préremplissage facultatif du nom/courriel depuis les clients actifs, sous les droits Ventes/Contacts.

- [[Recherche-des-contrats]] : contrats et liens clients dans la recherche globale et les suggestions.

- [[Copie-imprimable-des-documents]] : copie HTML autonome, lecture hors ligne et impression en PDF.

- [[Acceptation-des-soumissions-signees]] : revue de la preuve, décision interne et référence d’audit.

- [[Copie-client-du-document-signe]] — téléchargement HTML après signature depuis le portail client.

- [[Carnet-de-temps]] — heures déclarées, facturables ou non, filtres et CSV.

- [[Impression-du-temps]] — copie complète filtrée et PDF navigateur.

- [[Projets-et-heures-liees]] — registre, client facultatif, archivage et heures liées par code stable.
- [[Contribution-financiere-des-projets]] — classement analytique confirmé, revenus/charges comptabilisés, CSV et impression par période.
- [[Classement-des-projets-depuis-le-journal]] — projet courant sur l’écriture, choix de destination et confirmation sans recopier le numéro.
- [[Budgets-des-projets]] — objectifs par période, réel à ce jour, écarts neutres et comparaisons CSV/imprimables.
- [[Objectifs-de-temps-des-projets]] — durées prévues/réalisées par usage, distinctes des montants.
- [[Tarif-et-valeur-indicative-des-heures]] — tarif de référence et estimation hors taxes des minutes facturables.
- [[Apercu-de-facture-des-heures]] — sélection explicite et aperçu fiscal sans création de facture.
- [[Brouillons-de-factures-depuis-les-heures]] — confirmation, réservations et suppression des brouillons.
- [[Heures-reservees-dans-le-carnet]] — état visible et actions adaptées sans révéler les factures.

- [[Factures-de-temps-et-projets]]

- [[Avoirs-des-factures-de-temps-et-projets]]

- [[Registre-physique-des-stocks]]
- [[Seuils-et-surveillance-des-stocks]]

- [[Apercu-de-commande-fournisseur]]

- [[Commandes-fournisseurs]]

[[Profils-operationnels]] : modèles ajustables Catalogue/Stocks et Acheteur pour les accès et invitations.

[[Receptions-de-commandes-fournisseurs]] : reçus/restants exacts, réceptions partielles et inverses liés au stock.
