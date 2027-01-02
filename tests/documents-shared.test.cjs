const fs=require('fs'),assert=require('assert');
const js=fs.readFileSync('afriflow-admin-profile.js','utf8');
const ts=fs.readFileSync('supabase/functions/afriflow-dropbox-admin/index.ts','utf8');
const sql=fs.readFileSync('supabase/migrations/20270102114000_afriflow_shared_documents.sql','utf8');
// UI admin : bouton partage explicite + confirmation, sensible désactivé
assert(js.includes('data-afv-docshare'));
assert(js.includes('Partager aux associés'));
assert(js.includes('Partagé aux associés — Retirer'));
assert(js.includes('Sensible — non partageable'));
assert(js.includes('window.confirm(msg)'));
// UI associé approuvé : liste partagée seulement, jamais la liste complète
assert(js.includes('action:isAdmin()?"list":"shared_list"'));
assert(js.includes('Documents partagés'));
assert(js.includes('memberMode() !== "shareholder_approved"'));
// Serveur : rôles, actions, blocage sensible, revérification preview
assert(ts.includes('access_mode==="shareholder_approved"'));
assert(ts.includes('action==="shared_list"'));
assert(ts.includes('action==="share"')&&ts.includes('action==="unshare"'));
assert(ts.includes('isSensitive')&&ts.includes('sensitive_blocked'));
assert(/statut\|passeport/.test(ts));
assert(ts.includes('Document non partagé aux associés'));
assert(ts.includes('afriflow_shared_documents'));
// Aucun partage automatique : share exige l'action explicite, list ne fait que lire
assert(!/insert|upsert/.test(ts.split('if(action==="list"){')[1].split('const query')[0]));
// Migration : RLS forcée, aucun accès client
assert(sql.includes('enable row level security'));
assert(sql.includes('force row level security'));
assert(sql.includes('revoke all'));
console.log('documents-shared ok');
