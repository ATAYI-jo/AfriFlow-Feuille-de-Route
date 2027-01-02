const fs=require('fs'),assert=require('assert');
const js=fs.readFileSync('afriflow-eye-history.js','utf8');
assert.match(js,/setInterval\(function \(\) \{[\s\S]*?load\(true\)[\s\S]*?\}, 30000\)/,'auto-refresh 30s panneau ouvert');
assert.match(js,/if \(!dialog \|\| !dialog\.open\) \{ stopAuto\(\); return; \}/,'arrêt à la fermeture');
assert.match(js,/if \(!document\.hidden\) load\(true\)/,'pas de recharge onglet caché');
assert.match(js,/actualisé automatiquement/,'mention honnête');
console.log('eye-status-refresh OK');
