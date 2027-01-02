const fs=require('fs'),assert=require('assert');
const js=fs.readFileSync(__dirname+'/../afriflow-admin-profile.js','utf8');
assert(js.includes('17 souscrites')&&js.includes('Reste à libérer')&&js.includes('parts libérées'));
assert(js.includes('Source provisoire : état financier Dropbox'));
const fn=fs.readFileSync(__dirname+'/../supabase/functions/afriflow-private-identity/index.ts','utf8');
assert(fn.includes('import_statuts')&&fn.includes('unmatched'));
assert(!/console\.log/.test(fn));
console.log('parts-identity ok');
