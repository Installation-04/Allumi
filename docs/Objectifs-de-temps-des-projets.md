# Objectifs de temps par projet

Depuis **Projets → Registre de projets**, ouvre un projet puis **Budgets du projet** et un scénario. Le bloc **Temps prévu et réalisé** compare les durées facturables et non facturables aux objectifs de ce scénario. Les [[Budgets-des-projets]] conservent leurs objectifs financiers séparés.

## Définir le temps prévu

Avec **Comptabilité en écriture** et un projet actif, ouvre **Modifier le temps prévu**. Les deux objectifs sont facultatifs :

- Saisis des minutes entières (`90`) ou des heures et minutes (`1:30`). Les heures décimales comme `1,5` ou `1.5` sont refusées.
- Un champ vide signifie **Non défini**; `0` ou `0:00` définit explicitement zéro.
- Chaque objectif accepte de zéro à **1 000 000 heures**, soit 60 000 000 minutes. Cette borne concerne le scénario partagé, pas une durée quotidienne par personne.
- La durée totale cible et son écart restent non définis tant que les deux objectifs ne sont pas renseignés. Les objectifs individuels restent comparables.

Crée d’abord un scénario pour sa période fixe, puis renseigne le temps prévu. Les scénarios existants ont initialement des objectifs de temps non définis. Aucune durée n’est déduite de leurs montants.

Les formulaires de montants et de temps sont distincts et partagent **la même révision**. Une modification dans l’un rend une ancienne version de l’autre périmée : recharge, revois les objectifs, puis enregistre. Les valeurs saisies restent disponibles après un refus. Changer le temps prévu conserve les objectifs financiers, et réciproquement. Les changements sont audités.

## Lire le réalisé et les écarts

Le réalisé additionne les minutes des saisies **explicitement liées** à ce projet, à leur **date de travail**, du début de la période à la plus petite date entre sa fin et **aujourd’hui à Toronto**. Les usages facturable/non facturable sont présentés séparément, avec leur total et le nombre de saisies retenues. Les résultats couvrent toutes les saisies, au-delà des pages du carnet.

Les anciens libellés de projet sans lien au registre ne sont pas rapprochés automatiquement, même si le texte est identique. Les saisies d’un autre projet ou hors période sont exclues. Voir [[Projets-et-heures-liees]] et [[Carnet-de-temps]].

Les objectifs couvrent **toute la période**, sans prorata. Un scénario entièrement futur n’a aucune saisie retenue et conserve ses objectifs complets. Un scénario partiellement futur retient seulement les jours écoulés. Les écarts sont **réalisé moins objectif**, exprimés en `h:mm` et signés, sans appréciation favorable/défavorable automatique.

Exemple : objectif facturable `3:00`, réalisé `2:30`, écart `-0:30`; objectif non facturable `1:00`, réalisé `0:45`, écart `-0:15`. Total : objectif `4:00`, réalisé `3:15`, écart `-0:45`.

Le réalisé repose sur les **liens courants**, pas sur une reconstruction historique. Modifier, détacher ou supprimer une saisie peut changer un ancien rapport de gestion. Un ancien nom conservé dans une saisie ne remplace pas son identifiant de projet. Les objectifs, métadonnées, sommes financières et durées sont relus dans un seul instantané SQL, avec agrégations séparées pour éviter de multiplier les lignes.

## Consulter, exporter et imprimer

**Comptabilité lecture** suffit pour la comparaison, le CSV et l’impression. Le rôle lecture seule reste plafonné même avec une surcharge d’écriture; les modules Contacts, Ventes, Taxes et Audit ne sont pas requis. Les noms d’intervenants, tâches et notes du carnet ne sont pas renvoyés par ce comparatif. Le lien **Voir les saisies liées** ouvre le carnet filtré sur le projet et la fenêtre écoulée, où les droits et plafonds habituels s’appliquent.

**Exporter les durées CSV** contient les métadonnées, trois mesures et le nombre de saisies, sans détail individuel. UTF-8 avec BOM, réponse privée sans cache; `;` en français et virgule en anglais. Les durées sont des **textes h:mm**, pas des montants en cents ni des heures décimales. Importe ces colonnes en texte pour éviter leur interprétation automatique comme heures par le tableur. Un signe négatif reçoit une apostrophe de protection contre les formules dans un tableur. Le CSV financier reste distinct et conserve ses trois mesures monétaires.

**Impression / PDF** reprend les comparaisons financière et de temps ainsi que la valeur indicative du même scénario, chacune avec son unité, sa période et ses limites. Papier clair, commandes masquées et PDF via le navigateur; aucun PDF généré côté serveur.

Un projet archivé conserve ses comparaisons en lecture; réactive-le pour modifier les objectifs. Le projet et les dates du scénario restent fixes. Aucune consultation ou export n’ajoute une modification métier; recharge la page pour relire le réalisé récent.

## Installation et limites

La migration additive `20261130000000_project_budget_time` ajoute deux colonnes BIGINT nullable, leurs bornes et la prise en compte des durées dans la garde de révision du scénario. Les politiques RLS, l’audit, les gardes d’archivage et l’interdiction de suppression sont conservés. Pas de nouvelle dépendance, variable ou reprise automatique.

Aucun coût horaire, revenu, facture, paie, engagement ou marge complète n’est calculé à partir de ces durées. Il ne s’agit pas d’une feuille de temps approuvée, d’un chronomètre ou d’un pourcentage d’avancement. Aucun grand livre, budget d’entreprise ou saisie de temps n’est modifié par ce rapport. Les essais matériels Windows, Safari/iPhone et Proxmox restent distincts des parcours Chromium automatisés.

## Références visuelles

![Temps prévu et réalisé](https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/budget-temps-desktop.png)

<img src="https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/budget-temps-mobile.png" alt="Objectifs de temps sur téléphone" width="412">

![Planned and actual time in English and dark theme](https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/budget-temps-en-dark-desktop.png)

<img src="https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/budget-temps-en-dark-mobile.png" alt="Planned time on mobile in English" width="412">

Captures réelles, sur des données fictives avec trois saisies liées et des objectifs de période entière.

[[Tarif-et-valeur-indicative-des-heures]] : tarif horaire facultatif du scénario, valeur hors taxes des minutes facturables liées et écarts entre montants arrondis. Révision partagée, Comptabilité lecture/écriture, CSV privé et impression; sans statut de facturation ni création de facture ou écriture.
