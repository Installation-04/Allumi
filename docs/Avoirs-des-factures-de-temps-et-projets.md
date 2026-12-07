# Avoirs des factures de temps et projets

Depuis alpha.122, valider un nouvel avoir lié à une facture issue du temps reprend le **classement courant de l’écriture de la facture**, lorsque celui-ci désigne un projet actif. L’écriture de l’avoir reçoit sa propre affectation initiale, dans la même transaction que sa validation. Aucun effet comptable ne vient du brouillon.

## Créer et vérifier un avoir partiel

1. Depuis la facture validée, choisis **Préparer un avoir** et indique la date, le motif et le montant hors taxes à corriger.
2. Révise les taxes et ouvre **Valider l’avoir**. La notice explique la reprise du classement.
3. Avec Ventes et Comptabilité en écriture, choisis une date comptable et confirme le traitement : affectation à la facture ou avoir disponible. Les deux traitements ont le même effet dans les revenus du projet.
4. Ouvre **Contribution comptabilisée** et le scénario de [[Budgets-des-projets]] couvrant cette date. Exemple fictif : une facture de 250 CAD et un avoir partiel de 50 CAD donnent 200 CAD de revenus hors taxes.

Les soldes clients, taxes, limites de crédit et périodes conservent leurs contrôles habituels. Une réduction de revenu n’est pas un remboursement bancaire; voir les parcours de remboursement pour cette opération distincte.

## Quel projet est repris ?

Le projet repris est celui du classement courant de la facture au moment de sa vérification à la validation de l’avoir. Si la facture a été reclassée depuis sa création, ce classement courant est utilisé, plutôt que le projet historique des heures.

**Après validation, l’avoir garde son propre classement.** Déplacer ou détacher ultérieurement la facture ne déplace pas l’avoir. Son propre classement peut être revu explicitement avec [[Classement-des-projets-depuis-le-journal]]. Un réessai de validation ne rétablit pas un ancien classement.

Si la facture est détachée ou sans affectation au moment de la vérification, aucun projet n’est attribué automatiquement. Un rattachement créé ensuite, y compris concurremment alors qu’il n’existait pas, n’est pas repris rétroactivement. Le classement manuel reste disponible. Un classement source existant est verrouillé pendant sa reprise pour sérialiser les modifications concurrentes.

Si son projet courant est **archivé**, la validation entière est refusée : ni écriture, affectation, allocation, numéro consommé ou audit partiel n’est conservé. Réactive le projet, recharge puis révise et réessaie. Les droits Ventes et Comptabilité écriture restent nécessaires; la notice ne révèle aucun nom ou identifiant de projet caché.

## Annuler et consulter les rapports

L’annulation de l’avoir crée sa contre-passation à la date choisie. Les rapports héritent du classement courant de **l’avoir**, à la date de cette contre-passation. Exemple : 250 CAD de facture, moins 50 CAD d’avoir, puis plus 50 CAD de contre-passation donnent à nouveau 250 CAD si le rapport inclut les trois dates et classements.

Les rapports utilisent le classement courant des écritures entières. Ils ne reconstituent pas un classement historique à date et ne répartissent pas une pièce entre plusieurs projets. Les [[Heures-reservees-dans-le-carnet]] restent réservées : un avoir ou son annulation ne libère pas les heures.

## Périmètre et mise à jour

Ce traitement concerne les **nouvelles validations d’avoirs liés à des factures issues du temps**. Les avoirs de factures ordinaires restent à classer manuellement, même si leur facture a un projet. Les anciens avoirs validés ne sont pas repris. Les factures conservent le fonctionnement de [[Factures-de-temps-et-projets]]. Aucune modification des lignes comptables immuables ni élargissement des droits.

La migration `20261207000000_time_credit_project_posting` ajoute une fonction trigger-only SECURITY DEFINER à search_path fixé et un trigger DRAFT → POSTED de CREDIT_NOTE. Elle exige le tenant et Ventes/Comptabilité écriture, vérifie la provenance de temps et le journal exact, verrouille l’affectation source existante puis insère une affectation indépendante avec garde de projet actif et audit. Aucun droit EXECUTE direct pour PUBLIC ou le rôle applicatif, aucune nouvelle table, colonne, dépendance ou configuration, aucun rattrapage.

La [[Mise-a-jour]] habituelle s’applique. Windows reste un client et publier une version ne modifie pas ton serveur. Les tests Chromium et installations natives Docker restent distincts des essais physiques Windows, Safari/iOS et Proxmox.

## Références visuelles

![Contribution après un avoir partiel](https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/avoir-temps-projet-desktop.png)

<img src="https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/avoir-temps-projet-mobile.png" alt="Contribution après un avoir sur mobile" width="412">

![Project contribution after a partial credit in English and dark theme](https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/avoir-temps-projet-en-dark-desktop.png)

<img src="https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/avoir-temps-projet-en-dark-mobile.png" alt="Project contribution after a credit on mobile in English" width="412">

Captures réelles de données fictives : facture de 250 CAD, avoir de 50 CAD, contribution de 200 CAD hors taxes.
