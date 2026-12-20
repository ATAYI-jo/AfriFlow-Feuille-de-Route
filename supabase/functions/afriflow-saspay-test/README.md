# SasPay : essai administrateur uniquement

Cette fonction utilise uniquement l'API sandbox et refuse les clés autres que celles de test. Configurer le secret serveur `AFRIFLOW_SASPAY_SANDBOX_KEY` dans Supabase, jamais dans le navigateur ou dans Git. Conserver la vérification JWT. La création demande un compte administrateur vérifié qui satisfait la règle de double authentification AfriFlow.

La page hébergée de test concerne une commande fictive de 5 000 XOF au Burkina Faso. Le panier, le stock et les commandes réelles ne sont pas modifiés ; le retour de SasPay ne confirme aucune vente AfriFlow. Les données client utilisées sont fictives.

Vérification locale du service: `node supabase/functions/afriflow-saspay-test/test.mjs` (Node 24, service SasPay simulé). Un essai complet avec une clé sandbox du compte marchand reste nécessaire avant d'envisager la production.
