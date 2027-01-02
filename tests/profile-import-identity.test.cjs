const fs = require('fs');
const assert = require('assert');
const js = fs.readFileSync(__dirname + '/../afriflow-admin-profile.js', 'utf8');
assert(js.includes('Importer naissance/passeports'), 'bouton visible');
assert(js.includes('data-afv-import-statuts'), 'hook bouton');
assert(/id === "assemblees"\) return \(isAdmin\(\)/.test(js), 'admin uniquement dans Gouvernance');
assert(js.includes('invokeIdentity({ action: dryRun ? "match_statuts" : "import_statuts" })'), 'appel import_statuts session connectée');
assert(js.includes('associés lus') && js.includes('sans correspondance unique'), 'compteurs affichés');
assert(!js.includes('unmatched.join'), 'noms rendus ligne par ligne, echappes');
console.log('profile-import-identity ok');
assert(js.includes('Import échoué : ') && js.includes('dropbox_auth') && js.includes('identity_key_not_configured'), 'message erreur precis par code');
const fn = fs.readFileSync(__dirname + '/../supabase/functions/afriflow-private-identity/index.ts', 'utf8');
assert(fn.includes('x-client-info'), 'CORS x-client-info pour functions.invoke');
assert(fn.includes('if (secret) params.set("client_secret", secret)'), 'client_secret seulement si configure');
assert(fn.includes('rootRaw !== "/"'), 'racine Dropbox normalisee comme dropbox-admin');
assert(fn.includes('statuts_parse_empty') && fn.includes('dropbox_download_'), 'codes erreur precis serveur');
console.log('profile-import-fix ok');
// Manual pairing (admin only): unmatched names shown, never birth/passport.
assert(js.includes('Afficher les non appariés') && js.includes('data-afv-match-statuts'), 'bouton analyse non apparies');
// The button and the unmatched list container must be RENDERED in the
// Gouvernance card, not only handled: a handler without markup is invisible.
const card = js.slice(js.indexOf('Identités privées des associés'), js.indexOf('formalCard("Assemblées et votes"'));
assert(card.includes('data-afv-match-statuts>Afficher les non appariés</button>'), 'bouton non apparies rendu dans la carte');
assert(card.includes('data-afv-unmatched'), 'zone liste non apparies rendue dans la carte');
assert(js.includes('action: dryRun ? "match_statuts" : "import_statuts"'), 'analyse sans import');
assert(js.includes('import_statuts_manual') && js.includes('Apparier et importer'), 'appariement manuel');
assert(js.includes('renderUnmatched') && js.includes('esc(name)'), 'noms non apparies echappes, admin seulement');
assert(!js.includes('data.birth_date') || js.includes('r.data.birth_date'), 'pas de naissance dans appariement');
assert(fn.includes('match_statuts') && fn.includes('import_statuts_manual'), 'actions serveur appariement');
assert(fn.includes('emailWords') && fn.includes('display_name'), 'sources nom elargies sans deviner');
assert(fn.includes('Never overwrite an existing passport'), 'jamais ecraser passeport different');
assert(fn.includes('usedOwners'), 'un compte jamais apparie deux fois');
console.log('profile-import-matching ok');
// Unpair / re-pair a wrong account choice (admin only, audited, no values).
const card2 = js.slice(js.indexOf('Identités privées des associés'), js.indexOf('formalCard("Assemblées et votes"'));
assert(card2.includes('data-afv-paired'), 'zone apparies rendue dans la carte');
assert(js.includes('renderPaired') && js.includes('Corriger l’appariement'), 'liste apparies + correction');
assert(js.includes('repair_statuts_pairing') && js.includes('Dé-apparier seulement'), 'de-apparier ou re-apparier');
assert(js.includes('window.confirm(question)'), 'confirmation avant correction');
assert(!/renderPaired[\s\S]{0,2000}birth_date|passport/.test(js.slice(js.indexOf('function renderPaired'), js.indexOf('async function importPrivateIdentity'))), 'aucune valeur dans la liste apparies');
assert(fn.includes('repair_statuts_pairing') && fn.includes('pairedList'), 'actions serveur correction + liste apparies');
assert(fn.includes('not_paired_here'), 'retrait seulement si identite correspond aux statuts');
assert(fn.includes('auditOrThrow') && fn.includes('"unpair"') && fn.includes('"repair"'), 'audit de-appariement/re-appariement fail-closed');
assert(fn.includes('update({ birth_date: null })'), 'naissance retiree du mauvais compte');
const mig = fs.readFileSync(__dirname + '/../supabase/migrations/20270102113000_private_identity_audit_actions.sql', 'utf8');
assert(mig.includes("'unpair'") && mig.includes("'repair'") && mig.includes("'import_manual'"), 'migration actions audit');
console.log('profile-import-repair ok');
