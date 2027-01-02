const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const eye=fs.readFileSync(path.join(__dirname,'..','afriflow-eye-history.js'),'utf8');
new Function(eye);
assert.match(eye,/background:rgba\(244,251,242,\.92\);color:#10251c/,'jour: fond clair, encre foncée');
assert.match(eye,/data-theme='dark'\] #afEyeBtn[^{]*\{background:rgba\(13,43,30,\.88\);color:#fff/,'nuit: fond foncé, encre blanche');
console.log('eye-contrast OK');
