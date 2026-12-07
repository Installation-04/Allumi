# Seuils et surveillance des stocks

Dans **Stocks**, un article suivi peut recevoir un seuil minimal facultatif, exprimé dans son unité fixe. L’état **À surveiller** signifie que sa quantité disponible est **inférieure ou égale** au seuil. Le seuil ne réserve aucun stock et n’a aucun effet comptable.

## Définir ou retirer un seuil

1. Ouvrir la fiche d’un article suivi depuis Stocks.
2. Déplier **Modifier le seuil de stock**.
3. Saisir une quantité positive ou zéro, avec au maximum trois décimales. Les pièces doivent être entières. La borne est de 1 000 000 000 000 unités, comme les mouvements.
4. Vérifier l’**état de stock proposé**, calculé avec la quantité chargée dans la page.
5. Cocher la confirmation et enregistrer. Toute nouvelle saisie décoche cette confirmation.

**Vide** retire le seuil; **zéro** est un vrai seuil qui signale un stock épuisé. Le retrait conserve le réglage et son historique d’audit. Un seuil inchangé est refusé sans nouvelle révision. Un ancien formulaire est refusé si une autre personne ou un autre onglet a modifié le seuil : recharger et comparer avant de confirmer de nouveau. La valeur saisie reste disponible après un refus.

Un mouvement concurrent ne change pas la révision du réglage. La quantité de l’aperçu peut donc évoluer; l’état affiché à la prochaine lecture utilise toujours la quantité actuelle. Aucun blocage ou réservation de stock n’est créé.

## Consulter la liste et exporter

La liste recherche littéralement le nom ou le code. Le filtre d’état distingue **À surveiller**, **Au-dessus du seuil** et **Aucun seuil**. Avec **Tous les états**, l’option des archives permet aussi de consulter les articles archivés; ils ne figurent jamais comme articles actifs à surveiller.

Chaque ligne affiche quantité, unité, seuil et état. Les unités ne sont pas additionnées entre elles. La liste montre au maximum 200 articles : préciser la recherche si elle est tronquée.

**Exporter les stocks filtrés en CSV** exporte tous les résultats correspondant aux filtres, jusqu’à 1 000 articles. Au-delà, l’export est refusé : préciser les filtres. Le fichier comprend le contexte des filtres, les quantités exactes, seuils et états, avec protection contre les formules de tableur. Son accès exige la même permission que la liste; la réponse est privée et non mise en cache. Les filtres malformés ou répétés sont refusés.

L’export historique de mouvements de la fiche reste inchangé, avec sa limite distincte de 5 000 mouvements. Voir [[Registre-physique-des-stocks]].

## Droits et limites

**Catalogue lecture** permet de consulter et exporter; **Catalogue écriture** permet de modifier le seuil d’un article actif suivi. Le rôle lecture seule garde son plafond même avec une surcharge d’écriture. Un article archivé reste consultable mais doit être réactivé avant modification. Ni un autre tenant ni un membre sans accès Catalogue ne peut consulter les réglages. Voir [[Utilisateurs-et-permissions]].

Les services et la base contrôlent l’entreprise, l’auteur initial, l’unité/précision, les bornes, les révisions et les changements réels. Les changements sont audités. Les profils et mouvements physiques restent immuables; aucun mouvement, facture ou journal n’est créé par un seuil.

Cette liste ne déclenche pas de notification et ne crée pas de commande. Entrepôts, réservation, valorisation, coût des ventes et mouvements automatiques de factures restent hors de ce réglage.

La mise à jour serveur habituelle applique la migration `20261207020000_stock_thresholds`. Aucune nouvelle dépendance ou configuration. Windows reste un client du serveur existant. Voir [[Mise-a-jour]] et [[Schema-de-donnees]].

## English reference

Open a tracked item, choose **Change stock threshold**, review the live preview and confirm. Empty removes the threshold; zero is a real threshold. Active stock is watched when its quantity is at or below that threshold. Old policy revisions are refused; physical movements remain independent. Use the status filter and **Export filtered stock CSV** for the complete filtered list, limited to 1,000 items. Catalogue read/write permissions apply. No notifications or purchasing automation.

## Références visuelles

![Liste des articles à surveiller](https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/stock-threshold-desktop.png)

<img src="https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/stock-threshold-mobile.png" alt="Stocks à surveiller sur mobile" width="412">

![English watchlist in dark theme](https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/stock-threshold-en-dark-desktop.png)

<img src="https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/stock-threshold-en-dark-mobile.png" alt="English mobile watchlist in dark theme" width="412">

Captures réelles sur données fictives : 12,375 kg disponibles et seuil de 17 kg, donc article à surveiller.
