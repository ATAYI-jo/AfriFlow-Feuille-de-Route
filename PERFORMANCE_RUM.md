# AfriFlow — point 30 : mesure terrain (préparation locale)

**Inactif par défaut.** Le HTML actuel ne charge pas le script. Le chemin exact
`/api/performance` ne collecte rien sans l'activation serveur et le binding. Il
n'est pas nécessaire de modifier la CSP ou le compte Supabase.

## Mesure et confidentialité

- Les trois mesures de navigation document initiale sont LCP (ms), INP (ms) et
  CLS (sans unité), via la distribution officielle web-vitals 6.2.3,
  non-attribution, Apache-2.0 (licence jointe au script). Le paquet NPM a été
  téléchargé depuis registry.npmjs.org avec son intégrité SHA512 contrôlée.
- 25 % des chargements tirés au hasard, sans identifiant persistant. Au plus un
  rapport de chaque type par document; les navigations SPA et restaurations
  BFCache ne sont pas assimilées à de nouvelles mesures. Un indicateur non
  supporté n'est pas remplacé par zéro. Respect des signaux GPC et DNT.
- Le navigateur n'envoie que le nom de l'indicateur, un entier arrondi et borné
  (tranches 100 ms pour LCP, 25 ms pour INP, 0,01 pour CLS), et une version
  publique du déploiement. Ni identité, cookie, URL consultée, sélecteur,
  contenu de page, identifiant de métrique, ni donnée Supabase.
- POST sans credentials ni referer, même origine, taille maximale 128 bytes,
  sans journalisation applicative. Le serveur dérive seulement BF, TG, FR ou
  OTHER depuis les métadonnées pays de Cloudflare; pas de géolocalisation
  demandée au navigateur ni d'adresse IP écrite dans le dataset. Cloudflare
  traite nécessairement le trafic réseau et Analytics Engine inscrit son
  horodatage technique; ne pas assimiler cela à une garantie d'anonymat absolu.
- Les points individuels arrondis ne doivent jamais être exportés ou affichés.
  N'utiliser que les résultats agrégés, privés, avec au moins 30 mesures
  retenues par groupe/métrique/version. Les valeurs au plafond sont censurées;
  les centiles correspondants sont approximatifs. Les requêtes anonymes ne
  sont pas une preuve d'identité humaine; des robots peuvent fausser les données.

## Étapes à valider avant toute activation publique

1. Vérifier la notice de confidentialité, le choix/opt-out des visiteurs, les
   paramètres de journalisation et la durée de conservation de Cloudflare.
   Ne pas activer sans répondre aux obligations applicables. Confirmer le budget
   et les protections anti-abus/rate-limit adaptées au projet; aucun changement
   de plan ou paiement n'est accepté automatiquement.
2. Ajouter un binding Analytics Engine `AF_PERF`, dataset `afriflow_perf`,
   **uniquement dans l'environnement voulu**. Régler `AF_PERF_RELEASE` sur la
   version publique exacte, p.ex. `20261223-essai1`. Le collecteur refuse
   l'écriture si `AF_PERF_ENABLED` n'est pas exactement `1`. Ne pas configurer
   d'authentification publique ni exposer un token API.
3. Après autorisation, ajouter en fin de page, en différé, le script même origine
   et la version cohérente au serveur. Exemple (pas dans index.html actuellement) :

   ```html
   <script src="./afriflow-perf-rum.js?v=20261223-essai1"
           data-enabled="true" data-release="20261223-essai1" defer></script>
   ```

4. Vérifier dans une préversion isolée : aucun cookie/authorization/referrer sur
   les POST, aucun appel sur le site sans activation, et des données fictives
   arrondies uniquement. Contrôler le taux de collecte, puis publier seulement
   après approbation. Pour arrêter instantanément, remettre
   `AF_PERF_ENABLED=0` et retirer le script lors de la prochaine publication.
5. Les valeurs de terrain avant/après exigent deux périodes et des groupes
   comparables. L'audit à ce jour ne dispose pas de données de terrain avant
   l'optimisation; ne pas inventer ce point de référence. PageSpeed Insights
   fournit uniquement la mesure de laboratoire initiale.

## Exemple de rapport privé agrégé

Sur Analytics Engine, avec un token de lecture stocké hors navigateur :

```sql
SELECT blob1 AS metric, blob2 AS region, blob3 AS release,
       sum(_sample_interval) AS estimated_measurements,
       quantileExactWeighted(0.75)(double1, _sample_interval) AS approximate_p75
FROM afriflow_perf
WHERE timestamp >= NOW() - INTERVAL '7' DAY
GROUP BY blob1, blob2, blob3
HAVING count() >= 30
```

Le p75 est arrondi par construction. L'intervalle de confiance et le nombre de
mesures (pas de personnes) doivent accompagner toute comparaison. Avec un faible
échantillon, ne présenter que la mesure globale, ou attendre davantage. Ne pas
comparer des pages/appareils de composition différente sans signaler la limite.

Sources :
- https://web.dev/articles/vitals-measurement-getting-started
- https://developers.cloudflare.com/pages/functions/bindings/
- https://developers.cloudflare.com/analytics/analytics-engine/sampling/
- https://developers.cloudflare.com/analytics/analytics-engine/limits/
- https://developers.cloudflare.com/analytics/analytics-engine/pricing/
