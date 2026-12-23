const fs=require('fs'),assert=require('assert');
const js=fs.readFileSync(__dirname+'/../afriflow-admin-market.js','utf8');
const css=fs.readFileSync(__dirname+'/../afriflow-admin-market.css','utf8');
assert(!js.includes('Rejouer les animations'));
assert(js.includes('afm-ticker-track'));
assert(css.includes('@keyframes afm-marquee'));
assert(css.includes('height:26px'));
assert(css.includes('data:image/svg'));
console.log('admin-market-animations OK');
