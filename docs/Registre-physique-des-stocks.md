# Registre physique des stocks

Depuis alpha.123, **Stocks** donne un suivi manuel des quantités d’articles du catalogue. Ce registre physique est séparé des factures et du grand livre : il ne valorise pas le stock, ne calcule pas de coût des ventes et ne crée aucune écriture comptable.

## Activer un article et reprendre son stock d’ouverture

1. Ouvre un produit/service dans **Catalogue**, puis **Stocks**.
2. Choisis l’unité fixe et confirme **Activer le suivi du stock**. Le solde commence à zéro.
3. Ouvre **Enregistrer un mouvement**, choisis une entrée et saisis la quantité physique initiale, la date et un motif explicite, par exemple « Stock d’ouverture après comptage ».
4. Révise et confirme. Aucun mouvement n’est déduit des anciennes factures, achats ou imports QuickBooks.

Les pièces sont entières; kilogrammes, litres et mètres acceptent jusqu’à trois décimales, sans arrondi ni conversion d’unité. Le point et la virgule sont acceptés. L’unité ne peut plus être changée ou le suivi supprimé : cela évite de réinterpréter l’historique. Pour une autre unité, utilise un article distinct après avoir vérifié ton comptage.

Les quantités sont stockées en milli-unités entières, avec une limite de 1 000 000 000 000 unités disponibles par article. Le registre ne distingue pas encore plusieurs entrepôts, emplacements, lots ou numéros de série.

## Entrées, sorties et corrections

Une entrée augmente le stock; une sortie le diminue. Le motif est obligatoire. Une correction positive ou négative est un nouveau mouvement motivé, jamais une modification du passé. Le stock négatif et les dépassements de limite sont refusés.

La date ne peut précéder le dernier mouvement de l’article ni être future, selon l’heure de l’Est. Deux mouvements peuvent porter la même date. Cette règle évite une insertion rétroactive qui rendrait un ancien solde incohérent; les mouvements antérieurs ne sont pas réécrits.

Le formulaire confirme le solde qu’il a chargé. Si un autre onglet ou membre enregistre entre-temps, l’enregistrement est refusé avec **Le stock a changé** : recharge puis révise. La demande conserve une clé idempotente; un double clic identique ne crée pas de deuxième mouvement.

Pour corriger une erreur, ouvre **Annuler par mouvement inverse** sur un mouvement original non encore annulé. Vérifie la date, le motif et l’effet opposé, puis confirme. L’original reste visible et un seul inverse est ajouté. Une annulation ne peut pas être annulée à son tour. Annuler une entrée déjà consommée est refusé si le stock deviendrait négatif; vérifie d’abord la réalité physique et les autres mouvements.

## Consulter et exporter

La rubrique **Stocks** recherche les articles suivis par code/nom, avec option d’inclure les articles archivés; 200 résultats maximum avant affinement de recherche. Chaque article conserve sa propre unité et son solde : les kilogrammes et pièces ne sont pas additionnés dans un total commun.

La fiche présente le solde courant et l’historique par pages de 50 mouvements. Chaque ligne indique la variation, les quantités avant/après et le motif, avec l’annulation éventuelle. Le nom et le code de l’article sont ceux du catalogue courant.

**Exporter les mouvements CSV** produit tout l’historique de l’article, jusqu’à 5 000 mouvements, et refuse un export partiel au-delà. UTF-8, quantités exactes, libellés de la langue courante et protection des motifs contre les formules de tableur. L’export exige une session autorisée et n’est pas mis en cache publiquement. Il ne constitue ni un rapport de valorisation ni une reconstitution de stock à une date choisie.

Un article archivé garde son suivi, son solde et son historique consultables. Réactive-le dans le catalogue avant tout nouveau mouvement ou inverse. Archiver ne remet pas sa quantité à zéro.

## Permissions et garanties

Le module **Catalogue** pilote le registre : lecture pour consulter/exporter, écriture pour activer et enregistrer. Un membre Catalogue écriture peut l’utiliser sans Comptabilité, Ventes ou Taxes; la lecture seule conserve son plafond malgré une surcharge d’écriture. Aucun droit comptable n’est ajouté. Voir [[Utilisateurs-et-permissions]].

Les règles existent dans les services et en SQL : entreprise, auteur, unité, solde attendu, stock non négatif, dates, liens et inverse unique. Les verrous sérialisent l’activation et les mouvements concurrents. Toute activation et tout mouvement sont audités; modification et suppression d’historique sont refusées.

La migration `20261207010000_stock_register` ajoute `stock_item` et `stock_movement`, RLS forcée et politiques Catalogue. Le droit UPDATE sur la seule colonne id de stock_item sert aux verrous de ligne; son trigger refuse même id=id, sans modification réelle autorisée. Les autres colonnes, les mouvements et la suppression ne reçoivent aucun droit de mutation historique. Aucun changement des produits/services existants ou de leurs références financières.

La [[Mise-a-jour]] habituelle applique la migration. Pas de nouvelle dépendance ou configuration. Windows reste un client; publier ne modifie pas ton serveur automatiquement. Les tests Chromium et installations natives Docker restent distincts des essais physiques Windows, Safari/iOS et Proxmox.

## Références visuelles

![Registre physique et solde disponible](https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/stock-register-desktop.png)

<img src="https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/stock-register-mobile.png" alt="Registre physique sur mobile" width="412">

![Physical inventory in English and dark theme](https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/stock-register-en-dark-desktop.png)

<img src="https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/stock-register-en-dark-mobile.png" alt="Physical inventory on mobile in English" width="412">

Captures réelles sur des données fictives : entrée de 12,375 kg, sortie de 2,125 kg, solde disponible de 10,25 kg.

## Seuil facultatif et surveillance

La fiche propose aussi un seuil minimal révisionné, avec aperçu et confirmation. Un article actif au niveau ou sous ce seuil est à surveiller; vide et zéro restent distincts. La liste offre filtres et export courant séparé de l’historique des mouvements. Voir [[Seuils-et-surveillance-des-stocks]].

## Préparer un profil depuis les paramètres admin

[[Profils-operationnels]] propose Catalogue/Stocks écriture ou lecture seule. La validation admin accepte Catalogue seul sans Taxes, Comptabilité, Ventes, Contacts ou Commandes; le modèle écriture autorise aussi les champs de base et prix du catalogue. Les références financières/fiscales existantes restent protégées. Choisir un modèle ne crée pas de mouvement et nécessite d’enregistrer les accès.

## Mouvements liés à une réception

[[Receptions-de-commandes-fournisseurs]] ajoute des réceptions explicites et leurs inverses atomiquement liés. Le registre Catalogue montre une origine générique, sans motif commercial privé, prix, fournisseur ou taxes; un inverse manuel est refusé pour ces mouvements, même sans accès Commandes. Corriger depuis la réception avec Commandes et Catalogue écriture. Les mouvements manuels existants restent séparés et ne changent pas le reçu d’une commande.
