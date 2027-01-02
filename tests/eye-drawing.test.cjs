const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const eye=fs.readFileSync(path.join(__dirname,'..','afriflow-eye-history.js'),'utf8');
new Function(eye);
// Dessin Ayikoe : ouvert amande+iris+3 cils haut vers le haut
assert.match(eye,/M2\.2 13\.5C6\.5 7\.5 17\.5 7\.5 21\.8 13\.5/,'amande');
assert.match(eye,/af-eye-iris" cx="12" cy="13\.3" r="3\.1"/,'iris');
assert.match(eye,/M7\.6 8\.6L6\.6 5\.4M12 7\.6V4\.4M16\.4 8\.6L17\.4 5\.4/,'3 cils haut');
// Fermé : courbure vers le bas + 3 cils bas
assert.match(eye,/M2\.8 10\.5Q12 18\.5 21\.2 10\.5/,'courbure bas');
assert.match(eye,/M7\.4 13\.9L6\.5 16\.9M12 14\.5V17\.7M16\.6 13\.9L17\.5 16\.9/,'3 cils bas');
// Œil entier même trait fin que soleil/lune : 20px, 1.75 arrondi, pas de frange épaisse
assert.match(eye,/#afEyeBtn svg\{width:20px;height:20px/,'taille soleil/lune');
assert.match(eye,/af-eye-stroke\{[^}]*stroke-width:1\.75;stroke-linecap:round/,'trait fin');
assert.doesNotMatch(eye,/stroke-width:2\.[0-9]/,'pas de trait gras');
assert.doesNotMatch(eye,/af-eye-lid|af-eye-lashes/,'plus de frange/paupière');
// Même animation tous, fermeture au clic non-admin + message
assert.doesNotMatch(eye,/classList\.toggle\("af-eye-closed", !isAdmin\(\)\)/,'pas fermé permanent');
assert.match(eye,/if \(!isAdmin\(\)\) \{[^}]*classList\.add\("af-eye-closed"\)/s,'clic non-admin ferme');
assert.match(eye,/Seuls les administrateurs peuvent visualiser les historiques/,'message');
assert.match(eye,/background:#f2faef!important;color:#0b2417!important/,'contraste jour');
console.log('eye-drawing OK');
