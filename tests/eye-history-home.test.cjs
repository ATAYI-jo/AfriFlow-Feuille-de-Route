const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const js = fs.readFileSync(path.join(root, 'afriflow-eye-history.js'), 'utf8');
const idx = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const sql = fs.readFileSync(path.join(root,
  'supabase/migrations/20270102094500_afriflow_connection_history.sql'), 'utf8');
new Function(js); // syntaxe
assert.match(js, /#view-home \.af-home-tools/, 'œil uniquement sur Accueil');
assert.doesNotMatch(js, /presence|afrimeet|visio/i, 'pas AfriMeet/Présences');
assert.match(js, /af_connection_history/, 'RPC historique');
assert.match(js, /af_admin_builds/, 'repli admin réel');
assert.match(js, /aria-label", "Historique des connexions"/, 'libellé accessible');
assert.match(idx, /afriflow-eye-history\.js\?v=[0-9a-f]{16}/, 'script versionné');
for (const f of ['_worker.js', 'tools/build-public.cjs']) {
  assert.ok(fs.readFileSync(path.join(root, f), 'utf8')
    .includes('"/afriflow-eye-history.js"'), f + ' sert le module');
}
assert.match(sql, /is_admin or r\.member = who/, 'admin tout, membre soi-même');
assert.match(sql, /version_receipts/, 'source réelle des connexions');
console.log('eye-history-home OK');
