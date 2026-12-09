# Utilisateurs et permissions

Dans le menu de l’entreprise, **Utilisateurs et permissions** est réservé à ses admins. L’organisation distingue les responsabilités globales du serveur et celles de chaque entreprise. Les profils et accès modulaires s’inspirent des usages des logiciels comptables; ils ne constituent pas une reproduction exacte d’une édition QuickBooks.

| Profil | Accès par défaut |
| --- | --- |
| Super admin | Administrateur de l’instance créé au premier démarrage; peut déléguer l’administration du serveur. Ses accès aux entreprises restent distincts. |
| Admin | Tous les modules de son entreprise, invitations, rôles et permissions. En base : `OWNER`. |
| Utilisateur | Modification des contacts et produits/services; consultation des ventes, comptabilité et taxes; aucun audit par défaut. |
| Lecteur | Consultation; jamais de modification métier, même si une permission « Modification » est sélectionnée. |
| Comptable externe | Opérations comptables et audit; pas de gestion des utilisateurs, des clés Stripe/PayPal, ni du serveur par défaut. |

Le comptable externe a son propre compte et peut appartenir à plusieurs entreprises avec des permissions différentes. « Externe » désigne son rôle : il ne donne aucun accès public ni accès à distance supplémentaire.

## Inviter une personne

1. Saisir son courriel, choisir son rôle et, au besoin, ouvrir **Permissions par module**.
2. Cliquer sur **Inviter un utilisateur**. Copier le code affiché une seule fois, puis le transmettre par un canal privé.
3. La personne ouvre `/invitation` sur votre serveur et saisit ce code. Un nouveau compte choisit son propre mot de passe (12 caractères minimum). Une personne ayant déjà un compte se connecte d’abord avec celui-ci, termine sa double authentification puis revient sur `/invitation`.

Aucun courriel n’est envoyé automatiquement. Le code expire après sept jours. Seule son empreinte est conservée; ni le code ni son empreinte ne figurent dans l’audit. Une nouvelle invitation au même courriel dans la même entreprise invalide la précédente. L’acceptation est unique, y compris lors de deux envois simultanés. Elle ne remplace jamais le mot de passe ou le rôle d’un compte déjà membre.

## Adapter les permissions

Chaque module propose **Selon le rôle**, **Aucun accès**, **Lecture** ou **Modification** : contacts, produits/services, ventes/factures, comptabilité/rapports, taxes et audit. Les règles s’appliquent dans les services et dans PostgreSQL, y compris en accédant directement à une URL.

- La modification des ventes exige la modification de la comptabilité et au minimum la lecture des contacts, produits et taxes, pour créer les écritures cohérentes d’une facture.
- La lecture des ventes exige la lecture des contacts, du catalogue, de la comptabilité et des taxes.
- La lecture ou modification du catalogue exige la lecture de la comptabilité et des taxes; les taxes exigent la lecture de la comptabilité.
- L’audit exige au minimum la lecture de tous les modules : il peut contenir leur historique.
- Les admins gardent tous les droits; les lecteurs restent plafonnés à la lecture. La gestion des utilisateurs, l’anonymisation, la clôture/réouverture privilégiée et les clés des intégrations restent réservées aux admins.

Un module masqué ne supprime pas ses données déjà présentes dans les documents d’un autre module : par exemple, une facture conserve son identité client comptable.

## Modifier ou retirer un accès

Enregistrer un nouveau rôle ou des permissions prend effet à la requête suivante, sans attendre la déconnexion. **Retirer l’accès** demande confirmation et retire uniquement l’adhésion à l’entreprise : le compte global, les autres entreprises, les écritures et l’audit restent conservés. Les invitations émises par un admin retiré ou rétrogradé sont révoquées.

On ne modifie pas son propre accès dans cet écran; un autre admin le fait. La base protège également le dernier admin de l’entreprise. Une invitation peut être révoquée séparément tant qu’elle n’a pas été acceptée.

## Administration du serveur

Le super admin peut ouvrir **Accès global au serveur** dans la fiche d’un membre et confirmer son propre mot de passe pour accorder ou retirer ce droit. Il donne accès aux sauvegardes **de toutes les entreprises**, aux paramètres non secrets, au journal d’administration et aux mises à jour du serveur. Un admin d’entreprise ne peut pas se l’accorder lui-même. Voir [[Administration-serveur]].

## Captures

![Permissions ordinateur](images/utilisateurs-permissions-desktop.png)
![Membres sur téléphone](images/utilisateurs-membres-mobile.png)
![Users and permissions](images/utilisateurs-en-desktop.png)

## Navigation selon les droits

Le menu latéral, les onglets et les raccourcis des espaces d’activité affichent uniquement les destinations autorisées. Par exemple, un comptable externe voit les transactions bancaires mais pas les intégrations réservées aux admins. L’âge des comptes clients exige les accès aux ventes et à la comptabilité.

Après un changement de permissions, recharger la page actualise les menus. Un espace financier interdit est également refusé par son adresse directe. Les espaces de fonctionnalités prévues restent identifiés comme tels; leur présence n’accorde aucun droit comptable.

