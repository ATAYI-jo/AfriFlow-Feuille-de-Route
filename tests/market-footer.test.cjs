const fs=require('fs');const js=fs.readFileSync('market.js','utf8'),css=fs.readFileSync('afriflow-admin-market.css','utf8');
for(const x of ['afm-foot-v2','data-pub-lang="fr"','facebook.com/profile.php?id=61597298624718','linkedin.com/company/afriflow','Copyright © AfriFlow','id="afm-commander"','data-af-cookies']) if(!js.includes(x)) throw new Error('missing '+x);
if(!css.includes('118px + env(safe-area-inset-bottom')) throw new Error('dock padding');
console.log('market-footer OK');
