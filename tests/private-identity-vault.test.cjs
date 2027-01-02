const fs=require('fs'),assert=require('assert');
const mig=fs.readFileSync('supabase/migrations/20270102090000_afriflow_private_identity_vault.sql','utf8');
const fn=fs.readFileSync('supabase/functions/afriflow-private-identity/index.ts','utf8');
const profile=fs.readFileSync('afriflow-profile.js','utf8');
assert.match(mig,/force row level security/);
assert.match(mig,/revoke all on table public\.afriflow_private_identity from public, anon, authenticated/);
assert.doesNotMatch(mig,/passport_number|passport text/i);
assert.match(fn,/AES-GCM/);assert.match(fn,/af_is_admin/);
assert.match(fn,/owner !== user\.id && !admin/);
assert.match(fn,/afriflow_private_identity_audit/);
assert.doesNotMatch(fn,/console\.(log|error)/);
// birth_date must never enter the public directory payload
const pub=profile.match(/var pub=\{[^}]+\}/)[0];
assert.doesNotMatch(pub,/birth/);
console.log('private-identity-vault ok');
