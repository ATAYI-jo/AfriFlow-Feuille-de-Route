const assert=require('node:assert');const fs=require('node:fs');const path=require('node:path');
const root=path.join(__dirname,'..');const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const snow=read('afriflow-snow.js'),ptr=read('afriflow-pull-refresh.js'),market=read('market.js'),css=read('afriflow-admin-market.css'),idx=read('index.html');
[snow,ptr,market].forEach(js=>new Function(js));
assert.match(snow,/passiveMove/,'neige: touchmove passif par défaut');
assert.doesNotMatch(snow,/bottomGuard,\{capture:true,passive:false\}/,'bas écran ne bloque plus le scroll');
assert.match(snow,/armBall\(true\)/,'mode bloquant seulement boule saisie');
assert.match(snow,/dy>dx\*1\.25 && stroke\.stackIndex<0/,'scroll vertical gagne sur boule libre');
assert.match(ptr,/THRESHOLD = 64/,'pull global seuil facile 64px');
assert.match(market,/const THRESHOLD=64/,'pull market seuil facile 64px');
assert.match(market,/scrollAtTop\(g\.target,g\.root,true\)/,'pas de getComputedStyle par mouvement');
assert.match(market,/data-afm-top/,'retour haut footer');
assert.match(market,/afm-foot-trust/,'confiance footer');
assert.match(css,/\.afm-foot-v2 \.afm-foot-top/,'style retour haut');
for(const f of ['afriflow-snow.js','afriflow-pull-refresh.js','market.js','afriflow-admin-market.css']){
  const h=require('node:crypto').createHash('sha256').update(read(f)).digest('hex').slice(0,16);
  assert.ok(idx.includes(f+'?v='+h),f+' hash cache à jour');}
console.log('scroll-fluidity OK');
