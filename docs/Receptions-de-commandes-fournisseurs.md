# Réceptions de commandes fournisseurs

Depuis une commande confirmée, ouvrir **Réceptions de commande**. Réceptionner explicitement une partie ou la totalité restante d’une ligne d’article suivi. Le registre physique et le reçu net sont enregistrés ensemble; confirmer ou annuler commercialement une commande ne crée pas de mouvement de stock.

## Droits et lignes admissibles

Consultation : Commandes, Catalogue, Contacts et Taxes en lecture. Réception et correction : **Commandes et Catalogue en écriture**, Contacts et Taxes en lecture. Comptabilité et Ventes ne sont pas nécessaires. Le modèle Acheteur accorde Catalogue lecture : l’admin doit le passer explicitement à écriture pour permettre les mouvements physiques. Lecture seule garde son plafond. Voir [[Profils-operationnels]] et [[Utilisateurs-et-permissions]].

Une réception vise une ligne à la fois, avec un article actif déjà suivi et la même unité que la commande figée. Les descriptions libres, services non suivis ou unités incompatibles restent visibles mais ne créent pas de stock. Le suivi peut être activé explicitement depuis l’article avant réception, avec l’unité correspondante; aucune activation ou conversion d’unité automatique. Un article archivé doit être réactivé avant réception ou inverse.

Les pièces sont entières; kg/l/m acceptent trois décimales exactes, point ou virgule. Chaque article et ligne garde son unité. Les quantités ne sont pas additionnées entre unités différentes. L’activation et les mouvements restent bornés par les limites du [[Registre-physique-des-stocks]].

## Recevoir une partie ou le restant

1. Sur la ligne, vérifier **Commandé**, **Reçu net**, **Restant à recevoir** et **Stock disponible**.
2. Ouvrir **Recevoir cette ligne**; saisir quantité positive, date physique et motif privé.
3. Choisir **Préparer l’aperçu de réception** et réviser variation, stock avant/après et reçu avant/après.
4. Cocher la confirmation puis **Confirmer le mouvement lié**.

La quantité ne peut dépasser le restant. Le reçu net est la somme des réceptions et de leurs inverses liés; les mouvements manuels du stock ne le changent pas. La date ne peut être future ni précéder le dernier mouvement de l’article, selon l’heure de l’Est. Le stock ne devient jamais négatif et ne dépasse pas la limite par article.

L’aperçu est signé, lié au membre/entreprise/commande/ligne et valable trente minutes. Toute modification du formulaire masque l’aperçu, même après avoir remis la valeur précédente. Tout changement de commande ou d’historique pertinent refuse une ancienne confirmation : recharger et préparer un nouvel aperçu. Même une entrée puis sortie qui rétablit le même solde périme l’aperçu. Les champs saisis restent disponibles après une erreur.

Les tentatives identiques avec le même aperçu ne créent pas de deuxième réception. Deux confirmations concurrentes sur la même commande sont sérialisées; une demande périmée est refusée. La base crée elle-même le mouvement correspondant, contrôle quantité, unité, date, solde et entreprise, et conserve un lien obligatoire un pour un. Un échec annule toute la transaction, y compris mouvement et audit.

## Corriger par inverse lié

Dans l’historique, ouvrir **Corriger par inverse lié** sur une réception non encore inversée. Saisir la date et le motif, préparer l’aperçu puis confirmer. L’inverse porte sur toute la réception d’origine; pour une correction partielle, inverser l’original puis recevoir à nouveau la quantité correcte. L’original reste visible, avec son inverse unique; aucune modification ou suppression de l’historique.

Un inverse retire la quantité physique et réduit le reçu net. S’il rendait le stock négatif, il est refusé : vérifier le stock réellement disponible et les mouvements intervenus depuis la réception. Les gardes du registre s’appliquent aussi aux dates et archives. Un inverse ne peut pas être inversé à son tour.

