const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const eye=fs.readFileSync(path.join(__dirname,'..','afriflow-eye-history.js'),'utf8');
new Function(eye);
// Contraste jour forcé : encre foncée, jamais blanc sur clair
assert.match(eye,/background:#f2faef!important;color:#0b2417!important/,'jour foncé forcé');
assert.match(eye,/data-theme='dark'\] #afEyeBtn[^{]*\{[^}]*color:#fff!important/,'nuit blanc');
// Paupière + cils du haut épais qui descendent
assert.match(eye,/af-eye-lid-fill/,'surface paupière');
assert.match(eye,/af-eye-lashes\{[^}]*stroke-width:2\.5/,'cils épais bien sentis');
assert.match(eye,/M12 13\.9Q12 16\.8 12 19\.2/,'cil central courbé vers le bas');
assert.match(eye,/af-eye-lid-edge" d="M1\.8 9Q12 17\.6 22\.2 9"/,'œil fermé courbé vers le bas');
assert.match(eye,/@keyframes afEyeBlink\{0%,90%,100%\{transform:translateY\(-11px\)\}94%\{transform:translateY\(0\)\}/,'clignement descend puis remonte');
// Même animation pour tous ; fermeture seulement au clic non-admin
assert.doesNotMatch(eye,/classList\.toggle\("af-eye-closed", !isAdmin\(\)\)/,'pas fermé permanent non-admin');
assert.match(eye,/if \(!isAdmin\(\)\) \{[^}]*classList\.add\("af-eye-closed"\)/s,'clic non-admin ferme et arrête animation');
assert.match(eye,/Seuls les administrateurs peuvent visualiser les historiques/,'message non-admin');
assert.match(eye,/af-eye-closed \.af-eye-lid\{animation:none;transform:translateY\(0\)\}/,'fermé avec cils');
assert.doesNotMatch(eye,/scaleY\(\.08\)/,'plus de simple trait écrasé');
console.log('eye-lashes OK');
