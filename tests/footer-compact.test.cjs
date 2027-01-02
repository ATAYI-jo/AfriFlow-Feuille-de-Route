const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const css=fs.readFileSync(path.join(__dirname,'..','afriflow-admin-market.css'),'utf8');
assert.match(css,/Footer compact/);
assert.match(css,/\.afm-foot\.afm-foot-v2\{padding:18px 16px 14px/,'padding resserré');
assert.match(css,/\.afm-foot-links\{flex-direction:row;flex-wrap:wrap/,'liens denses en rangées');
assert.match(css,/calc\(92px \+ env\(safe-area-inset-bottom/,'bas mobile resserré, barre flottante dégagée');
assert.doesNotMatch(css.slice(css.indexOf('Footer compact')),/margin:2[68]px|padding:3[48]px/,'plus de grands vides');
console.log('footer-compact OK');
