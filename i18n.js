/* Shared French/English interface dictionary. French is the source language. */
(function(root){
"use strict";
const pairs = [
  [
    "Le prix moyen est calculé uniquement avec les prix que tu as saisis. L’évolution mensuelle compte les éditions encore dans ta collection, selon leur date d’ajout ; les ajouts supprimés ne sont pas conservés dans l’historique. Sans compte, les données restent sur cet appareil ; avec un compte, elles sont synchronisées avec le serveur.",
    "The average uses only prices you entered. Monthly history counts editions still in your collection by their addition date. Removed issues are excluded. Without an account, data stays on this device; with an account, it is synced to the server."
  ],
  [
    "dans un livre interactif. Chaque année présente tous les numéros recensés. Les reproductions qui ne sont pas encore vérifiées ne sont pas inventées.",
    "in an interactive book. Each year shows all recorded issues. Unverified reproductions are not fabricated."
  ],
  [
    "Utilise un mot de passe unique. Aucun e-mail n’est demandé ; si tu l’oublies, la récupération n’est pas encore disponible.",
    "Use a unique password. No email is required; password recovery is not yet available."
  ],
  [
    "Les statistiques sont calculées automatiquement à partir de tes numéros et de tes prix enregistrés.",
    "Statistics are calculated automatically from your saved issues and prices."
  ],
  [
    "Choisis la présentation qui te convient. Tu pourras changer de version plus tard.",
    "Choose your preferred layout. You can change it later."
  ],
  [
    "Crée un compte pour retrouver ta collection sur tes appareils.",
    "Create an account to access your collection across devices."
  ],
  [
    "Numéros ajoutés, mois par mois, sur les 12 derniers mois",
    "Issues added each month over the past 12 months"
  ],
  [
    "Merci ! Ton idée a bien été envoyée à l’administration.",
    "Thank you! Your idea has been sent to the administrators."
  ],
  [
    "Ce numéro ne fait pas encore partie de ta collection.",
    "This issue is not yet in your collection."
  ],
  [
    "Retrouve les différentes années du journal",
    "Explore the different years of the newspaper"
  ],
  [
    "Comment veux-tu consulter ta collection ?",
    "How would you like to view your collection?"
  ],
  [
    "Serveur indisponible — données conservées",
    "Server unavailable — data preserved"
  ],
  [
    "Ta collection est associée à ce compte.",
    "Your collection is linked to this account."
  ],
  [
    "Écris une idée un peu plus détaillée.",
    "Please describe your idea in more detail."
  ],
  [
    "Il apparaît en gris dans ce livre.",
    "It appears grey in this book."
  ],
  [
    "Collection complète · 1928 à 1940",
    "Complete collection · 1928 to 1940"
  ],
  [
    "Ce numéro est dans ta collection.",
    "This issue is in your collection."
  ],
  [
    "Mes années les plus complètes",
    "My most complete years"
  ],
  [
    "Prix de chaque exemplaire (€)",
    "Price per copy (€)"
  ],
  [
    "Bienvenue dans ta collection",
    "Welcome to your collection"
  ],
  [
    "Progression de ma collection",
    "Collection progress"
  ],
  [
    "ARCHIVES DU PETIT VINGTIÈME",
    "LE PETIT VINGTIÈME ARCHIVES"
  ],
  [
    "Numéros possédés par année",
    "Owned issues by year"
  ],
  [
    "Évolution de ma collection",
    "Collection history"
  ],
  [
    "Synchronisation en attente",
    "Sync pending"
  ],
  [
    "Ma collection en chiffres",
    "My collection in numbers"
  ],
  [
    "numéro(s) possédé(s) sur",
    "issues owned out of"
  ],
  [
    "Vérification du service…",
    "Checking service…"
  ],
  [
    "Connexion / Inscription",
    "Sign in / Register"
  ],
  [
    "Pas encore de compte ?",
    "No account yet?"
  ],
  [
    "Activer le mode sombre",
    "Enable dark mode"
  ],
  [
    "Collection historique",
    "Historical collection"
  ],
  [
    "numéros recensés pour",
    "recorded issues for"
  ],
  [
    "Activer le mode clair",
    "Enable light mode"
  ],
  [
    "Déverrouiller la page",
    "Unlock page"
  ],
  [
    "Ouvrir ma collection",
    "Open my collection"
  ],
  [
    "Aucun prix renseigné",
    "No recorded prices"
  ],
  [
    "Couverture du numéro",
    "Issue cover"
  ],
  [
    "exemplaires possédés",
    "copies owned"
  ],
  [
    "Filtrer les numéros",
    "Filter issues"
  ],
  [
    "Éditions manquantes",
    "Missing editions"
  ],
  [
    "numéro(s) ajouté(s)",
    "issues added"
  ],
  [
    "Verrouiller la page",
    "Lock page"
  ],
  [
    "Changer de version",
    "Change layout"
  ],
  [
    "Dans la collection",
    "In the collection"
  ],
  [
    "Éditions possédées",
    "Owned editions"
  ],
  [
    "Prix moyen d’achat",
    "Average purchase price"
  ],
  [
    "Date d’acquisition",
    "Acquisition date"
  ],
  [
    "IMAGE INDISPONIBLE",
    "IMAGE UNAVAILABLE"
  ],
  [
    "exemplaire possédé",
    "copy owned"
  ],
  [
    "Version téléphone",
    "Phone version"
  ],
  [
    "Choisir une année",
    "Choose a year"
  ],
  [
    "Total des numéros",
    "Total issues"
  ],
  [
    "Nom d’utilisateur",
    "Username"
  ],
  [
    "Détails du numéro",
    "Issue details"
  ],
  [
    "Quantité possédée",
    "Quantity owned"
  ],
  [
    "de la collection",
    "of the collection"
  ],
  [
    "Détails — numéro",
    "Details — issue"
  ],
  [
    "Créer mon compte",
    "Create my account"
  ],
  [
    "Déjà un compte ?",
    "Already have an account?"
  ],
  [
    "Décris ton idée…",
    "Describe your idea…"
  ],
  [
    "cases par ligne",
    "items per row"
  ],
  [
    "Mes exemplaires",
    "My issues"
  ],
  [
    "TABLEAU DE BORD",
    "DASHBOARD"
  ],
  [
    "Prix renseignés",
    "Recorded prices"
  ],
  [
    "Créer un compte",
    "Create an account"
  ],
  [
    "prix renseignés",
    "recorded prices"
  ],
  [
    "Compte connecté",
    "Signed in"
  ],
  [
    "Envoi en cours…",
    "Sending…"
  ],
  [
    "Se déconnecter",
    "Sign out"
  ],
  [
    "prix renseigné",
    "recorded price"
  ],
  [
    "Ma collection",
    "My collection"
  ],
  [
    "MA COLLECTION",
    "MY COLLECTION"
  ],
  [
    "exemplaire(s)",
    "copies"
  ],
  [
    "Nom ou pseudo",
    "Name or nickname"
  ],
  [
    "Informations",
    "Information"
  ],
  [
    "Mot de passe",
    "Password"
  ],
  [
    "Se connecter",
    "Sign in"
  ],
  [
    "Prix d’achat",
    "Purchase price"
  ],
  [
    "Me connecter",
    "Sign in"
  ],
  [
    "Ce que j’ai",
    "My owned issues"
  ],
  [
    "Mode invité",
    "Guest mode"
  ],
  [
    "Version PC",
    "Desktop version"
  ],
  [
    "Ton compte",
    "Your account"
  ],
  [
    "Exemplaire",
    "Copy"
  ],
  [
    "Édition n°",
    "Edition no."
  ],
  [
    "de l’année",
    "from"
  ],
  [
    "Connecté :",
    "Signed in:"
  ],
  [
    "Mon compte",
    "My account"
  ],
  [
    "Précédent",
    "Previous"
  ],
  [
    "Manquants",
    "Missing"
  ],
  [
    "Connexion",
    "Sign in"
  ],
  [
    "Possédés",
    "Owned"
  ],
  [
    "possédés",
    "owned"
  ],
  [
    "Accueil",
    "Home"
  ],
  [
    "Suivant",
    "Next"
  ],
  [
    "Fermer",
    "Close"
  ],
  [
    "Numéro",
    "Issue"
  ],
  [
    "SOMBRE",
    "DARK"
  ],
  [
    "CLAIR",
    "LIGHT"
  ],
  [
    "Tous",
    "All"
  ]
];
const extra = [
["Le Petit Vingtième — Collection","Le Petit Vingtième — Collection"],
["Mes exemplaires :","My issues:"],
["← Précédent","← Previous"],["Suivant →","Next →"],["Ouvrir ma collection →","Open my collection →"],
["Vendre","Sell"],["Achat","Buy"],["Vente","Sale"],["Demandes et messages","Requests and messages"],
["Vendeur / Acheteur","Seller / Buyer"],["Vendeur","Seller"],["Acheteur","Buyer"],
["Espace vendeur · Changer","Seller area · Switch"],["Espace acheteur · Changer","Buyer area · Switch"],
["Vendre un numéro →","Sell an issue →"],["Que souhaites-tu faire ?","What would you like to do?"],
["Mettre mes exemplaires en vente","List my copies for sale"],["Découvrir les annonces","Browse listings"],["Consulter ma collection","View my collection"],
["Connecte-toi pour publier une annonce.","Sign in to publish a listing."],
["Connecte-toi pour consulter tes demandes et messages.","Sign in to view your requests and messages."],
["Année","Year"],["Toutes les années","All years"],["En vente / réservé","For sale / reserved"],["Rechercher","Search"],["Actualiser","Refresh"],
["En vente","For sale"],["Réservé","Reserved"],["Retiré","Withdrawn"],["Vendu","Sold"],
["En attente","Pending"],["Acceptée","Accepted"],["Refusée","Declined"],["Annulée","Cancelled"],["Terminée","Completed"],
["Action impossible.","Unable to complete the action."],["Chargement des annonces…","Loading listings…"],
["Marquer vendu","Mark as sold"],["Vendre un autre exemplaire","Sell another copy"],["Supprimer l’annonce","Remove listing"],
["Supprimer cette annonce ? Elle ne sera plus visible et les demandes ouvertes seront annulées. Ton numéro restera dans ta collection.","Remove this listing? It will no longer be visible, and open requests will be cancelled. Your issue will stay in your collection."],
["Confirmer que la vente est déjà terminée ? Cela ne réalise aucun paiement et ne modifie pas ta collection.","Confirm that the sale is already complete? No payment will be made and your collection will not be changed."],
["Annonce supprimée.","Listing removed."],["Exemplaire marqué comme vendu.","Copy marked as sold."],
["Prix demandé (€)","Asking price (€)"],["État de l’exemplaire (1 à 10 étoiles)","Condition of the copy (1 to 10 stars)"],
["Choisis une note.","Choose a rating."],["État de l’exemplaire","Condition of the copy"],
["Publier l’annonce","Publish listing"],["En publiant, tu confirmes posséder cet exemplaire. La couverture affichée vient des archives. Ta collection personnelle ne sera pas modifiée.","By publishing, you confirm that you own this copy. The cover shown is from the archives. Your personal collection will not be changed."],
["Publication…","Publishing…"],["Annonce publiée.","Listing published."],["Aucune annonce disponible.","No listings available."],
["Voir l’annonce","View listing"],["Catégorie : journal de collection","Category: collectible newspaper"],
["Couverture d’archive, non photo de l’exemplaire.","Archive cover, not a photograph of the actual copy."],
["Une demande sera envoyée au vendeur. Aucun paiement ne sera effectué.","A request will be sent to the seller. No payment will be made."],
["Demander l’achat","Request to buy"],["Aucune demande pour le moment.","No requests yet."],["Messages","Messages"],
["Accepter","Accept"],["Refuser","Decline"],["Annuler","Cancel"],["Signaler et fermer","Report and close"],
["Réserver ce numéro pour cette demande ? Aucun paiement ne sera effectué.","Reserve this issue for this request? No payment will be made."],
["Signaler cette conversation à l’administration et la fermer ?","Report this conversation to the administrators and close it?"],
["Fermer cette demande ?","Close this request?"],["Messages de la demande","Request messages"],["Envoyer","Send"],
["Message à envoyer","Message to send"],["Échange privé à propos du numéro. Les messages sont prédéfinis ; ne partage pas de coordonnées ou d’informations de paiement.","Private conversation about the issue. Messages are predefined; do not share contact or payment information."],
["Aucun message.","No messages."],["Toi","You"],["Autre collectionneur","Other collector"],["Conversation fermée.","Conversation closed."],
["Ce numéro est-il toujours disponible ?","Is this issue still available?"],["Peux-tu confirmer l’état de ce numéro ?","Can you confirm the condition of this issue?"],
["Est-ce un exemplaire original ?","Is this an original copy?"],["Le numéro est-il complet ?","Is the issue complete?"],["Oui.","Yes."],["Non.","No."],
["L’état indiqué est correct.","The stated condition is correct."],["Je vais vérifier.","I’ll check."],["Merci pour ta réponse.","Thank you for your reply."],
["Je suis toujours intéressé.","I’m still interested."],["Je ne suis plus intéressé.","I’m no longer interested."],
["Récupérer une copie locale","Recover a local copy"],["Déconnexion en cours…","Signing out…"],["Connexion en cours…","Signing in…"],
["La collection est verrouillée par l’administration. Tu peux te déconnecter normalement.","Your collection has been locked by the administrator. You can still sign out normally."],
["Une copie locale non synchronisée est disponible.","An unsynced local copy is available."],
["Base de données non connectée.","Database not connected."],["Service temporairement indisponible. Tu peux réessayer.","Service temporarily unavailable. Please try again."],
["Connexion impossible.","Unable to connect."],["La collection du compte doit être chargée avant de la modifier. Réessaie dans un instant.","Your account collection must be loaded before editing. Try again in a moment."],
["La collection est verrouillée par l’administration. Les numéros enregistrés peuvent toujours être mis en vente.","The collection is locked by the administrator. Saved issues can still be listed for sale."],
["Synchronisation en attente — copie locale conservée","Sync pending — local copy preserved"],
["Les données du compte sont illisibles. Les données de cet appareil sont conservées.","Account data could not be read. Data on this device has been preserved."],
["Compte prêt. Ta collection est synchronisée.","Account ready. Your collection is synced."],
["Restaurer la dernière copie locale ? La collection actuelle sera aussi conservée en copie de sécurité.","Restore the latest local copy? A safety copy of the current collection will also be kept."],
["Copie locale restaurée et synchronisée.","Local copy restored and synced."],["Copie locale conservée.","Local copy preserved."],
["Déconnecté sur cet appareil","Signed out on this device"],["Déconnecté sur cet appareil — copie locale conservée","Signed out on this device — local copy preserved"],
["Déconnecté — copie locale conservée","Signed out — local copy preserved"],["Session expirée — copie locale conservée","Session expired — local copy preserved"],
["Impossible de conserver une copie locale. Tes données n’ont pas été effacées. Réessaie.","Unable to preserve a local copy. Your data has not been erased. Please try again."],
["Copie locale invalide.","Invalid local copy."],["💡 Proposer une idée","💡 Suggest an idea"],
["Une idée pour améliorer le site ?","Have an idea to improve the site?"],["Ta suggestion sera envoyée à l’administrateur. Merci de ne pas inclure d’informations personnelles.","Your suggestion will be sent to the administrator. Please do not include personal information."],
["Ton nom (facultatif)","Your name (optional)"],["Ton idée","Your idea"],["Envoyer mon idée","Send my idea"],["L’envoi n’a pas fonctionné. Réessaie.","Sending failed. Please try again."],
["☑ Possédé","☑ Owned"],["☐ Cocher","☐ Select"],["✓ POSSÉDÉ","✓ OWNED"],["À TROUVER","MISSING"],["DÉTAILS","DETAILS"],
["Prix moyen : non disponible","Average price: unavailable"],["Évolution du prix","Price history"],
["Courbe en attente de plusieurs prix vérifiés","Chart awaiting more verified prices"],["Courbe en attente de plusieurs prix comparables et datés.","Chart awaiting more comparable, dated prices."],
["Je ne peux pas calculer une moyenne fiable avec les résultats actuellement trouvés : Septimus présente surtout des lots d’années complètes, tandis que Leboncoin mélange journaux originaux, livres et reproductions. Ces objets ne sont pas comparables à un numéro isolé.","A reliable average cannot be calculated from the results currently available: Septimus mainly lists complete-year lots, while Leboncoin mixes original newspapers, books and reproductions. These items cannot be compared with a single issue."],
["Le prix ne sera modifié que lorsqu’une nouvelle vente ou annonce comparable sera vérifiée. Le site actuel ne peut pas consulter automatiquement ces sites tous les deux jours.","The price will only be updated when another comparable sale or listing is verified. The current site cannot automatically check these sites every two days."],["Sources :","Sources:"],
// Administration
["Administration — Petit Vingtième","Administration — Petit Vingtième"],["Administration privée","Private administration"],["Déconnexion","Sign out"],
["Connexion administrateur","Administrator sign-in"],["Espace réservé à l'administration du site.","Restricted to site administrators."],
["Code administrateur à 6 chiffres","6-digit administrator code"],["Administration","Administration"],
["Gère les comptes et les sauvegardes.","Manage accounts and backups."],["Comptes","Accounts"],["Sauvegardes","Backups"],["Suggestions","Suggestions"],
["Suggestions des visiteurs","Visitor suggestions"],["Idées envoyées depuis le site. Tes commentaires seront visibles uniquement par toi dans ce panneau.","Ideas submitted from the site. Your comments are visible only to you in this panel."],
["Chargement…","Loading…"],["Sauvegardes Dropbox","Dropbox backups"],["Fichiers présents dans le dossier de sauvegarde de l’application.","Files in the application's backup folder."],
["Prochaine sauvegarde des comptes et collections","Next backup of accounts and collections"],
["Horaires GitHub Actions en UTC : comptes et collections à :29 et :59 de chaque heure ; code et images à 02:59, 05:59, 08:59, 11:59, 14:59, 17:59, 20:59 et 23:59. GitHub peut démarrer un peu après l’horaire prévu. Le zéro signifie que l’exécution est attendue, pas qu’elle est terminée.","GitHub Actions schedule (UTC): accounts and collections at :29 and :59 each hour; code and images at 02:59, 05:59, 08:59, 11:59, 14:59, 17:59, 20:59 and 23:59. GitHub may start slightly after the scheduled time. Zero means the run is expected, not that it is complete."],
["Vérification de la dernière sauvegarde réelle dans Dropbox…","Checking the latest actual backup in Dropbox…"],
["Comptes et collections","Accounts and collections"],["Code et images","Code and images"],["← Retour aux comptes","← Back to accounts"],
["Compte","Account"],["Collection possédée","Owned collection"],["Erreur de connexion.","Connection error."],
["Le serveur ne répond pas après 30 secondes. Réessaie dans un instant.","The server has not responded after 30 seconds. Try again in a moment."],
["Impossible de joindre le serveur. Vérifie ta connexion puis réessaie.","Unable to reach the server. Check your connection and try again."],
["Aucun compte utilisateur pour le moment.","No user accounts yet."],["Actif","Active"],["Suspendu","Suspended"],["Collection gelée","Collection locked"],["Collection modifiable","Collection editable"],["Voir le compte","View account"],
["Numéros possédés","Owned issues"],["Progression sur 599","Progress out of 599"],["Total des prix renseignés","Total recorded prices"],
["Suspendre le compte","Suspend account"],["Réactiver le compte","Reactivate account"],["Débloquer la collection","Unlock collection"],
["Geler la collection","Lock collection"],["Supprimer le compte","Delete account"],["Exemplaires","Copies"],
["Aucun numéro enregistré dans cette collection.","No issues recorded in this collection."],["Connexion…","Signing in…"],
["Horaire atteint — attente de l’exécution GitHub Actions","Scheduled time reached — waiting for GitHub Actions"],
["Prochain lancement programmé de la base (UTC)","Next scheduled database backup (UTC)"],
["Prochain lancement programmé du code et des images (UTC)","Next scheduled code and image backup (UTC)"],
["NON CONFIRMÉE","UNCONFIRMED"],["Aucune sauvegarde de ce type n’est actuellement trouvée dans Dropbox.","No backup of this type is currently found in Dropbox."],
["FICHIER CONFIRMÉ","FILE CONFIRMED"],["EN RETARD","OVERDUE"],["Dernière sauvegarde présente dans Dropbox :","Latest backup present in Dropbox:"],
["Chargement des sauvegardes…","Loading backups…"],["Aucune sauvegarde dans cet onglet pour le moment.","No backups in this tab yet."],
["Heure inconnue","Unknown time"],["Base de données","Database"],["Site","Website"],["Copie de sécurité","Safety copy"],
["Sauvegarde de la base","Database backup"],["Autre fichier","Other file"],["Restaurer le site","Restore website"],
["Dropbox doit être configuré dans les variables privées Render","Dropbox must be configured in Render's private environment variables"],
["Restauration du site à configurer","Website restoration not configured"],["Restaurer (test)","Restore (test)"],
["Ajoute PV_RESTORE_DATABASE_URL dans Render","Add PV_RESTORE_DATABASE_URL in Render"],["Test à configurer","Test not configured"],
["Supprimer","Delete"],["Date inconnue","Unknown date"],["VÉRIFICATION IMPOSSIBLE","UNABLE TO VERIFY"],
["Chargement des suggestions…","Loading suggestions…"],["Aucune suggestion pour le moment.","No suggestions yet."],
["En cours","In progress"],["Visiteur anonyme","Anonymous visitor"],["Décision","Decision"],["Commentaire administrateur","Administrator comment"],
["Enregistrer la réponse","Save response"],["Réponse enregistrée.","Response saved."],
["ATTENTION : cette opération remplacera les comptes et collections du site par ceux de la sauvegarde choisie. Une copie de sécurité de l'état actuel sera créée automatiquement dans Dropbox. Continuer ?","WARNING: This will replace website accounts and collections with those in the selected backup. A safety copy of the current state will be created automatically in Dropbox. Continue?"],
["Pour confirmer, écris exactement : RESTAURER LE SITE","To confirm, type exactly: RESTAURER LE SITE"],
["Restauration terminée. Tu vas être déconnecté de l'administration : reconnecte-toi avec ton code administrateur.","Restoration complete. You will be signed out of administration; sign in again using your administrator code."],
["Restaurer cette sauvegarde uniquement dans la base de TEST ? Le site réel ne sera pas modifié.","Restore this backup in the TEST database only? The live website will not be changed."],
["Mettre cette sauvegarde dans les fichiers supprimés Dropbox ? Elle pourra être récupérée depuis Dropbox pendant sa période de conservation.","Move this backup to deleted files in Dropbox? It can be recovered from Dropbox during its retention period."],
["Sauvegarde supprimée de ce dossier Dropbox.","Backup removed from this Dropbox folder."],
["Suspendre ce compte ? Ses sessions seront déconnectées.","Suspend this account? Its sessions will be signed out."],
["Supprimer définitivement ce compte et sa collection ? Cette action est irréversible.","Permanently delete this account and its collection? This cannot be undone."],
["Accès administrateur refusé.","Administrator access denied."],
// API responses: translate only their display, never server values or control logic.
["Dropbox n'est pas encore configuré sur l'API Render.","Dropbox is not yet configured on the Render API."],
["Dropbox n'a pas accepté la connexion sécurisée.","Dropbox did not accept the secure connection."],
["Connexion requise.","Sign-in required."],["Session expirée. Reconnecte-toi.","Session expired. Please sign in again."],
["Ce compte est suspendu.","This account is suspended."],["Accès administrateur réservé.","Administrator access only."],
["Nom d’utilisateur : 3 à 24 caractères, lettres, chiffres, _ ou -.","Username: 3 to 24 characters, letters, digits, _ or -."],
["Le mot de passe doit contenir entre 10 et 100 caractères.","Password must be between 10 and 100 characters long."],
["Ce nom d’utilisateur est déjà pris.","This username is already taken."],["Connexion administrateur non configurée.","Administrator sign-in is not configured."],
["Trop d’essais. Réessaie dans 15 minutes.","Too many attempts. Try again in 15 minutes."],["Code incorrect.","Incorrect code."],
["Compte administrateur indisponible.","Administrator account unavailable."],["Nom d’utilisateur ou mot de passe incorrect.","Incorrect username or password."],
["Les modifications de cette collection sont temporairement bloquées.","Changes to this collection are temporarily blocked."],
["L’idée doit contenir entre 5 et 1 500 caractères.","The idea must be between 5 and 1,500 characters long."],
["Statut invalide.","Invalid status."],["Le commentaire est trop long.","The comment is too long."],["Suggestion introuvable.","Suggestion not found."],
["Compte introuvable.","Account not found."],["Valeur de gel invalide.","Invalid collection lock value."],["Aucune modification demandée.","No changes requested."],
["Seules les sauvegardes de base de données peuvent être restaurées.","Only database backups can be restored."],
["La base de test n'est pas encore reliée au système de restauration.","The test database is not yet connected to the restoration system."],
["Sécurité : la restauration est autorisée uniquement dans la base de test dédiée.","Security: restoration is allowed only in the dedicated test database."],
["Impossible de télécharger cette sauvegarde Dropbox.","Unable to download this Dropbox backup."],["Format de sauvegarde non reconnu.","Unrecognized backup format."],
["La base de test n'est pas vide. Aucune donnée n'a été remplacée.","The test database is not empty. No data has been replaced."],
["Confirmation de restauration manquante.","Restoration confirmation missing."],
["La base de production ou Dropbox n'est pas configuré sur l'API Render.","The production database or Dropbox is not configured on the Render API."],
["La copie de sécurité automatique n'a pas pu être créée. La restauration est annulée.","The automatic safety copy could not be created. Restoration has been cancelled."],
["Impossible de télécharger cette sauvegarde. La base du site n'a pas été modifiée.","Unable to download this backup. The site database has not been changed."],
["Format de sauvegarde non reconnu. La base du site n'a pas été modifiée.","Unrecognized backup format. The site database has not been changed."],
["Cette ancienne sauvegarde ne contient pas les annonces, échanges ou suggestions. Restauration annulée pour éviter leur perte.","This older backup does not contain listings, conversations or suggestions. Restoration was cancelled to prevent their loss."],
["Cette sauvegarde dépasse les limites de sécurité.","This backup exceeds safety limits."],
["Compte administrateur actuel introuvable. Restauration annulée.","Current administrator account not found. Restoration cancelled."],
["Conflit d'identifiants avec le compte administrateur. Restauration annulée.","ID conflict with the administrator account. Restoration cancelled."],
["Les comptes de cette sauvegarde ne sont pas valides.","The accounts in this backup are invalid."],
["Chemin de sauvegarde refusé.","Backup path rejected."],["Impossible de supprimer la dernière sauvegarde de la base de données.","The last database backup cannot be deleted."],
["Une erreur est survenue. Réessaie plus tard.","An error occurred. Please try again later."],
["Annonce sauvegardée invalide.","Invalid saved listing."],["Identifiant invalide.","Invalid ID."],["Cette annonce ou demande existe déjà.","This listing or request already exists."],
["Un compte collectionneur est requis.","A collector account is required."],["Année invalide.","Invalid year."],["Numéro invalide.","Invalid issue number."],["Page invalide.","Invalid page."],
["Choisis un numéro, un prix valide et un état de 1 à 10.","Choose an issue, a valid price and a condition rating from 1 to 10."],
["Confirme que tu possèdes cet exemplaire.","Confirm that you own this copy."],["Annonce introuvable.","Listing not found."],
["Cette action n'est plus disponible.","This action is no longer available."],["Cette annonce n'est plus disponible.","This listing is no longer available."],
["Tu ne peux pas acheter ta propre annonce.","You cannot buy your own listing."],["Tu as trop de demandes ouvertes.","You have too many open requests."],
["Demande introuvable.","Request not found."],["Cette demande n'est plus disponible.","This request is no longer available."],
["Choisis un message proposé.","Choose a predefined message."],["Cette conversation est fermée.","This conversation is closed."],
["Cette conversation est indisponible.","This conversation is unavailable."],["Cette conversation a atteint sa limite.","This conversation has reached its limit."],
["Données de collection invalides.","Invalid collection data."],["La liste des numéros possédés est invalide.","The list of owned issues is invalid."],
["La collection dépasse 599 numéros.","The collection exceeds 599 issues."],["Un numéro de la collection est invalide.","An issue in the collection is invalid."],
["La collection contient des numéros en double.","The collection contains duplicate issues."],["Les détails de collection sont invalides.","Invalid collection details."],
["Un détail de numéro est invalide.","An issue detail is invalid."],["Une quantité doit être comprise entre 1 et 999.","A quantity must be between 1 and 999."],
["Les prix des exemplaires sont invalides.","Copy prices are invalid."],["Les détails de collection sont trop volumineux.","Collection details are too large."],
["janv.","Jan"],["janv","Jan"],["févr.","Feb"],["mars","Mar"],["avr.","Apr"],["mai","May"],["juin","Jun"],["juil.","Jul"],["août","Aug"],["sept.","Sep"],["oct.","Oct"],["nov.","Nov"],["déc.","Dec"]
];
const dictionary = new Map([...pairs,...extra]);
const months = {"janvier":"January","février":"February","mars":"March","avril":"April","mai":"May","juin":"June","juillet":"July","août":"August","septembre":"September","octobre":"October","novembre":"November","décembre":"December"};
const days = {"lundi":"Monday","mardi":"Tuesday","mercredi":"Wednesday","jeudi":"Thursday","vendredi":"Friday","samedi":"Saturday","dimanche":"Sunday"};
const rules=[
 [/^(\d+) cases par ligne$/,(_,n)=>n+" items per row"],
 [/^(\d+) numéros recensés pour (\d{4})$/,(_,n,y)=>n+" recorded issues for "+y],
 [/^(\d+) numéro(?:\(s\))? possédé(?:\(s\))? sur 599\.$/,(_,n)=>n+" issues owned out of 599."],
 [/^(\d+) numéro\(s\) possédé\(s\) sur 599 · (\d+) exemplaire\(s\) · (.+) renseignés$/,(_,n,c,p)=>n+" issues owned out of 599 · "+c+" copies · "+english(p)+" recorded"],
 [/^([\d.,]+) % de la collection$/,(_,v)=>v.replace(",",".")+"% of the collection"],
 [/^(\d+) exemplaires? possédés?$/,(_,n)=>n+(n==="1"?" copy owned":" copies owned")],
 [/^(\d+) prix renseigné(?:s|\(s\))?$/,(_,n)=>n+(n==="1"?" recorded price":" recorded prices")],
 [/^(\d+ \/ \d+) numéros$/,(_,x)=>x+" issues"],
 [/^(Numéro|Couverture du numéro|Exemplaire) (\d+)$/,(_,a,n)=>dictionary.get(a)+" "+n],
 [/^(Cocher|Décocher) le numéro (\d+) de (\d{4})$/,(_,a,n,y)=>(a==="Cocher"?"Select":"Deselect")+" issue "+n+" from "+y],
 [/^Détails — numéro (\d+) · (\d{4})$/,(_,n,y)=>"Details — issue "+n+" · "+y],
 [/^Édition n° (\d+) — (\d{4})$/,(_,n,y)=>"Edition no. "+n+" — "+y],
 [/^Numéro (\d+) de l’année (\d{4})\.$/,(_,n,y)=>"Issue "+n+" from "+y+"."],
 [/^Connecté : (.+)$/,(_,name)=>"Signed in: "+name],
 [/^Copie locale conservée\. (.+)$/,(_,err)=>"Local copy preserved. "+english(err)],
 [/^N° (\d+) · (\d{4})(.*)$/,(_,n,y,rest)=>"No. "+n+" · "+y+rest],
 [/^Couverture d’archive : (.+)$/,(_,title)=>"Archive cover: "+english(title)],
 [/^(\d+) étoiles sur 10$/,(_,n)=>n+" out of 10 stars"],
 [/^(\d+) sur 10$/,(_,n)=>n+" out of 10"],
 [/^État : (\d+\/10)( · Journal de collection)?$/,(_,rating,category)=>"Condition: "+rating+(category?" · Collectible newspaper":"")],
 [/^État déclaré par le vendeur : (\d+\/10)\.$/,(_,rating)=>"Condition stated by the seller: "+rating+"."],
 [/^Mettre en vente — (.+)$/,(_,title)=>"List for sale — "+english(title)],
 [/^(Vente|Achat) · ([^·]+) · (\d+\/10)$/,(_,action,state,rating)=>(action==="Vente"?"Sale":"Purchase")+" · "+english(state.trim())+" · "+rating],
 [/^(\S+) (\d{4}) : (\d+) numéro\(s\) ajouté\(s\)$/,(_,month,year,n)=>english(month)+" "+year+": "+n+" issues added"],
 [/^Compte créé le (.+)$/,(_,date)=>"Account created on "+date],
 [/^(\d+) numéro\(s\) possédé\(s\) · Créé le (.+)$/,(_,n,date)=>n+" issues owned · Created on "+date],
 [/^(\d{4}) · n° (\d+)$/,(_,y,n)=>y+" · no. "+n],
 [/^(\d+) fichier\(s\) actuellement conservé\(s\) dans cet onglet\. Cette date provient du fichier réel, pas du compte à rebours\.$/,(_,n)=>n+" files currently kept in this tab. This date comes from the actual file, not the countdown."],
 [/^(Base de données|Site) · (.+) Mo$/,(_,type,size)=>english(type)+" · "+size+" MB"],
 [/^(\S+) (\d+) (\S+) (\d{4})$/,(_,day,n,month,y)=>days[day]&&months[month]?days[day]+", "+n+" "+months[month]+" "+y:s],
 [/^Restauration terminée\. (\d+) compte\(s\) restauré\(s\)\. Copie de sécurité créée : (.+)\. Tous les utilisateurs devront se reconnecter\.$/,(_,n,path)=>"Restoration complete. "+n+" accounts restored. Safety copy created: "+path+". All users will need to sign in again."],
 [/^Restauration de test terminée : (\d+) compte\(s\), (\d+) collection\(s\)\.$/,(_,n,c)=>"Test restoration complete: "+n+" accounts, "+c+" collections."],
 [/^Opération Dropbox impossible \((\d+)\)\.$/,(_,code)=>"Dropbox operation failed ("+code+")."]
];
function english(s){
 if(dictionary.has(s))return dictionary.get(s);
 const price=/^([\d\s]+(?:,\d{1,2})?)\s*€$/.exec(s);
 if(price){const amount=Number(price[1].replace(/\s/g,"").replace(",","."));if(Number.isFinite(amount))return new Intl.NumberFormat("en-GB",{style:"currency",currency:"EUR",minimumFractionDigits:price[1].includes(",")?2:0}).format(amount);}
 if(!/[a-zÀ-öø-ÿ]/i.test(s))return s;
 for(const [regex,replace] of rules)if(regex.test(s))return s.replace(regex,replace);
 return s;
}
function translate(value,lang){
 if(lang!=="en"||typeof value!=="string")return value;
 const trimmed=value.trim();
 if(!trimmed)return value;
 return value.replace(trimmed,()=>english(trimmed));
}
if(typeof module==="object"&&module.exports)module.exports={translate};
if(!root.document)return;
const document=root.document, key="pv-interface-language";
let lang="fr";
try{lang=root.localStorage.getItem(key)==="en"?"en":"fr";}catch{}
document.documentElement.lang=lang;
const originals=new WeakMap(), attributes=new WeakMap();
const names=["title","aria-label","placeholder","alt"];
let observer;
const skip="script,style,textarea,[data-no-translate],[data-pv-lang]";
function renderValue(current,record){
 if(!record||current!==record.out)record={source:current,out:current};
 record.out=translate(record.source,lang);
 return record;
}
function refresh(){
 if(!document.body)return;
 if(observer)observer.disconnect();
 document.documentElement.lang=lang;
 const walker=document.createTreeWalker(document.body,root.NodeFilter.SHOW_TEXT);
 let n;
 while((n=walker.nextNode())){
  if(!n.parentElement||n.parentElement.closest(skip))continue;
  const r=renderValue(n.nodeValue,originals.get(n));
  originals.set(n,r);
  if(n.nodeValue!==r.out)n.nodeValue=r.out;
 }
 for(const element of document.querySelectorAll("title")) {
  const r=renderValue(element.textContent,originals.get(element));originals.set(element,r);
  if(element.textContent!==r.out)element.textContent=r.out;
 }
 for(const e of document.querySelectorAll("[title],[aria-label],[placeholder],[alt]")){
  if(e.closest("[data-no-translate],[data-pv-lang]"))continue;
  const records=attributes.get(e)||{};
  for(const name of names){
   if(!e.hasAttribute(name))continue;
   const val=e.getAttribute(name),r=renderValue(val,records[name]);records[name]=r;
   if(val!==r.out)e.setAttribute(name,r.out);
  }
  attributes.set(e,records);
 }
 for(const b of document.querySelectorAll("[data-pv-lang]")){
  const active=b.dataset.pvLang===lang;
  b.setAttribute("aria-pressed",String(active));b.style.fontWeight=active?"bold":"normal";b.style.outline=active?"2px solid #98743b":"none";
 }
 if(observer)observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:names});
}
function change(next){
 lang=next==="en"?"en":"fr";
 try{root.localStorage.setItem(key,lang);}catch{}
 refresh();
}
root.PVLanguage={translate:value=>translate(value,lang),get language(){return lang;},confirm:text=>root.confirm(translate(text,lang)),alert:text=>root.alert(translate(text,lang)),prompt:text=>root.prompt(translate(text,lang))};
function init(){
 observer=new MutationObserver(refresh);
 document.querySelectorAll("[data-pv-lang]").forEach(b=>b.addEventListener("click",()=>change(b.dataset.pvLang)));
 root.addEventListener("storage",e=>{if(e.key===key){lang=e.newValue==="en"?"en":"fr";refresh();}});
 refresh();
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
})(typeof window==="object"?window:globalThis);
