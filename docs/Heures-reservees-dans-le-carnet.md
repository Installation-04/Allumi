# Heures réservées dans le carnet

Une saisie utilisée par [[Brouillons-de-factures-depuis-les-heures]] est réservée pendant l’existence du brouillon ou de la facture. Depuis alpha.120, cet état est visible dans **Projets → Carnet de temps**, sur ordinateur et mobile, puis dans la fiche de la saisie.

## Reconnaître une réservation

Le carnet ajoute la mention **Heures réservées** aux saisies concernées, près de leur caractère facturable ou non facturable. Ouvre la saisie pour consulter son état et les explications. Les dates, durées, intervenants et notes restent ceux du carnet; les totaux facturables/non facturables ne changent pas.

Avec **Comptabilité en lecture**, tu peux voir cet état même sans accès à Ventes, Contacts, Taxes ou Audit. L’écran ne donne aucun numéro de facture, montant, client, lien vers un document ou autre détail Ventes caché. La lecture seule conserve son plafond, même avec une surcharge d’écriture.

L’état décrit une **réservation dans Allumi**, pas un paiement ni une preuve que les heures n’ont jamais été facturées ailleurs. Une saisie sans mention peut avoir été facturée manuellement ou dans un autre logiciel. Le caractère Facturable reste une intention distincte.

## Modifier ou supprimer

La fiche réservée affiche une explication et masque **Modifier le temps** et **Supprimer la saisie**, même si le membre peut normalement modifier le carnet. La consultation de la durée et des notes reste disponible selon ses droits.

Un ancien onglet peut encore présenter le formulaire si une autre personne réserve les heures après son ouverture. L’enregistrement ou la suppression est alors refusé avec un message explicite : **Ces heures sont réservées par un brouillon ou une facture**. Recharge la fiche pour voir son état actuel. Les champs saisis restent présents après le refus; aucune modification partielle ni suppression n’est enregistrée.

Les services vérifient la révision et l’état après avoir verrouillé la saisie. Si une modification et une confirmation de facture arrivent ensemble, une seule peut utiliser la version vérifiée : l’autre est refusée. Les gardes SQL continuent de protéger les heures, y compris lorsqu’un membre n’a pas accès aux tables de Ventes.

## Libérer les heures

Avec **Ventes et Comptabilité en écriture**, supprimer le brouillon dans [[Brouillons-de-factures-depuis-les-heures]] libère ses réservations tout en conservant leur historique audité. Recharge ensuite la fiche : les commandes réapparaissent pour un membre disposant de Comptabilité écriture.

La validation et l’annulation de la facture conservent la réservation. Le carnet n’offre pas de bouton de libération indépendant. Un membre sans Ventes doit demander l’intervention d’une personne ayant les droits requis; l’état visible ne lui accorde aucun accès supplémentaire aux factures.

## Exports et impression

Les CSV et l’[[Impression-du-temps]] restent des documents descriptifs de durées : mêmes colonnes, lignes, filtres et totaux. Ils n’exportent pas la mention de réservation ou un statut de facturation/paiement. L’état visible du carnet et de la fiche est courant au moment de la consultation; il ne reconstitue pas une réservation historique.

La lecture de cet état ne modifie ni saisie, réservation, facture, journal ou audit métier.

## Installation et sécurité

La migration `20261206000000_time_reservation_visibility` ajoute une capacité SQL renvoyant uniquement un booléen. Elle exige un contexte membre/entreprise valide et Comptabilité en lecture ou écriture, fixe le search_path et retire l’exécution publique. Les politiques Ventes restent appliquées aux tables de provenance : la capacité ne révèle aucun document ou détail financier.

Les gardes existantes restent en place. Aucune table, colonne, dépendance ou variable de configuration supplémentaire. La [[Mise-a-jour]] habituelle applique la migration; publier une version ne modifie pas ton serveur automatiquement. Les tests Chromium automatisés restent distincts des essais physiques Windows, Safari/iOS et Proxmox.

## Références visuelles

![Fiche de temps réservé](https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/temps-reserves-desktop.png)

<img src="https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/temps-reserves-mobile.png" alt="Heures réservées sur téléphone" width="412">

![Reserved time in English and dark theme](https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/temps-reserves-en-dark-desktop.png)

<img src="https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/temps-reserves-en-dark-mobile.png" alt="Reserved time on mobile in English" width="412">

Captures réelles sur des données fictives, avec un membre Comptabilité écriture sans accès à Ventes ni Contacts. Aucun détail de facture n’est affiché.
