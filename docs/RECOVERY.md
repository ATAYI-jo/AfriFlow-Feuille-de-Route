# Récupération des données métier AfriFlow

La tâche PostgreSQL de 02 h 15 UTC capture 28 tables explicitement nommées dans la migration business_archive_daily_v1. La lecture se fait dans une transaction cohérente. Toute nouvelle table métier nécessite une décision explicite pour rejoindre cette liste. Le format afriflow-business-v1 est un objet JSON compressé puis chiffré avec pgcrypto. Chaque fichier est plafonné à 16 Mio. Les sept derniers jours de capture réussie sont conservés dans le schéma privé.

À 02 h 25 UTC, une fonction envoie uniquement l’archive chiffrée dans le stockage privé du même projet. Elle relit et compare chaque octet avant de confirmer l’écriture. Le traitement de 02 h 45 UTC réessaie si la confirmation manque. Les sept emplacements de stockage correspondent aux jours de la semaine. Une interruption prolongée du projet peut interrompre les deux tâches.

## Copie externe sur Dropbox

À 02 h 30 UTC, le projet dépose l’archive chiffrée dans le dossier AfriFlow-Recovery-v1 du Dropbox configuré pour les documents. Le traitement de 02 h 50 UTC réessaie si le premier n’a pas abouti. La copie utilise directement l’archive PostgreSQL et ne dépend pas du succès de la copie Storage. La clé de déchiffrement ne quitte pas le coffre pendant le transfert.

Les sept noms day-1.pgp à day-7.pgp correspondent aux jours du lundi au dimanche en UTC. Chaque mise à jour utilise la dernière révision confirmée. Ne pas déplacer ni modifier ces fichiers. En cas de conflit, vérifier la révision et conserver le fichier existant avant toute intervention. Un fichier n’est confirmé qu’après téléchargement et comparaison intégrale des octets. Ce contrôle ne détecte pas une suppression postérieure sur Dropbox.

## Contrôle et restauration

1. Dans l’éditeur SQL du projet, exécuter tools/backup-status.sql. Après 03 h UTC, les trois indicateurs doivent être vrais pour la journée en cours.
2. Exécuter tests/restore-business-archive.sql pour reconstruire les tables dans une transaction temporaire et comparer le contenu ligne par ligne. Le script annule cette transaction et ne remplace aucune table métier.
3. Si la capture a échoué, corriger la cause puis exécuter la commande du traitement quotidien en isolation repeatable read. Une archive déjà enregistrée le même jour est conservée. Pour relancer une copie non confirmée, utiliser SELECT af_recovery.request_copy(). Pour Dropbox, utiliser SELECT af_recovery.request_dropbox() après expiration du ticket de trois minutes.
4. Pour une restauration après perte, récupérer une archive .pgp dans le bucket privé afriflow-recovery-private-v1 ou dans le dossier Dropbox AfriFlow-Recovery-v1 et la clé afriflow_recovery_v1 depuis le coffre sécurisé du propriétaire. La clé doit être sauvegardée séparément de Supabase dans un gestionnaire de mots de passe. Ne jamais la copier dans le dépôt, un ticket ou une conversation.
5. Sur un environnement isolé, déchiffrer avec GnuPG en saisissant la clé uniquement à l’invite protégée. Vérifier le format et la date UTC contenus dans le JSON. Reconstituer le schéma compatible avant de réimporter les données, puis contrôler les références, les règles d’accès et les séquences dans un environnement de test. Rapprocher les identifiants des comptes avant toute remise en production.

## Limites

La suppression du projet peut rendre les deux copies Supabase et la clé du coffre indisponibles. La copie Dropbox exige donc une sauvegarde indépendante de la clé dans un gestionnaire de mots de passe. Les archives ne contiennent ni le schéma complet, ni les comptes Supabase Auth, les facteurs MFA, les secrets des intégrations ou les fichiers binaires de Storage et de Dropbox. Les pièces jointes externes nécessitent une sauvegarde séparée. Ne jamais tester une restauration destructive en production.
