# Commandes fournisseurs

Dans **Dépenses → Commandes fournisseurs**, enregistrer une commande en CAD, vérifier son aperçu fiscal, puis confirmer un document numéroté. Les commandes sont commerciales : elles ne créent aucune réception, réservation, facture fournisseur ou écriture comptable. Aucun envoi automatique n’est effectué.

## Activer les droits

Le propriétaire/admin conserve l’accès. Pour les autres membres, le module **Commandes fournisseurs** est désactivé par défaut, y compris pour le comptable. Dans **Utilisateurs et permissions**, ouvrir les permissions du membre et lui accorder :

- Commandes fournisseurs en **lecture** pour consulter, préparer un aperçu et exporter, ou **écriture** pour créer, modifier, confirmer et fermer;
- Contacts, Catalogue et Taxes au minimum en **lecture**.

La Comptabilité n’est pas nécessaire. Pour un profil acheteur sans accès financier, choisir le rôle Utilisateur, Commandes en écriture, Contacts/Catalogue/Taxes en lecture et Comptabilité/Ventes/Audit à aucun. Le rôle Lecture seule conserve son plafond même si une surcharge indique écriture. Les dépendances des autres modules restent appliquées.

Les liens et les services contrôlent ces accès; la base les impose aussi. Un auditeur financier sans accès aux commandes ne voit pas leurs événements commerciaux ou le compteur. Voir [[Utilisateurs-et-permissions]].

## Enregistrer et modifier un brouillon

Choisir **Nouvelle commande fournisseur**, puis un fournisseur actif non anonymisé, la date proposée, une livraison prévue facultative et votre référence. Ajouter de une à cinquante lignes : article actif facultatif ou description manuelle, quantité, unité, prix d’achat et code fiscal actif.

Les quantités sont exactes à trois décimales, les pièces entières et les prix à deux décimales. Un article déjà suivi en stock conserve son unité fixe. Le prix de vente du catalogue n’est pas repris comme prix d’achat. La quantité est bornée à 1 000 000 000 000 unités; lignes et total suivent les limites monétaires des documents. Le total doit être positif; une ligne gratuite est possible dans une commande dont le total reste positif.

**Calculer l’aperçu** reste une simulation des champs du formulaire. **Enregistrer le brouillon** conserve les champs sur le serveur mais n’attribue aucun numéro. Revenir à la fiche pour préparer la confirmation du brouillon enregistré. Avant confirmation, prix et taxes restent provisoires.

**Modifier le brouillon** permet de reprendre les champs. Un ancien formulaire est refusé si un autre onglet ou membre a modifié la révision. La saisie reste disponible : recharger la version courante et comparer avant de recommencer. Une sauvegarde identique ne crée pas de révision ou d’audit superflu. Les demandes de création répétées à l’identique ne dupliquent pas le brouillon.

## Confirmer le document

1. Depuis la fiche, choisir **Préparer l’aperçu de confirmation**.
2. Vérifier fournisseur/adresse, dates, référence, lignes, prix, taxes et total.
3. Cocher la confirmation et choisir **Confirmer et numéroter la commande**.

L’aperçu relit les références actives et les taux applicables à la date proposée, avec l’arrondi Par ligne ou Par document de l’entreprise. Il est signé, lié au membre/entreprise/commande/révision et valable trente minutes. Un autre membre doit préparer son propre aperçu.

La confirmation revérifie les données. Si une révision, un fournisseur, un article, une unité ou les réglages fiscaux ont changé, recalculer l’aperçu. La base produit elle-même le document figé et le serveur compare le résultat à l’aperçu approuvé. Un écart annule la transaction entière, y compris numéro et audit; aucun document partiel n’est conservé.

Un numéro **PO-000001** est attribué une seule fois, dans un compteur propre à l’entreprise, indépendant des factures. Les confirmations concurrentes sont sérialisées et les réessais identiques restent sûrs. Le préfixe PO est fixe; il n’est pas un numéro de facture.

Après confirmation, fournisseur/adresse, dates, lignes, prix, taux, arrondi et totaux sont figés. Le formulaire de modification disparaît. Une évolution ultérieure du catalogue, des coordonnées ou des taxes ne réécrit pas ce document. La commande confirmée garde son instantané commercial; l’archivage ou l’anonymisation ultérieure du contact ne constitue pas une suppression de cet historique.

## Annuler ou abandonner

Un brouillon peut être **abandonné**; une commande confirmée peut être **annulée**. Ouvrir l’action correspondante, saisir un motif puis confirmer. L’état fermé et son motif sont conservés et ne sont pas rééditables. Aucun document n’est supprimé.

Une commande confirmée peut être annulée même si son fournisseur a ensuite été archivé, sans le réactiver. Les montants d’origine restent visibles avec la mention **Commande annulée**; ils ne représentent pas une écriture ou une dette. Pour remplacer un contenu confirmé, annuler et préparer une nouvelle commande.

## Liste, impression et CSV

La liste filtre Brouillon, Confirmée, Annulée, Abandonnée ou Tous les états et recherche littéralement numéro, fournisseur ou référence. Elle affiche au maximum 200 résultats; préciser les filtres si une limite est signalée. Le fournisseur figé est utilisé pour les commandes confirmées ou annulées.

