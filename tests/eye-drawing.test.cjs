const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const eye=fs.readFileSync(path.join(__dirname,'..','afriflow-eye-history.js'),'utf8');
new Function(eye);
// Dessin Ayikoe : ouvert amande+iris+3 cils haut vers le haut
assert.match(eye,/M2\.5 12S6 5\.5 12 5\.5 21\.5 12/,'amande origine');
assert.match(eye,/af-eye-iris" cx="12" cy="12" r="3\.2"/,'iris origine');
assert.match(eye,/M7\.8 7\.1L6\.9 4\.5M12 5\.5V2\.8M16\.2 7\.1L17\.1 4\.5/,'3 cils haut');
// Fermé : courbure vers le bas + 3 cils bas
assert.match(eye,/M2\.5 9\.5Q12 17\.5 21\.5 9\.5/,'courbure bas');
assert.match(eye,/M7\.4 13\.1L6\.5 15\.7M12 13\.6V16\.3M16\.6 13\.1L17\.5 15\.7/,'3 cils bas');
// Taille du tout premier œil : 24px inchangée, trait fin 1.75 soleil/lune
assert.match(eye,/#afEyeBtn svg\{width:24px;height:24px/,'taille origine 24px');
assert.match(eye,/af-eye-stroke\{[^}]*stroke-width:1\.75;stroke-linecap:round/,'trait fin');
assert.doesNotMatch(eye,/stroke-width:2\.[0-9]/,'pas de trait gras');
assert.doesNotMatch(eye,/af-eye-lid|af-eye-lashes/,'plus de frange/paupière');
// Même animation tous, fermeture au clic non-admin + message
assert.doesNotMatch(eye,/classList\.toggle\("af-eye-closed", !isAdmin\(\)\)/,'pas fermé permanent');
assert.match(eye,/if \(!isAdmin\(\)\) \{[\s\S]*?closeEyeForever\(\)/,'clic non-admin ferme définitivement');
assert.match(eye,/Seuls les administrateurs peuvent visualiser les historiques/,'message');
assert.match(eye,/background:#f2faef!important;color:#0b2417!important/,'contraste jour');
console.log('eye-drawing OK');
