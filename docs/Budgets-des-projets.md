# Budgets de projet et écarts au réel

Depuis **Projets → Registre de projets**, ouvre une fiche puis **Budgets du projet**. Chaque scénario appartient à ce projet et à une période fixe. Les [[Budgets-annuels]] de l’entreprise et leurs répartitions mensuelles restent distincts.

## Créer un scénario

Avec **Comptabilité en écriture** et un projet actif, choisis **Créer un budget de projet** :

- **Nom du scénario** : 1 à 120 caractères sur une ligne. Un même nom peut être réutilisé pour une autre période ou un autre projet, mais pas pour les mêmes projet et dates.
- **Du / Au** : dates inclusives, de 1 à 366 jours, passées ou futures. Tu peux définir une période mensuelle, trimestrielle, annuelle ou propre au chantier. Les dates et le projet sont fixes après création; crée un autre scénario pour une autre période.
- **Objectif de revenus / Objectif de charges (CAD)** : facultatifs, positifs ou nuls, deux décimales au plus, jusqu’à 1 000 milliards CAD chacun. Un champ vide signifie **Non défini**; saisir `0` définit explicitement un objectif de zéro.

Les deux objectifs peuvent rester vides lors de la préparation du scénario. La contribution cible et son écart restent **Non défini** tant que les deux ne sont pas renseignés. Une cible de contribution négative est possible si les charges prévues dépassent les revenus prévus.

## Comparer les objectifs et le réel

Les objectifs couvrent **toute la période**, sans prorata. Le réel comprend seulement les lignes de revenus et charges des écritures explicitement classées dans le projet, du début de la période jusqu’au minimum entre sa fin et **aujourd’hui à Toronto**. Les dates exactes, l’arrêté et le nombre d’écritures retenues sont affichés.

Un budget entièrement futur a une fenêtre de réel vide : les montants réels sont zéro et le message de période à venir le précise. Une écriture déjà comptabilisée à une date future n’est pas incluse avant cette date. Les objectifs restent ceux de la période entière : le rapport ne déduit aucun pourcentage d’avancement et ne les réduit pas aux jours écoulés. Ce comportement diffère du réel annuel complet des budgets d’entreprise, qui peut inclure les écritures futures de l’exercice.

- Revenus réels : crédits moins débits des comptes de revenus.
- Charges réelles : débits moins crédits des comptes de charges.
- Contribution nette : revenus moins charges.
- Écart : **réel moins objectif**, seulement si l’objectif est défini.

Les écarts sont présentés sans appréciation favorable/défavorable automatique : une hausse de revenus et une hausse de charges n’ont pas le même sens. Les sommes restent exactes en cents entiers, y compris les montants négatifs issus de corrections.

Les contre-passations suivent le classement actuel de leur originale, à leur propre date. Une vente de février contre-passée en mars peut donc contribuer négativement au réel de mars, même si l’originale est hors période. Les avoirs distincts restent à classer explicitement. Voir [[Contribution-financiere-des-projets]] et [[Classement-des-projets-depuis-le-journal]].

Le classement est **courant**, pas reconstitué à une date historique. Un reclassement peut modifier un ancien rapport de gestion, même en période verrouillée, sans changer le grand livre, les taxes ou l’état de la période. Les métadonnées du scénario, ses objectifs et ses totaux réels sont lus dans un seul instantané SQL.

## Modifier, consulter et exporter

**Modifier les objectifs** permet de changer le nom et les deux montants. Les valeurs saisies restent disponibles après un refus. Si une autre personne a changé le budget, recharge les données, revois les nouveaux objectifs puis enregistre : une ancienne révision ne peut pas écraser la nouvelle. Les changements sont audités. Aucune suppression de budget n’est proposée, afin de conserver sa référence et l’historique.

Un projet archivé conserve ses budgets et leurs comparaisons. Réactive-le pour créer ou modifier un scénario; l’archivage et les changements de budget sont sérialisés en base. Une période comptable verrouillée reste verrouillée : les objectifs sont des données de planification et peuvent être révisés sur un projet actif sans rouvrir la comptabilité.

