const {versionedMarketAssets}=require('./market-test-helpers.cjs');
const fs=require('fs'),assert=require('assert');
const css=fs.readFileSync(__dirname+'/../afriflow-admin-market.css','utf8');
const idx=fs.readFileSync(__dirname+'/../index.html','utf8');
const js=fs.readFileSync(__dirname+'/../afriflow-admin-market.js','utf8');
const p={
 'desktop breakpoint':css.includes('@media(min-width:1024px)'),
 'desktop grille 5':css.includes('grid-template-columns:repeat(5,1fr)'),
 'desktop cats grille 7':css.includes('grid-template-columns:repeat(7,1fr)'),
 'desktop pilule 560 centree':css.includes('.afm-bottom{width:560px'),
 'mobile breakpoint':css.includes('@media(max-width:700px)'),
 'mobile grille 2':css.includes('.afm-grid{grid-template-columns:repeat(2,1fr);gap:10px'),
 'mobile pilule pleine largeur':css.includes('left:8px;right:8px;width:auto'),
 'mobile tactile 44px':css.includes('min-height:44px'),
 'tablette grille 3':css.includes('@media(min-width:701px) and (max-width:1023px)'),
 'cache v36':versionedMarketAssets(idx),
 'catalogue 12':(js.match(/\{n:"/g)||[]).length===12,
};
Object.entries(p).forEach(([k,v])=>{console.log((v?'OK  ':'FAIL')+' '+k);assert(v,k)});
console.log('v36 checklist',Object.keys(p).length,'points OK');