![Navigation avec accès limité aux contacts — ordinateur](images/navigation-restreinte-desktop.png)
![Navigation avec accès limité aux contacts — téléphone](images/navigation-restreinte-mobile.png)

## Catalogue et sources fiscales

**Catalogue en écriture** permet de créer, modifier et archiver les produits/services. Les champs de base restent modifiables sans accès à la Comptabilité ou aux Taxes; leurs références existantes sont conservées. Changer ou retirer un compte exige **Comptabilité en lecture**; changer ou retirer un code fiscal exige **Taxes en lecture**. Un droit d’écriture fiscale n’est pas requis pour gérer un produit.

[[Sources-fiscales-officielles]] exige **Taxes en lecture** pour consulter les taux. La création de nouvelles taxes et d’un code importé exige **Taxes en écriture** et **Comptabilité en lecture**, avec choix des comptes et confirmation. Elle ne donne aucun droit supplémentaire sur les ventes, le catalogue ou le serveur.

## Devis

Ventes en lecture permet le suivi et l’impression des [[Devis]], y compris les coordonnées figées à leur remise. Préparer, modifier, remettre ou convertir exige Ventes en écriture, Contacts/Comptabilité/Taxes en lecture et Catalogue en lecture si un article est utilisé. L’écriture Comptabilité n’est pas requise pour le seul devis ou la création de sa facture brouillon. Réponses et annulations exigent Ventes en écriture. Le client d’une facture liée reste protégé en service et en SQL.

La lecture des factures avec Ventes reste possible si les répertoires Contacts ou Taxes sont masqués : les données actuelles du contact ne sont pas complétées, et les libellés fiscaux non accessibles sont remplacés par « Taxe ». Les montants portés par la pièce restent visibles selon son droit financier.

## Récurrences

Le suivi des [[Factures-recurrentes]] relève de Ventes en lecture. Création et génération exigent Ventes en écriture et Contacts/Comptabilité/Taxes en lecture, plus Catalogue en lecture si des articles sont repris. Pause et annulation exigent Ventes en écriture. Aucune délégation Comptabilité en écriture n’est nécessaire pour préparer un brouillon; sa validation reste une action distincte.

Les [[Relances-clients]] exigent Ventes et Comptabilité en lecture pour la file et l’aperçu, puis Ventes en écriture et Comptabilité en lecture pour envoyer. L’historique des courriels, y compris le solde rappelé, est visible avec Ventes en lecture; aucune validation comptable n’est réalisée.

L’[[Envoi-des-devis]] utilise les coordonnées, lignes et taxes figées. Aperçu et historique : Ventes en lecture; envoi : Ventes en écriture, sans droit Contacts, Comptabilité ou Taxes supplémentaire. La finalisation conserve ses contrôles de références.


## Migration QuickBooks

L’action `migration.manage` est réservée à `OWNER`, l’administrateur d’entreprise; elle ne peut pas être accordée aux autres profils par une simple permission de module. Les actions Contacts, Catalogue ou Comptabilité et la lecture des références sont aussi contrôlées selon le lot. L’historique suit la même restriction. Voir [[Migration-QuickBooks]].

Le [[Carnet-de-kilometrage]] utilise les droits du module **Comptabilité** : lecture pour consulter/exporter tous les trajets partagés, y compris personnels, écriture pour créer/modifier/supprimer. Aucun accès Contacts/Ventes/Taxes n’est requis. Les rôles en lecture seule restent plafonnés même si une surcharge demande l’écriture; une autorisation retirée est revérifiée à chaque action.

Les [[Contrats-et-signatures]] utilisent Ventes : lecture pour les documents et preuves, écriture pour modèles, contrats et publication/envoi/révocation. Le rôle lecture seule ne reçoit pas le lien récupérable. Les accès externes reposent sur un lien privé révocable/expirable, sans session utilisateur; ils ne créent aucune appartenance à l’entreprise.

## Projets et heures liées

[[Projets-et-heures-liees]] et le carnet utilisent Comptabilité lecture/écriture. Choisir, changer ou retirer le client du projet exige aussi Contacts lecture; les données client ne sont pas renvoyées à la page sans cet accès. Les autres champs restent gérables avec Comptabilité écriture en conservant le lien. Le rôle lecture seule est plafonné. Aucune permission Ventes, Taxes ou Audit supplémentaire n’est nécessaire pour ces parcours.

[[Contribution-financiere-des-projets]] : Comptabilité lecture pour rapport/aperçu/CSV/impression, écriture pour classer/déplacer/détacher une écriture entière après confirmation. L’écran de préparation demande écriture. Les permissions Contacts/Ventes/Taxes/Audit ne sont pas nécessaires; aucun mémo, coordonnée ou contenu de pièce n’est renvoyé par ces vues. Lecture seule reste plafonnée, RLS et révisions sont contrôlées à chaque action.

[[Classement-des-projets-depuis-le-journal]] réutilise Comptabilité lecture pour voir l’affectation courante, écriture pour préparer/confirmer la destination et détacher. Les contre-passations renvoient à leur originale; aucune permission Contacts/Ventes/Taxes/Audit nouvelle ni modification des droits du journal.

