# Carnet de temps partagé

Ouvre **Projets → Carnet de temps**, puis **Nouvelle saisie de temps**. Le carnet est partagé dans l’entreprise : les personnes autorisées voient les mêmes saisies. Les droits **Comptabilité** pilotent l’accès : lecture pour consulter/exporter, écriture pour créer, modifier ou supprimer. Un rôle lecture seule reste plafonné même si une surcharge demande l’écriture.

## Enregistrer les heures

Renseigne la date du travail, le **Projet ou dossier**, l’**Intervenant déclaré**, l’activité, une note interne facultative et le caractère **Facturable** ou **Non facturable**. Tu peux renseigner explicitement le code d’un projet enregistré (voir [[Projets-et-heures-liees]]); sinon, le projet reste un libellé libre. L’intervenant reste déclaré, sans compte salarié associé.

La durée accepte **h:mm** ou des minutes entières : `1:30` et `90` représentent exactement 90 minutes. Les heures décimales comme `1,5` ou `1.5` sont refusées. Chaque saisie est limitée à **1 minute à 24:00**. La date ne peut pas dépasser aujourd’hui à Toronto. Les calculs utilisent des minutes entières, sans arrondi monétaire.

Les libellés projet/intervenant/activité sont limités à 120/80/200 caractères; la note est facultative et limitée à 200 caractères. Les caractères de contrôle sont refusés. Après une erreur, les champs restent renseignés.

## Filtrer et exporter

Choisis une plage inclusive de 366 jours maximum, un code de projet enregistré, un libellé de projet et/ou le type de facturation. La recherche projet ignore la casse et traite les caractères `%`, `_` et `\` littéralement. Les totaux facturable/non facturable portent sur **tout le filtre**, même lorsque la liste dépasse une page. L’écran affiche les durées en h:mm et 50 lignes par page.

**Exporter le CSV complet** reprend toutes les lignes filtrées, jusqu’à 5 000. Le CSV UTF-8 est privé, dans la langue de l’interface, avec **durées et totaux en minutes entières**. Les libellés et notes internes y figurent : conserve le fichier de façon appropriée. L’export est bloqué au-delà du plafond; réduis alors les filtres.

## Modifier ou supprimer

La fiche permet la modification ou une suppression avec confirmation explicite. Les créations, modifications et suppressions sont auditées. Une révision empêche d’écraser la modification d’un collègue : recharge une fiche périmée avant de réessayer. La note saisie reste disponible après refus. La suppression conserve la piste d’audit et ne touche pas aux écritures comptables.

## Limites

Le carnet ne crée ni facture, paiement, salaire ou écriture. Aucun tarif ni valorisation financière n’est calculé. Il ne comporte pas de chronomètre, d’heures de début/fin, de contrôle de chevauchement ou de total quotidien par personne ni d’approbation des heures. Plusieurs saisies peuvent donc représenter plus de 24 heures pour un même libellé de personne; ce carnet est déclaratif. Facturation, paie, coûts et rentabilité de projets restent des fonctionnalités distinctes.

## Références visuelles

![Carnet de temps partagé](https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/carnet-temps-desktop.png)

<img src="https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/carnet-temps-mobile.png" alt="Carnet de temps sur téléphone" width="412">

![Time log in English and dark theme](https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/carnet-temps-en-dark-desktop.png)

<img src="https://raw.githubusercontent.com/wiki/Installation-04/Allumi/images/carnet-temps-en-dark-mobile.png" alt="Time log on mobile in English" width="412">

Toutes les captures utilisent des données fictives. Voir aussi [[Utilisateurs-et-permissions]] et [[Piste-d-audit]].

[[Impression-du-temps]] : copie filtrée complète jusqu’à 1 000 saisies, toutes pages et notes internes incluses, durées exactes, papier paysage clair et PDF navigateur. Les données sont relues à l’ouverture, sous Comptabilité lecture.

[[Projets-et-heures-liees]] : registre facultatif, code stable, client sous droits Contacts et noms historiques conservés. Aucun rattachement automatique des anciennes saisies; détachement confirmé.

[[Objectifs-de-temps-des-projets]] : objectifs facturables/non facturables facultatifs sur les scénarios de projet, réalisé des saisies explicitement liées à leur date jusqu’à aujourd’hui, écarts h:mm et exports/impression de synthèse. Comptabilité lecture/écriture, révision partagée et aucun coût horaire ou mouvement financier automatique.

[[Tarif-et-valeur-indicative-des-heures]] : tarif horaire facultatif du scénario, valeur hors taxes des minutes facturables liées et écarts entre montants arrondis. Révision partagée, Comptabilité lecture/écriture, CSV privé et impression; sans statut de facturation ni création de facture ou écriture.

[[Apercu-de-facture-des-heures]] : sélection explicite de 1 à 100 saisies facturables liées, tarif confirmé, compte de revenu et code fiscal, puis aperçu exact selon le moteur Ventes. Révisions et droits modulaires vérifiés, sans notes internes ni création de facture ou réservation; aucun statut d’heures non facturées.

Depuis alpha.119, [[Brouillons-de-factures-depuis-les-heures]] crée un brouillon après confirmation de l’aperçu, avec réservation atomique des saisies et ligne figée. La suppression du brouillon libère les heures et conserve l’historique; validation et annulation les gardent réservées. Ventes et Comptabilité écriture requis pour créer/supprimer; aucune écriture avant validation.

[[Heures-reservees-dans-le-carnet]] affiche la réservation dans le carnet et la fiche, même sans Ventes. La fiche masque les commandes indisponibles et une action périmée reçoit un refus explicite. Aucune donnée de facture supplémentaire; CSV/impression et totaux de durées conservés.