**Imprimer la commande** produit une copie claire même depuis le thème sombre, sans navigation ni contrôles. Le navigateur permet de choisir une imprimante ou le PDF. **Exporter la commande CSV** télécharge toutes les lignes et le contexte fiscal, avec numéro, état et motif de fermeture. Les cellules de tableur sont protégées contre les formules. Le fichier est créé localement depuis les données privées reçues, sans lien public.

La simulation conserve ses copies distinctes marquées **non enregistré et non envoyé**. Voir [[Apercu-de-commande-fournisseur]]. Une copie confirmée affiche son numéro et son état; elle n’est pas une preuve d’envoi ou de réception par le fournisseur.

## Comptabilité et limites

Les taxes affichées sont celles de la commande commerciale et n’alimentent ni déclaration fiscale ni CTI/RTI. Les factures fournisseurs validées restent les pièces comptables. La confirmation commerciale ne crée pas de mouvement. Une réception partielle explicite avec correction liée est disponible séparément : [[Receptions-de-commandes-fournisseurs]]. Aucune conversion automatique en facture, réservation, valorisation ou paiement. Le registre physique reste séparé : [[Registre-physique-des-stocks]].

L’historique et les changements sont audités. Identité/entreprise/auteur fixes, révisions et états contrôlés, instantanés confirmés immuables et absence de suppression sont imposés par la base. Aucun droit de validation comptable n’est ajouté à un acheteur.

La mise à jour habituelle applique les trois migrations de commandes et le schéma/client Prisma alignés. Aucun secret, dépendance ou réglage d’environnement nouveau. Windows reste un client du serveur existant. Voir [[Mise-a-jour]] et [[Schema-de-donnees]].

## English reference

Admins explicitly enable **Supplier orders** with Contacts, Catalogue and Taxes read access; Accounting is not required. Save a draft, prepare the confirmation preview, review it and confirm a frozen document with one PO number. The preview expires after 30 minutes and is bound to the member and revision. Changed references or tax results refuse confirmation atomically. Confirmed orders cannot be edited; cancel with a reason, or discard a draft. Print/export the numbered copy with its status. No sending, receiving, reservation, supplier bill, tax filing or journal entry is generated.

## Références visuelles

![Commande fournisseur confirmée](https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/commandes-fournisseurs-desktop.png)

<img src="https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/commandes-fournisseurs-mobile.png" alt="Commande confirmée sur mobile" width="412">

![Confirmed supplier order in English and dark theme](https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/commandes-fournisseurs-en-dark-desktop.png)

<img src="https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/commandes-fournisseurs-en-dark-mobile.png" alt="English confirmed supplier order on mobile" width="412">

Captures réelles de données fictives, avec un acheteur sans accès Comptabilité : 12,375 kg à 10 CAD, TPS de 6,19 CAD et TVQ de 12,34 CAD, total figé de 142,28 CAD.

## Préparer les permissions de l’acheteur

Le modèle ajustable Acheteur remplit Commandes écriture et Contacts/Catalogue/Taxes lecture, sans Comptabilité/Ventes/Audit. Il faut enregistrer ou inviter après vérification; Catalogue lecture ne donne pas la gestion du stock. Voir [[Profils-operationnels]].

## Réception physique explicite

Ouvrir Réceptions de commande pour recevoir une ligne suivie, après aperçu et confirmation, avec Commandes et Catalogue écriture. Annuler commercialement ne corrige pas le stock; les inverses sont liés et explicites. Voir [[Receptions-de-commandes-fournisseurs]].

## Comparer une commande à une facture fournisseur

Depuis une commande confirmée, ouvrez **Aperçu de facture fournisseur**. Sélectionnez les lignes à facturer, renseignez la date et l’échéance, puis choisissez un compte de charges pour chaque ligne. Le solde affiché tient compte des quantités déjà réservées. L’aperçu reprend les prix et codes fiscaux de la commande et calcule les taxes à la date de facture.

Le droit d’enregistrer des factures fournisseurs et l’accès en lecture à la commande donnent accès à l’aperçu. La confirmation exige aussi le droit de gérer les commandes. Après vérification, cochez la confirmation et choisissez **Créer le brouillon lié**. Cette opération réserve les quantités. Validez ensuite la facture dans le module Achats pour créer son écriture comptable.

Les lignes et les données de facturation du brouillon lié sont figées. Pour les corriger, supprimez le brouillon et repartez de la commande avec le solde libéré. La validation ou l’annulation d’une facture conserve sa réservation et sa provenance. Les réceptions physiques se gèrent séparément.

### Suivre les réceptions et les factures liées

Ouvrez **Suivi de la facturation** depuis une commande confirmée ou annulée. Pour chaque ligne, l’écran affiche la quantité commandée, le reçu net après corrections, le total réservé à la facturation et le solde à facturer. L’historique paginé contient les brouillons, les factures validées ou annulées et les anciens brouillons dont la suppression a libéré les quantités. Les pièces encore présentes s’ouvrent dans Achats.

Cette consultation exige la lecture de la commande et de la comptabilité. Le reçu net se calcule à partir du registre des réceptions. Une facture annulée conserve sa réservation et sa provenance.