[[Budgets-des-projets]] : Comptabilité lecture pour liste/comparaison/CSV/impression; écriture pour créer/modifier sur un projet actif, lecture seule plafonnée. Aucun droit Contacts/Ventes/Taxes/Audit supplémentaire. Projets archivés en consultation, dates/projet fixes, révisions et audit sans suppression.

[[Objectifs-de-temps-des-projets]] : objectifs facturables/non facturables facultatifs sur les scénarios de projet, réalisé des saisies explicitement liées à leur date jusqu’à aujourd’hui, écarts h:mm et exports/impression de synthèse. Comptabilité lecture/écriture, révision partagée et aucun coût horaire ou mouvement financier automatique.

[[Tarif-et-valeur-indicative-des-heures]] : tarif horaire facultatif du scénario, valeur hors taxes des minutes facturables liées et écarts entre montants arrondis. Révision partagée, Comptabilité lecture/écriture, CSV privé et impression; sans statut de facturation ni création de facture ou écriture.

[[Apercu-de-facture-des-heures]] : sélection explicite de 1 à 100 saisies facturables liées, tarif confirmé, compte de revenu et code fiscal, puis aperçu exact selon le moteur Ventes. Révisions et droits modulaires vérifiés, sans notes internes ni création de facture ou réservation; aucun statut d’heures non facturées.

Depuis alpha.119, [[Brouillons-de-factures-depuis-les-heures]] crée un brouillon après confirmation de l’aperçu, avec réservation atomique des saisies et ligne figée. La suppression du brouillon libère les heures et conserve l’historique; validation et annulation les gardent réservées. Ventes et Comptabilité écriture requis pour créer/supprimer; aucune écriture avant validation.

[[Heures-reservees-dans-le-carnet]] affiche la réservation dans le carnet et la fiche, même sans Ventes. La fiche masque les commandes indisponibles et une action périmée reçoit un refus explicite. Aucune donnée de facture supplémentaire; CSV/impression et totaux de durées conservés.

[[Factures-de-temps-et-projets]] : les nouvelles validations de factures issues du temps classent leur écriture au projet de provenance actif, avec Ventes et Comptabilité écriture; les contre-passations héritent du classement courant. Aucun rattrapage des anciennes factures ni extension des droits.

[[Avoirs-des-factures-de-temps-et-projets]] : les nouveaux avoirs de factures issues du temps reprennent le classement courant source à leur validation puis gardent leur propre classement. Projet archivé : refus atomique; source détachée : pas de projet automatique. Les autres avoirs restent à classer manuellement.

[[Registre-physique-des-stocks]] : suivi facultatif des quantités par article, unité fixe, entrées/sorties motivées et inverses immuables, stock négatif refusé, pagination et CSV complet borné. Droits Catalogue; aucune valorisation, comptabilisation ou déduction automatique depuis les factures.

[[Seuils-et-surveillance-des-stocks]] : consultation et export avec Catalogue lecture, réglage confirmé d’un article actif avec Catalogue écriture. Les plafonds de lecture seule et l’isolation tenant restent appliqués; aucun droit financier ajouté.

[[Apercu-de-commande-fournisseur]] : proposition privée en CAD, jusqu’à 50 lignes, prix d’achat explicites et taxes effectives exactes, impression/CSV marqués non enregistrés/non envoyés. Lectures Comptabilité/Contacts/Catalogue/Taxes requises; aucune commande persistante, réception ou écriture créée.

## Commandes fournisseurs indépendantes

Le module Commandes fournisseurs est désactivé par défaut hors admins. Accorder lecture/écriture explicitement avec Contacts, Catalogue et Taxes lecture. Il permet un profil acheteur sans Comptabilité; pour ce profil désactiver Ventes et Audit selon les dépendances existantes. Lecture seule reste plafonnée. Les événements d’audit des commandes/compteur sont masqués sans accès commercial et ses dépendances, même pour un auditeur financier. Les autres permissions et dépendances gardent leur comportement. Voir [[Commandes-fournisseurs]].

## Modèles ajustables de permissions

[[Profils-operationnels]] : Catalogue/Stocks écriture ou lecture seule, et Acheteur. Chaque modèle remplit uniquement le rôle et les sept niveaux du formulaire courant, puis nécessite enregistrement ou invitation. Catalogue/Stocks peut être accordé seul sans Comptabilité/Taxes; les références financières/fiscales restent protégées et les dépendances des autres modules conservées. Les délégations serveur restent distinctes.

## Réceptions de commandes

[[Receptions-de-commandes-fournisseurs]] : consultation avec Commandes et ses lectures dépendantes; réception/correction avec Commandes et Catalogue écriture, Contacts/Taxes lecture, sans Comptabilité. Le modèle Acheteur nécessite un passage explicite de Catalogue lecture à écriture. Les plafonds lecture seule restent appliqués. Le registre Catalogue ne dévoile pas le motif commercial privé et ne permet pas de contourner les inverses liés.