La liste recherche littéralement les noms et affiche 50 scénarios par page. Les caractères `%` et `_` sont recherchés comme du texte. Les dates et le nom permettent de distinguer les scénarios.

**Exporter la comparaison CSV** produit la synthèse complète de ce scénario : projet, nom, dates, arrêté/fenêtre de réel, objectifs, réel, écarts et nombre d’écritures. Ce fichier contient trois mesures, pas les lignes détaillées du journal. Réponse privée sans cache, UTF-8 avec BOM, textes protégés contre les formules, montants signés exacts; `;` et virgule décimale en français, virgule et point décimal en anglais.

**Impression / PDF** ouvre la même comparaison avec période, arrêté, objectifs manquants et limites. L’impression du navigateur utilise du papier clair, masque les commandes et permet l’enregistrement PDF. Aucune création de PDF serveur. **Voir les écritures du réel** ouvre la contribution filtrée sur la fenêtre déjà écoulée, avec ses plafonds habituels de CSV/impression; ce lien est absent pour une période entièrement future.

Une consultation ou un export n’ajoute pas de modification métier. Recharge la page pour voir des écritures ou classements récents; une page déjà ouverte n’est pas actualisée en continu.

## Accès, installation et périmètre

**Comptabilité lecture** suffit pour consulter, exporter et imprimer. La création et la modification exigent Comptabilité écriture; le rôle lecture seule reste plafonné même avec une surcharge. Aucun droit Contacts, Ventes, Taxes ou Audit supplémentaire n’est requis. Les mémos, descriptions de lignes et coordonnées clients ne sont pas renvoyés par ces vues. L’isolation par entreprise et projet est vérifiée dans le service et la base.

Ce rapport compare des cibles à des revenus/charges classés. Il ne valorise pas les heures, ne ventile pas les frais communs, ne suit pas les engagements ou stocks et ne crée aucune facture, paie ou écriture. Il ne constitue pas une marge complète ni une prévision de trésorerie.

La mise à jour ajoute la table des budgets de projet et ses gardes, puis une contrainte complémentaire des espaces Unicode dans les noms, sans convertir les budgets d’entreprise ou rattacher d’anciennes écritures automatiquement. Pas de dépendance ou variable nouvelle. La [[Mise-a-jour]] habituelle applique la migration; aucune publication ne modifie ton serveur. Les essais sur matériel Windows, Safari/iPhone et Proxmox restent distincts des parcours Chromium automatisés.

## Références visuelles

![Budget de projet et écarts](https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/budgets-projet-desktop.png)

<img src="https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/budgets-projet-mobile.png" alt="Budget de projet sur téléphone" width="412">

![Project budget in English and dark theme](https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/budgets-projet-en-dark-desktop.png)

<img src="https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/budgets-projet-en-dark-mobile.png" alt="Project budget on mobile in English" width="412">

Captures réelles de l’interface, sur des données fictives avec objectifs, revenus/charges classés et contre-passation à sa propre date.

[[Objectifs-de-temps-des-projets]] : objectifs facturables/non facturables facultatifs sur les scénarios de projet, réalisé des saisies explicitement liées à leur date jusqu’à aujourd’hui, écarts h:mm et exports/impression de synthèse. Comptabilité lecture/écriture, révision partagée et aucun coût horaire ou mouvement financier automatique.

[[Tarif-et-valeur-indicative-des-heures]] : tarif horaire facultatif du scénario, valeur hors taxes des minutes facturables liées et écarts entre montants arrondis. Révision partagée, Comptabilité lecture/écriture, CSV privé et impression; sans statut de facturation ni création de facture ou écriture.

[[Factures-de-temps-et-projets]] : les nouvelles validations de factures issues du temps classent leur écriture au projet de provenance actif, avec Ventes et Comptabilité écriture; les contre-passations héritent du classement courant. Aucun rattrapage des anciennes factures ni extension des droits.

[[Avoirs-des-factures-de-temps-et-projets]] : les nouveaux avoirs de factures issues du temps reprennent le classement courant source à leur validation puis gardent leur propre classement. Projet archivé : refus atomique; source détachée : pas de projet automatique. Les autres avoirs restent à classer manuellement.
