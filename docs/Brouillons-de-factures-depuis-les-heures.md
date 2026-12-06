# Brouillons de factures depuis les heures

Depuis un projet actif lié à un client, ouvre [[Apercu-de-facture-des-heures]], sélectionne les saisies, confirme le tarif, le compte de revenu et le code fiscal, puis calcule l’aperçu. **Créer le brouillon et réserver les heures** enregistre ensuite une facture brouillon à partir de cet aperçu, après confirmation explicite.

## Confirmer l’aperçu

La consultation de l’assistant demande Ventes écriture, Comptabilité lecture, Contacts lecture et Taxes lecture. Pour **créer** le brouillon, il faut aussi **Comptabilité écriture**, qui couvre les actions Projets et Temps. La lecture seule reste plafonnée, même avec des surcharges. Catalogue et Audit ne sont pas requis.

1. Vérifie le client, la description destinée au client, les dates, les durées, le tarif et chaque taxe de l’aperçu.
2. Coche **Je confirme cet aperçu et la réservation de ces heures pour ce brouillon**.
3. Clique **Créer le brouillon et réserver les heures**. Le brouillon s’ouvre avec son sous-total, ses taxes et son total.

Le calcul seul ne crée rien. L’aperçu est valable trente minutes et lié à ton compte, à l’entreprise, au projet et à la sélection. Il ne peut pas être transféré à un autre compte. Si le projet, le client, les durées, les révisions, les taxes ou la règle d’arrondi ont changé, recalcule un aperçu et confirme à nouveau. La confirmation des mêmes données renvoie le même brouillon en cas de double clic ou de nouvelle tentative après une réponse réseau perdue.

Une seule ligne de quantité un reprend le montant agrégé exact : **total des minutes × tarif horaire en cents / 60**, arrondi une fois au cent, demi-cent vers le haut. Les taxes restent celles du moteur Ventes à la date de facture. Le tarif ne change pas les scénarios, contrats ou produits. La description est celle que tu as vérifiée; si le client doit voir la durée ou le tarif dans sa facture, indique-les dans ce texte avant de calculer l’aperçu. Intervenants, activités et notes internes ne sont jamais copiés automatiquement.

## Heures réservées

Le brouillon et les liens des heures sont créés ensemble, avec leurs instantanés de durée, date et révision. Aucun brouillon partiel n’est conservé si une saisie n’est plus disponible. Une saisie ne peut avoir qu’une réservation active : deux confirmations concurrentes ne peuvent pas l’attribuer à deux factures.

Les saisies réservées disparaissent des choix de cet assistant. Elles restent dans [[Carnet-de-temps]] et les rapports de projets, mais toute modification ou suppression est refusée, y compris une modification de note ou de rattachement. Cette protection reste active pour un utilisateur qui n’a plus accès à Ventes.

La réservation est propre à ce parcours Allumi. Des heures peuvent avoir été facturées manuellement ou dans un autre logiciel auparavant; cette fonction ne découvre pas ces documents. Le caractère **Facturable** reste une intention et ne prouve pas qu’une heure n’a jamais été facturée ailleurs.

## Brouillon figé et suppression

Le brouillon affiche un message expliquant sa provenance. Sa ligne et ses champs ne peuvent pas être remplacés dans l’éditeur général. Pour changer le tarif, la description, le client, les dates, le compte ou le code fiscal :

1. Avec **Ventes et Comptabilité en écriture**, ouvre **Supprimer le brouillon**, puis confirme sa suppression.
2. Les réservations sont libérées avec la suppression. Les heures redeviennent disponibles et modifiables.
3. Retourne au projet et prépare un nouvel aperçu avec les données corrigées.

L’historique des réservations et les instantanés restent audités après la suppression; les liens actifs sont retirés. Réutiliser l’ancien aperçu du brouillon supprimé est refusé : il faut recalculer. Une suppression refusée ou interrompue ne libère pas partiellement les heures.

## Validation et annulation

La création ne génère aucune écriture comptable, créance, numéro définitif, facture envoyée ou paiement. Utilise la validation habituelle de [[Brouillons-de-factures]] après révision; l’envoi reste explicite dans [[Envoi-des-factures]].

Depuis alpha.121, les nouvelles validations rattachent automatiquement l’écriture au projet de provenance actif : voir [[Factures-de-temps-et-projets]]. Les factures déjà validées ne sont pas reprises; le classement explicite de [[Classement-des-projets-depuis-le-journal]] reste disponible.

Après validation, les heures restent réservées et protégées. L’**annulation** comptable de la facture conserve aussi ces réservations : elle ne réactive pas silencieusement des heures qui pourraient être facturées deux fois. La libération contrôlée après annulation reste hors de ce parcours; ne considère pas une annulation comme une autorisation de refacturer automatiquement.

## Installation et garanties techniques

La mise à jour applique les migrations `20261205010000_project_time_invoice_reservations` et `20261205011000_time_invoice_guard_identity`. Elles ajoutent les instantanés et liens actifs, l’unicité par saisie, l’audit, les politiques tenant/modules et les gardes de cohérence différées. Les gardes du carnet et des factures restent efficaces même lorsqu’un module masque la provenance au membre. Les liens inter-entreprises sont refusés. Aucun réglage ou dépendance supplémentaire.

La [[Mise-a-jour]] habituelle s’applique; publier une version ne modifie pas ton serveur automatiquement. Windows reste un client connecté. Les tests automatisés Chromium et les installations natives AMD64/ARM64 sont distincts des essais physiques Windows, Safari/iOS et Proxmox.

## Références visuelles

![Brouillon créé depuis les heures](https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/heures-brouillon-desktop.png)

<img src="https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/heures-brouillon-mobile.png" alt="Brouillon et heures réservées sur téléphone" width="412">

![Time invoice draft in English and dark theme](https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/heures-brouillon-en-dark-desktop.png)

<img src="https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/heures-brouillon-en-dark-mobile.png" alt="Reserved time draft on mobile in English" width="412">

Captures réelles sur des données fictives : 2:30 sélectionnées, tarif de 100 CAD/h, TPS/TVQ, total de 287,44 CAD, brouillon non validé.

[[Heures-reservees-dans-le-carnet]] affiche la réservation dans le carnet et la fiche, même sans Ventes. La fiche masque les commandes indisponibles et une action périmée reçoit un refus explicite. Aucune donnée de facture supplémentaire; CSV/impression et totaux de durées conservés.
