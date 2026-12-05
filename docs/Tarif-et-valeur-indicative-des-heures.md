# Tarif de référence et valeur indicative des heures

Depuis **Projets → Registre de projets**, ouvre un projet puis **Budgets du projet** et un scénario. Le bloc **Valeur indicative du temps facturable** complète les [[Objectifs-de-temps-des-projets]]. Il estime une valeur hors taxes; les revenus comptabilisés restent dans la comparaison financière distincte.

## Renseigner le tarif

Avec **Comptabilité en écriture** sur un projet actif, ouvre **Modifier le temps prévu**. Le champ **Tarif horaire de référence (CAD)** partage ce formulaire avec les deux objectifs de durée :

- Tarif facultatif en CAD par heure, deux décimales au plus, jusqu’à 1 000 milliards CAD par heure, comme la borne des montants de planification.
- Un champ vide signifie **Non défini**. `0` définit explicitement un tarif nul et une valeur réalisée de zéro.
- Le tarif appartient à ce scénario. Il ne change pas les contrats, produits, devis ou factures et n’est pas un tarif de paie ou de coût de main-d’œuvre.
- Les objectifs financiers restent conservés. Les formulaires partagent la révision du scénario : une ancienne version ne peut pas écraser une décision plus récente.

Les scénarios existants reçoivent un tarif non défini, sans reprise automatique d’un autre document. Les appels de service qui modifient seulement les durées et omettent le tarif le conservent; le champ envoyé vide par le formulaire l’efface explicitement. Une modification sans changement est refusée et les modifications effectives sont auditées.

## Comprendre l’estimation

La base est le **total des minutes facturables explicitement liées au projet**, sur la fenêtre du scénario déjà écoulée jusqu’à aujourd’hui Toronto. Les saisies non facturables, les anciens libellés non liés et les saisies hors fenêtre restent exclus de cette valeur. Les règles de [[Objectifs-de-temps-des-projets]] et [[Projets-et-heures-liees]] s’appliquent.

Chaque estimation est calculée en entiers : **minutes × tarif en cents / 60**, puis arrondie une fois au cent le plus proche, demi-cent vers le haut. Le moteur utilise la même fonction d’arrondi que les montants comptables, sans nombre flottant.

- Prévu indicatif : minutes facturables prévues × tarif / 60. L’objectif couvre toute la période, sans prorata.
- Réalisé indicatif : minutes facturables réalisées × tarif / 60.
- Écart indicatif : **réalisé arrondi moins prévu arrondi**, pour correspondre exactement aux montants affichés.

Exemple : tarif de 100 CAD/h, objectif `3:00`, réalisé `2:30` : prévu 300,00 CAD, réalisé 250,00 CAD, écart −50,00 CAD. Les durées non facturables ne sont pas valorisées.

Exemple d’arrondi : à 1,01 CAD/h, une minute vaut 0,02 CAD et deux minutes 0,03 CAD. L’écart entre ces deux valeurs est **0,01 CAD**. Deux saisies d’une minute sont valorisées sur leur total de deux minutes : 0,03 CAD, pas deux fois 0,02 CAD. Arrondir séparément la différence des minutes donnerait un autre résultat et n’est pas la règle du rapport.

Sans tarif, les trois valeurs restent non définies. Avec tarif mais sans objectif facturable, le réalisé peut être calculé; le prévu et son écart restent non définis. L’absence d’un objectif non facturable n’empêche pas l’estimation facturable. Un scénario entièrement futur conserve son prévu entier et un réalisé de zéro si le tarif est défini.

Le tarif, les liens et les saisies sont **courants** : les modifier peut changer une ancienne estimation. Le rapport ne reconstitue pas une valorisation historique. Le tarif et les agrégats sont lus dans le même instantané SQL, sans sélectionner les intervenants, tâches ou notes.

## Consulter et exporter

**Comptabilité lecture** suffit pour consulter, exporter et imprimer. La lecture seule reste plafonnée même avec une surcharge; aucun droit Contacts, Ventes, Taxes ou Audit supplémentaire n’est nécessaire. Un projet archivé reste consultable, mais doit être réactivé avant une modification.

**Exporter la valeur indicative CSV** produit une synthèse privée : projet, scénario, période, arrêté et fenêtre de réalisé, tarif, durées et les trois montants. UTF-8 avec BOM, sans cache, textes protégés contre les formules; montants exacts en CAD avec décimale et séparateur adaptés à la langue. Les durées h:mm restent des textes. Les CSV financiers et de durées restent distincts.

**Impression / PDF** inclut la comparaison financière, les durées et l’estimation indicative, avec leurs unités et limites respectives. Les deux premiers tableaux ont trois lignes et le dernier une ligne, soit sept mesures au total. Papier clair et commandes masquées; PDF via le navigateur, sans génération de fichier serveur.

Les saisies ne possèdent pas encore de statut de facturation : elles peuvent déjà avoir été facturées ailleurs. Le rapport ne désigne donc pas des heures « non facturées », ne crée ni facture, créance, taxe, paiement ou écriture, et ne calcule pas de marge complète ou coût des heures. Il ne modifie pas les contrats publiés. Aucun changement métier n’est ajouté par une lecture ou un export.

## Installation

La migration additive `20261205000000_project_budget_hourly_rate` ajoute un BIGINT nullable et sa borne, puis étend la garde de changement du scénario. RLS, audit, archivage, portée/période fixes et absence de suppression sont conservés. Pas de dépendance ajoutée ou variable nouvelle. Les verrous serveur et client Windows mettent aussi à jour cross-spawn de 7.0.6 à 7.1.2 pour les correctifs de sécurité Windows; voir [[Mise-a-jour]]. La [[Mise-a-jour]] habituelle applique la migration; aucune publication ne modifie ton serveur automatiquement. Les essais physiques Windows, Safari/iPhone et Proxmox restent distincts des parcours Chromium automatisés.

## Références visuelles

![Valeur indicative des heures](https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/valeur-heures-desktop.png)

<img src="https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/valeur-heures-mobile.png" alt="Valeur indicative sur téléphone" width="412">

![Indicative hourly value in English and dark theme](https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/valeur-heures-en-dark-desktop.png)

<img src="https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/valeur-heures-en-dark-mobile.png" alt="Indicative hourly value on mobile in English" width="412">

Captures réelles sur des données fictives : objectif facturable de trois heures, réalisé de deux heures et demie, tarif de 100 CAD par heure.

[[Apercu-de-facture-des-heures]] : sélection explicite de 1 à 100 saisies facturables liées, tarif confirmé, compte de revenu et code fiscal, puis aperçu exact selon le moteur Ventes. Révisions et droits modulaires vérifiés, sans notes internes ni création de facture ou réservation; aucun statut d’heures non facturées.
