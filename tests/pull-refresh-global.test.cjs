const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const js = fs.readFileSync(path.join(root, 'afriflow-pull-refresh.js'), 'utf8');
const idx = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
new Function(js); // syntax
assert.match(idx, /afriflow-pull-refresh\.js\?v=[0-9a-f]{16}/, 'script versionné dans index');
assert.match(js, /dialog\[open\]/, 'jamais pendant AfriMeet/dialogue');
assert.match(js, /#af-meet-call/, 'jamais pendant la sonnerie');
assert.match(js, /form/, 'jamais dans un formulaire');
assert.match(js, /#view-home/, 'accueil déjà couvert par market.js');
assert.match(js, /scrollTop > 1/, 'seulement au sommet des défilements internes');
assert.match(js, /location\.reload\(\)/, 'recharge au relâcher');
console.log('pull-refresh-global OK');
