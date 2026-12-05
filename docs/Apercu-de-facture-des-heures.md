# Aperçu de facture des heures

Depuis **Projets → Registre de projets**, ouvre un projet actif puis **Aperçu de facture des heures**. Cet assistant prépare le montant et les taxes d’une ligne de services à partir d’heures sélectionnées. Le calcul utilise le moteur des [[Brouillons-de-factures]] sans enregistrer de document. Depuis alpha.119, sa confirmation peut créer un brouillon avec réservation : voir [[Brouillons-de-factures-depuis-les-heures]].

## Accès et client

Il faut **Ventes en écriture**, **Comptabilité en lecture**, **Contacts en lecture** et **Taxes en lecture**. Comptabilité couvre ici les droits Projets et Temps. Une surcharge n’accorde pas d’écriture à un membre en lecture seule. Les droits Catalogue et Audit ne sont pas requis.

Le projet doit être actif et lié à un client actif, non anonymisé. Renseigne le client depuis [[Projets-et-heures-liees]] si nécessaire. Un projet archivé reste consultable dans le registre; l’assistant demande sa réactivation. Les sélections d’une autre entreprise ou d’un autre projet sont refusées.

## Sélectionner les heures

1. Choisis **Du** et **Au**, puis **Filtrer les saisies**. Par défaut, la période va du début de l’année à aujourd’hui Toronto. La fin doit être au plus aujourd’hui.
2. Coche explicitement les saisies à inclure. Seules les saisies **facturables et liées** à ce projet, sans réservation active dans Allumi, sont proposées, par date puis identifiant. Chaque ligne montre la date et la durée h:mm.
3. Au-delà de 100 saisies, un message signale la limite. Réduis la période pour consulter les suivantes. Un calcul accepte de 1 à 100 saisies distinctes.
4. Renseigne un **tarif horaire CAD supérieur à zéro**, la date de facture et l’échéance, une description destinée au client, le compte de revenu et le code fiscal.
5. Clique **Calculer l’aperçu**. Vérifie le client, la description, la durée, le tarif, les taxes et le total.

Les noms d’intervenants, activités et notes internes ne sont pas chargés par l’assistant et ne sont pas copiés dans la description. Le texte que tu saisis toi-même reste libre : vérifie-le avant tout partage. Le tarif est propre à ce calcul; il ne modifie aucun tarif de référence de scénario ([[Tarif-et-valeur-indicative-des-heures]]), contrat, produit ou saisie.

Les révisions du projet et de chaque saisie sélectionnée sont revérifiées, notamment après le calcul fiscal. Si le client du projet, sa révision ou une saisie change, recharge la page et revois ta sélection. Les champs et cases restent conservés après un refus. Modifier un champ du formulaire masque immédiatement l’ancien résultat; recalcule pour afficher un aperçu à jour.

## Montant et taxes exacts

L’assistant additionne les minutes sélectionnées, puis calcule **minutes totales × tarif en cents / 60**, arrondi une fois au cent le plus proche, demi-cent vers le haut. Il ne tronque pas une fraction d’heure décimale. La ligne envisagée a une **quantité de 1**, avec ce montant agrégé comme prix, et la description revue par l’utilisateur.

Deux saisies d’une minute à 1,01 CAD/h donnent ensemble 0,03 CAD hors taxes, et non deux lignes de 0,02 CAD. Si le montant arrondi est nul ou dépasse les bornes des factures, l’aperçu est refusé.

Le moteur Ventes valide le client, le compte de revenu actif, le code fiscal actif, ses taxes et leurs taux effectifs à la **date de facture**. Il applique la règle d’arrondi par ligne ou par document de l’entreprise, affichée avec le résultat. L’échéance ne peut pas précéder la facture. Le sous-total, chaque taxe et le total sont calculés en entiers/Decimal, sans nombre flottant.

Exemple : 2:30 à 100 CAD/h donne 250,00 CAD hors taxes. Avec TPS de 5 % et TVQ de 9,975 %, les taxes sont de 12,50 et 24,94 CAD, pour un total de **287,44 CAD**. Vérifie le code fiscal applicable à ton client et à ton service; aucun code n’est choisi automatiquement par l’assistant.

## Portée de l’aperçu

Le résultat est un aperçu au moment du calcul. Il ne sauvegarde ni facture, numéro, réservation d’heures, créance, taxe comptabilisée, envoi ou lien public. Les saisies n’ont pas de statut de facturation : elles peuvent déjà avoir été facturées ailleurs. Cet écran ne constitue donc pas une liste d’heures non facturées et ne garantit pas l’absence de double facturation dans un autre document.

La création atomique d’un brouillon avec réservation est disponible après confirmation avec Comptabilité écriture : voir [[Brouillons-de-factures-depuis-les-heures]]. Le calcul seul reste sans écriture. Ne considère pas l’aperçu comme une facture enregistrée. La valeur indicative d’un scénario ([[Tarif-et-valeur-indicative-des-heures]]) reste un rapport de planification distinct, hors taxes.

## Installation

La [[Mise-a-jour]] habituelle suffit. La création avec réservation applique les migrations décrites dans [[Brouillons-de-factures-depuis-les-heures]]; aucune variable de configuration ou dépendance supplémentaire. Aucun serveur utilisateur n’est mis à jour automatiquement par la publication. Windows reste un client de ton serveur; les essais Chromium automatisés ne remplacent pas les essais physiques Windows, Safari/iPhone et Proxmox.

## Références visuelles

![Aperçu fiscal des heures](https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/apercu-facture-heures-desktop.png)

<img src="https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/apercu-facture-heures-mobile.png" alt="Aperçu fiscal sur téléphone" width="412">

![Time tax preview in English and dark theme](https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/apercu-facture-heures-en-dark-desktop.png)

<img src="https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/apercu-facture-heures-en-dark-mobile.png" alt="Time tax preview on mobile in English" width="412">

Captures réelles sur des données fictives : 2:30 facturables sélectionnées, tarif confirmé de 100 CAD/h, TPS/TVQ et total de 287,44 CAD.
