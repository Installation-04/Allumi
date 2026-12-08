# Aperçu de commande fournisseur

Depuis **Dépenses → Aperçu de commande fournisseur**, préparer une proposition en CAD et vérifier ses quantités, prix et taxes avant de créer une commande. L’aperçu porte la mention **NON ENREGISTRÉ ET NON ENVOYÉ** : il n’a pas de numéro de commande et ne crée aucun engagement comptabilisé.

## Préparer le calcul

1. Choisir un fournisseur actif, non anonymisé. Un client qui n’est pas aussi fournisseur n’est pas proposé.
2. Saisir la date proposée et, facultativement, la date de livraison attendue et votre référence. La livraison ne peut précéder la date de commande.
3. Ajouter de une à cinquante lignes. Choisir un article du catalogue ou saisir une description manuelle, une quantité positive, une unité, un prix d’achat et un code fiscal actif.
4. Vérifier les notes puis choisir **Calculer l’aperçu**.

Le prix d’achat doit être saisi explicitement. Le prix de vente du catalogue n’est pas repris. Choisir un article renseigne sa description et, s’il est suivi en stock, conserve son unité fixe. Ce choix ne l’active pas en stock et ne crée aucune quantité.

Quantités exactes à trois décimales au maximum, pièces entières; prix à deux décimales, virgule ou point décimal. Les exposants, signes négatifs et arrondis implicites sont refusés. La quantité maximale est de 1 000 000 000 000 unités. Les montants et le total restent bornés par les limites des documents existants, et le total doit être strictement positif. Une ligne gratuite est possible dans une proposition dont le total reste positif.

Les listes proposent au maximum 500 fournisseurs, articles et codes chacune; un avertissement signale un dépassement. Seuls les articles et codes actifs de l’entreprise sont proposés.

## Vérifier l’aperçu

L’aperçu affiche l’entreprise, le fournisseur et son adresse, les dates, votre référence, chaque ligne avec sa quantité/unité, prix et montant net, les taxes, le sous-total et le total CAD. Les notes privées, courriels et données bancaires de la fiche fournisseur n’y sont pas copiés. Les notes saisies volontairement dans le formulaire figurent dans la copie.

Le moteur fiscal existant applique les taux en vigueur à la date proposée et l’arrondi de l’entreprise **Par ligne** ou **Par document**. Une taxe inactive ou sans taux unique pour cette date refuse le calcul; il ne remplace pas une taxe indisponible par zéro. Les données de fournisseur, unités et taux sont lues dans un seul instantané de la base.

Toute modification du formulaire masque l’ancien aperçu ainsi que les boutons d’impression et d’export jusqu’au prochain calcul. Les champs restent saisis après un refus. Le formulaire est désactivé pendant le calcul. L’aperçu représente l’instant du calcul : recalculer après une modification externe du catalogue, du fournisseur ou des réglages fiscaux. Un aperçu ne bloque ni prix, fournisseur ou stock.

## Imprimer ou exporter

**Imprimer l’aperçu** prépare une copie claire, y compris depuis le thème sombre. La navigation, le formulaire et les boutons sont retirés de l’impression. La mention d’aperçu reste présente. Le navigateur permet de choisir l’imprimante ou d’enregistrer en PDF.

**Exporter l’aperçu CSV** télécharge toutes les lignes calculées, le contexte des dates, le fournisseur/adresse, les taxes/totaux et les notes, avec la même mention explicite. Les cellules susceptibles de devenir des formules de tableur sont protégées. L’export est créé localement dans le navigateur depuis la réponse privée déjà reçue; il ne publie pas de fichier ou de lien de téléchargement.

## Droits et limites

Les quatre lectures **Comptabilité, Contacts, Catalogue et Taxes** sont nécessaires pour ouvrir et calculer. Le rôle lecture seule peut utiliser l’aperçu avec ces accès; Ventes n’est pas requis. Sans l’un de ces droits, le lien est masqué et le service refuse la demande. Entreprises étrangères et références archivées ou indisponibles sont refusées. Aucun droit d’écriture n’est accordé.

Cet assistant ne conserve pas de commande. Il n’attribue aucun numéro, n’envoie aucun message et ne crée ni facture fournisseur, mouvement de stock ou écriture. Il ne réserve aucune quantité. La confirmation persistante, les états de commande, les réceptions partielles et les rapprochements à des factures sont des fonctions distinctes, non livrées par cet aperçu. Voir [[Registre-physique-des-stocks]], [[Taxes-et-catalogue]] et [[Utilisateurs-et-permissions]].

La mise à jour habituelle suffit : aucun changement de schéma, migration, dépendance ou configuration. Windows reste un client du serveur existant. Voir [[Mise-a-jour]].

## English reference

Open **Expenses → Supplier order preview**. Choose an active supplier, proposed date and up to 50 exact lines. Enter purchase prices explicitly; selling prices are not copied. Review tax rates effective on that date and the company rounding. Print or export the complete preview, marked **NOT SAVED AND NOT SENT**. Editing the form hides the old result until recalculation. Accounting, Contacts, Catalogue and Taxes read access are required. No stored order, number, bill, receipt, reservation or journal entry is created.

## Références visuelles

![Aperçu fiscal de commande fournisseur](https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/commande-fournisseur-apercu-desktop.png)

<img src="https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/commande-fournisseur-apercu-mobile.png" alt="Aperçu de commande sur mobile" width="412">

![Supplier order preview in English and dark theme](https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/commande-fournisseur-apercu-en-dark-desktop.png)

<img src="https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/commande-fournisseur-apercu-en-dark-mobile.png" alt="English supplier order preview on mobile in dark theme" width="412">

Captures réelles avec données fictives : 12,375 kg à 10 CAD, TPS de 6,19 CAD et TVQ de 12,34 CAD, total de 142,28 CAD. Aucun document fournisseur enregistré.

## Enregistrer une vraie commande

Pour sauvegarder, confirmer et numéroter un document, utiliser le parcours distinct [[Commandes-fournisseurs]], après activation de son module par l’admin. L’aperçu de cette page reste éphémère et n’enregistre rien.
