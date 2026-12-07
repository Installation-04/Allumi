# Factures de temps et projets

Depuis alpha.121, valider une facture issue de [[Brouillons-de-factures-depuis-les-heures]] rattache automatiquement son écriture originale au projet de provenance. Le brouillon ne contribue pas au réalisé comptable; la validation crée le journal équilibré et son affectation dans la même transaction.

## Valider puis consulter

1. Révise le brouillon et les taxes. Le message de réservation explique le rattachement automatique.
2. Avec **Ventes et Comptabilité en écriture**, ouvre **Valider la facture**, choisis la date comptable et confirme.
3. Ouvre le projet puis **Contribution comptabilisée** : le revenu hors taxes apparaît à la date du journal. Les créances et taxes restent dans leurs comptes habituels.
4. Dans [[Budgets-des-projets]], un scénario couvrant cette date inclut ce revenu dans le réalisé classé. Les objectifs du scénario ne changent pas.

Le projet doit être **actif au moment de la validation**. S’il a été archivé depuis le brouillon, la validation est refusée : aucune facture validée, écriture, affectation, consommation de numéro ou mutation partielle n’est conservée. Réactive le projet depuis [[Projets-et-heures-liees]], recharge et réessaie après révision. Les autres refus comptables, périodes et références continuent de s’appliquer.

La validation exige déjà Comptabilité écriture; ce lot ne donne aucun droit supplémentaire à un membre Ventes seul. Le volet de validation est masqué sans droit comptable. La lecture des rapports exige Comptabilité lecture. Le message du brouillon ne révèle aucun identifiant de projet caché.

## Réessais, reclassement et annulation

Une double validation ne crée ni seconde facture, écriture ou affectation. L’affectation commence à la révision un et est auditée avec le membre qui valide.

Le classement manuel de [[Classement-des-projets-depuis-le-journal]] reste possible avec les droits requis. Un réessai de validation ne rétablit pas le projet initial après un reclassement ou détachement explicite. Les rapports de projet reflètent le classement **courant**, pas une photographie historique.

L’annulation habituelle crée une contre-passation immuable. Les rapports de [[Contribution-financiere-des-projets]] héritent du classement de l’écriture originale à la date de contre-passation. Un rapport incluant les deux dates présente donc un revenu net nul; un rapport limité à la date initiale garde le revenu initial. Une annulation ne libère pas les [[Heures-reservees-dans-le-carnet]].

## Périmètre et mise à jour

Seules les nouvelles transitions de brouillon vers facture validée provenant d’heures sont concernées. Les factures ordinaires ne sont pas classées automatiquement. Les anciennes factures déjà validées ne sont pas reprises; utilise le classement manuel pour celles-ci. Aucun coût des heures, engagement, répartition entre plusieurs projets ou marge complète n’est calculé.

La migration `20261206010000_time_invoice_project_posting` ajoute une fonction déclenchée uniquement par la transition et un trigger. Elle vérifie le tenant, les droits Ventes/Comptabilité, le lien exact facture-journal et le projet confirmé dans la provenance; l’affectation conserve ses gardes et son audit. Aucun accès direct à la fonction pour le rôle applicatif ou PUBLIC, aucune extension des politiques de table, table/colonne/dépendance/configuration supplémentaire. Aucun rattrapage de données à la migration.

La [[Mise-a-jour]] habituelle applique la migration. Windows reste un client; publier la version ne modifie pas ton serveur automatiquement. Les essais Chromium automatisés sont distincts des essais physiques Windows, Safari/iOS et Proxmox.

## Références visuelles

![Contribution du projet après validation](https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/facture-temps-projet-desktop.png)

<img src="https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/facture-temps-projet-mobile.png" alt="Contribution après validation sur mobile" width="412">

![Project contribution in English and dark theme](https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/facture-temps-projet-en-dark-desktop.png)

<img src="https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/facture-temps-projet-en-dark-mobile.png" alt="Project contribution on mobile in English" width="412">

Captures réelles de données fictives : deux heures et demie à 100 CAD donnent 250 CAD de revenu hors taxes après validation.

[[Avoirs-des-factures-de-temps-et-projets]] : les nouveaux avoirs de factures issues du temps reprennent le classement courant source à leur validation puis gardent leur propre classement. Projet archivé : refus atomique; source détachée : pas de projet automatique. Les autres avoirs restent à classer manuellement.
