const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const eye=fs.readFileSync(path.join(__dirname,'..','afriflow-eye-history.js'),'utf8');
new Function(eye);
// Panneau dans l'écran, centré PC + mobile
assert.match(eye,/width:min\(560px,calc\(100vw - 32px\)\)!important/,'largeur bornée marges');
assert.match(eye,/max-width:calc\(100vw - 32px\)!important/,'max-width bornée');
assert.match(eye,/left:50%;top:50%;transform:translate\(-50%,-50%\)/,'centré');
assert.match(eye,/#afEyeDialog,#afEyeDialog \*\{box-sizing:border-box!important\}/,'box-sizing');
// Croix normale 40px, pas gonflée par styles globaux
assert.match(eye,/\.af-eye-close\{flex:0 0 auto;width:40px!important;height:40px!important/,'croix 40px');
assert.match(eye,/\.af-eye-close\{[^}]*background:rgba\(32,110,31,\.14\)!important/,'croix pas orange');
// Mobile : recherche + Actualiser empilés pleine largeur
assert.match(eye,/@media \(max-width:520px\)/,'media mobile');
assert.match(eye,/\.af-eye-tools\{flex-direction:column/,'outils empilés');
assert.match(eye,/\.af-eye-tools input,\.af-eye-tools button\{width:100%!important\}/,'pleine largeur');
assert.match(eye,/\.af-eye-tools input\{flex:1 1 auto;min-width:0/,'input rétrécit');
// Avatar aligné haut du nom
assert.match(eye,/\.af-eye-row\{display:flex;gap:12px;align-items:flex-start/,'avatar haut');
// PC : rangée recherche + bouton conservée hors media
assert.match(eye,/\.af-eye-tools\{display:flex;gap:8px/,'PC rangée');
console.log('eye-panel-mobile OK');
