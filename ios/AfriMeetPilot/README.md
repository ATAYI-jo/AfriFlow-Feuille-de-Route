# AfriMeet iOS — pilote isolé

Ce projet prouve la capture système ReplayKit avec LiveKit natif, sans remplacer le site AfriFlow ni participer aux réunions réelles. Il n'est pas distribuable en l'état. Le projet est généré avec XcodeGen, avec LiveKit Swift 2.10.2 épinglé.

- Le bouton de partage affiche le sélecteur officiel iOS ; seul le choix explicite autorise la publication (aucune capture audio, aucun contrôle distant).
- Le ReplayKit Broadcast Upload Extension et l'App Group correspondent au bundle principal. Aucun partage n'est lancé à l'ouverture de l'application, même si Control Center démarrrait une diffusion ; le client annule un démarrage sans demande préalable.
- Aucun jeton dans un lien, fichier ou journal. La saisie SecureField n'a lieu qu'en pilote ; seuls des jetons courts, restreints à `afri-ios-test-*`, à une identité `pilot-*` et à la source `screen_share` sont acceptés par le filtre local. Le serveur LiveKit valide réellement le jeton signé. L'identité ne doit jamais coïncider avec une personne présente dans une salle réelle.
- L'interface affiche l’état de publication et un liseré local si le partage est actif. Lorsque l'utilisateur change d'application, le témoin natif d'iOS reste l'indicateur système ; pas de halo par-dessus les autres applications.

## Validation
1. Générer `xcodegen generate`, choisir un simulateur, `xcodebuild ... test` (signatures désactivées seulement sur simulateur).
2. Enregistrer les identifiants de bundle et l'App Group dans un compte Apple autorisé, puis signer le principal et l'extension. Ne pas supprimer l'App Group, contourner les permissions de l'OS, ou distribuer le binaire non signé.
3. Créer une salle LiveKit d'essai non liée aux données membres. Générer côté serveur un jeton de test de courte durée avec la permission screen_share seule, et un deuxième jeton de réception. Ne jamais copier les secrets LiveKit ou le jeton de production dans la source.
4. Installer sur un vrai iPhone, connecter le récepteur, choisir Partager, confirmer le sélecteur iOS, changer d'app et vérifier la réception. Annuler, arrêter via iOS, quitter, couper le réseau : aucun flux ne doit continuer. Vérifier également l'absence de son et de double présence. Le simulateur ne prouve pas une capture système réelle.
5. Avant toute intégration générale, relier la version iOS à une authentification native par navigateur système et un échange de session à usage unique ; rejoindre la réunion réservée à l'identité authentifiée avec les mêmes contrôles serveur AfriFlow. Ne pas lancer deux clients de même identité ; ni contourner les horaires, l'invitation ou la validation du censeur.

Docs : https://github.com/livekit/client-sdk-swift/blob/2.10.2/Docs/ios-screen-sharing.md ; https://developer.apple.com/help/account/basics/about-your-developer-account
