# Profils opérationnels

Dans **Utilisateurs et permissions**, ouvrir **Permissions par module** sur la fiche du membre ou dans l’invitation. Trois modèles remplissent le rôle et les sept niveaux de ce formulaire. Les champs restent ajustables; choisir ensuite **Enregistrer les accès** ou **Inviter un utilisateur**. Cliquer un modèle n’enregistre rien et ne modifie pas les autres formulaires. Si la sauvegarde ou l’invitation est refusée, le rôle, les niveaux et le courriel saisis restent disponibles pour correction.

## Choisir un modèle

| Modèle | Rôle rempli | Accès explicites |
| --- | --- | --- |
| Catalogue et stocks — écriture | Utilisateur | Catalogue écriture; Contacts, Ventes, Comptabilité, Taxes, Audit et Commandes à aucun. |
| Catalogue et stocks — lecture seule | Lecture seule | Catalogue lecture; les six autres modules à aucun. |
| Commandes fournisseurs — acheteur | Utilisateur | Commandes écriture, Contacts/Catalogue/Taxes lecture; Ventes, Comptabilité et Audit à aucun. |

Les modèles remplacent les champs déjà saisis, y compris le rôle. Vérifier avant d’enregistrer, notamment si le membre avait d’autres responsabilités. Ils n’ajoutent pas de nouveaux rôles dans la base et ne changent pas automatiquement les membres ou invitations existants. Le rôle Lecture seule garde son plafond même si un niveau écrit est ensuite sélectionné; changer explicitement de rôle pour accorder une écriture.

Le modèle est un point de départ. Après l’avoir rempli, les dépendances des niveaux modifiés sont revérifiées par le serveur. Par exemple, activer Ventes exige ses lectures Contacts/Catalogue/Comptabilité/Taxes et Ventes écriture exige Comptabilité écriture. Audit conserve ses dépendances financières. Taxes nécessite Comptabilité, sauf dans le profil de commandes avec ses lectures nécessaires. Catalogue/Stocks peut désormais être accordé seul.

## Catalogue et stock sans accès financier

Le profil Catalogue écriture peut créer des produits/services avec des champs de base, modifier nom, description, code et prix de vente, archiver/réactiver un article, activer son suivi physique, enregistrer des entrées/sorties motivées, leurs inverses et ses seuils. Ce modèle n’est donc pas limité à la consultation ou aux seules quantités. Voir [[Registre-physique-des-stocks]] et [[Seuils-et-surveillance-des-stocks]].

Les références comptables et fiscales déjà présentes sur un article restent conservées. Les sélecteurs correspondants ne sont pas proposés sans les lectures nécessaires. Une requête falsifiée qui tente de modifier ou effacer ces références est refusée dans les services et par les règles SQL. Pour en modifier une, l’admin doit accorder la lecture de son module; aucun droit de validation d’écriture n’est ajouté par Catalogue.

Sans Comptabilité, les pages financières et le grand livre sont inaccessibles; sans Taxes ou Commandes, leurs pages ne sont pas offertes. Catalogue lecture permet les fiches, le stock et ses exports; les commandes de mutation sont masquées et le serveur refuse les tentatives. Les quantités, dates et soldes restent contrôlés par le registre. Aucun mouvement n’est créé en sélectionnant un modèle.

## Acheteur et administration

Le modèle Acheteur prépare les permissions du parcours [[Commandes-fournisseurs]] sans accès au grand livre. Catalogue est en lecture : ce modèle ne donne pas la gestion du stock. La confirmation d’une commande ne crée aucune réception ou facture.

Seul l’admin de l’entreprise peut inviter ou modifier ses membres. Les modèles ne changent ni le statut de super admin ni les délégations globales d’accès au serveur; une délégation existante se gère séparément dans l’action réservée au super admin. Voir [[Utilisateurs-et-permissions]]. Les règles d’entreprise et les événements d’audit de permission restent appliqués.

La mise à jour habituelle suffit : aucune migration, dépendance ou variable d’environnement nouvelle. L’installation et Windows restent inchangés. Voir [[Mise-a-jour]].

## English reference

Use an editable template in **Users and permissions → Module permissions** for a member or invitation. **Catalogue and stock — edit** grants Catalogue write with all six other modules explicitly denied. **View only** uses the Read only role and Catalogue read. **Buyer** grants Supplier orders write and Contacts/Catalogue/Taxes read, with no Accounting, Sales or Audit. Templates only fill the current form; review and save or invite. Existing financial defaults are preserved, forged changes are refused, and server administration remains separate. Supplier order receiving is still a separate function.

## Références visuelles

![Permissions opérationnelles ajustables](https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/profils-operationnels-desktop.png)

<img src="https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/profils-operationnels-mobile.png" alt="Modèles de permissions sur mobile" width="412">

![Operational permission templates in English and dark theme](https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/profils-operationnels-en-dark-desktop.png)

<img src="https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/profils-operationnels-en-dark-mobile.png" alt="English permission templates on mobile in dark theme" width="412">

Captures réelles d’un membre fictif. Les contrôles d’accès au serveur restent une action séparée et ne sont pas activés par ces modèles.
