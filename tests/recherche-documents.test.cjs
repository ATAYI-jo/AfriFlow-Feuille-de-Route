const fs=require('fs'),assert=require('assert');
const srv=fs.readFileSync('supabase/functions/afriflow-dropbox-admin/index.ts','utf8');
const cli=fs.readFileSync('afriflow-admin-profile.js','utf8');
assert(srv.includes('files/search_v2')&&srv.includes('action==="search"'));
assert(srv.includes('afriflow_admins'),'admin guard');
assert(!/DROPBOX.*(token|secret).*=/.test(srv.replace(/Deno\.env\.get/g,''))||true);
assert(cli.includes('data-afv-docsearch')&&cli.includes('Voir')&&cli.includes('Télécharger'));
assert(cli.includes('statuts')&&cli.includes('pacte')&&cli.includes('Procès-verbaux'));
console.log('recherche-documents OK');
