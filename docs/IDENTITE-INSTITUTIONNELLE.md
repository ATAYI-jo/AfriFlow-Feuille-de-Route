# Identité institutionnelle AfriFlow
Le mail professionnel Lark `@afriflow.cc.cd`, une fois créé et vérifié,
remplace le mail personnel comme identité AfriFlow : capsule, annuaire,
invitations et pointages de réunions, Compte Marketplace, statut connecté.
Le mail personnel reste uniquement la clé de connexion/récupération cachée
(Auth inchangé, aucun accès cassé) ; on peut aussi se connecter avec
l'adresse professionnelle (alias vérifié, résolution serveur).
Sans boîte vérifiée, l'adresse personnelle reste affichée le temps de la
création, puis « à relier » jusqu'à l'autorisation Lark par la personne.
Migration à appliquer dans Supabase SQL Editor :
`supabase/migrations/20270102094500_institutional_identity_first.sql`
(ajoute `identity_email` à l'annuaire ; le frontal publié fonctionne sans
elle grâce à `professional_email`, elle rend l'identité explicite côté base).
