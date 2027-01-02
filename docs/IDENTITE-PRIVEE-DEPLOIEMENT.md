# Identité privée des associés — déploiement

But : naissance dans le champ privé du profil de chacun (jamais annuaire,
carte membre ni QR), passeport chiffré AES-GCM dans un coffre par
propriétaire, lisible seulement par le propriétaire ou un admin vérifié,
chaque lecture journalisée. Aucune valeur n'est dans le dépôt.

## Étapes Supabase (Ayikoe, une seule fois)
1. SQL Editor : exécuter
   `supabase/migrations/20270102090000_afriflow_private_identity_vault.sql`.
2. Générer une clé 32 octets base64 (ex. `openssl rand -base64 32`),
   la garder aussi hors ligne : sans elle, les passeports sont illisibles.
3. Edge Functions → Secrets : `AFRIFLOW_IDENTITY_KEY` = cette clé.
4. Déployer la fonction `afriflow-private-identity`
   (Dashboard → Edge Functions, ou
   `supabase functions deploy afriflow-private-identity --project-ref jgvwdpzevghfavmpjbqp`).

## Import (admin connecté, une fois)
POST à la fonction avec le jeton de session admin :
`{"action":"import","records":[{"email":"…","birth_date":"AAAA-MM-JJ","passport":"…"}]}`
(max 20, appariement par e-mail du compte ; naissance existante différente
= conflit signalé, rien écrasé ; réponse = compteurs seulement).
Les valeurs viennent des statuts Dropbox, saisies/parsées localement par
l'admin : elles ne transitent jamais par GitHub.

## Lecture
`{"action":"read"}` = son propre dossier. Admin :
`{"action":"read","owner_id":"…"}`. Réponses `Cache-Control: private, no-store`.