**Annuler la commande** ferme son parcours commercial sans modifier les quantités déjà reçues. Aucune réception nouvelle après annulation; une correction physique liée demeure possible avec les mêmes droits et contrôles. Le numéro, les prix et l’instantané commercial restent figés. Voir [[Commandes-fournisseurs]].

## Confidentialité et registre Catalogue

Catalogue affiche une origine liée générique et masque la commande d’inverse manuel de ces mouvements. Le serveur et SQL refusent aussi ce contournement, même pour un membre Catalogue écriture qui n’a pas accès aux commandes. Corriger depuis la réception avec un membre autorisé.

Le motif commercial privé, le fournisseur, les prix et les taxes ne sont pas copiés dans le motif du mouvement Catalogue. Son export garde une mention générique liée et les seules données physiques. Les détails de réception et leur audit commercial exigent la lecture Commandes et ses dépendances. Les liens techniques sont bornés à l’entreprise; aucune URL publique de réception ou de CSV n’est créée.

## Historique et copies complètes

L’historique de la commande affiche 50 événements par page, avec ligne, date, quantité, stock avant/après, motif et inverse éventuel. Le reçu et le restant sont calculés depuis le registre immuable; ils ne réécrivent pas la commande.

**Rapport complet, impression et CSV** charge toutes les lignes et tous les événements, jusqu’à 5 000 mouvements. Au-delà, l’export est refusé sans copie partielle. Le rapport précise l’état commercial courant. Les copies concernent les quantités et mouvements, pas une valeur d’inventaire ou une facture.

**Imprimer le rapport complet** utilise une copie claire sans navigation ni contrôles, y compris depuis le thème sombre. Le navigateur permet PDF ou imprimante. **Exporter les réceptions CSV** garde les quantités exactes, les libellés FR/EN, les motifs et tous les événements du rapport, avec protection des cellules contre les formules. Le fichier est créé localement depuis les données privées reçues.

## Limites et mise à jour

Aucune facture fournisseur, réception déduite automatiquement, réservation, valorisation, coût des ventes, paiement ou écriture comptable. Les taxes de la commande et la réception physique ne créent aucun montant de déclaration fiscale. Facturation et valorisation restent des fonctions distinctes. Les anciens mouvements ou commandes ne sont pas reliés rétroactivement.

La [[Mise-a-jour]] habituelle applique `20261209010000_order_receipts` et aligne Prisma. Aucune dépendance, secret ou configuration nouvelle. Le registre `order_receipt`, ses gardes et les liens de stock sont décrits dans [[Schema-de-donnees]]. Windows reste un client du serveur; publier ne met pas ton serveur à jour automatiquement.

## English reference

Open **Order receipts** on a confirmed order. Supplier orders and Catalogue write plus Contacts/Taxes read are required to receive or correct; Accounting is not needed. Receive one tracked line at a time after reviewing and explicitly confirming its signed preview. Net received, remaining amounts and physical stock are exact and atomic. Use a linked inverse to correct an entire receipt, then receive the correct amount if needed. Manual inverses cannot bypass linked receipts, and Catalogue does not receive private commercial reasons, supplier details, prices or taxes. Cancellation closes new receipts but never adjusts stock automatically. Complete private print/CSV reports are limited to 5,000 events. No supplier bill, inventory valuation or journal entry is created.

## Références visuelles

![Rapport privé des réceptions](https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/receptions-commandes-desktop.png)

<img src="https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/receptions-commandes-mobile.png" alt="Réceptions de commande sur mobile" width="412">

![Order receipt report in English and dark theme](https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/receptions-commandes-en-dark-desktop.png)

<img src="https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/receptions-commandes-en-dark-mobile.png" alt="English receipt report on mobile" width="412">

Captures réelles sur des données fictives : commande de 12,375 kg, première réception de 3,125 kg, restant 9,25 kg. Le motif privé affiché appartient au rapport autorisé et ne figure pas dans le registre Catalogue.
