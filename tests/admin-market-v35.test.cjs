const {versionedMarketAssets}=require('./market-test-helpers.cjs');
const fs=require('fs'),assert=require('assert');
const js=fs.readFileSync(__dirname+'/../afriflow-admin-market.js','utf8');
const css=fs.readFileSync(__dirname+'/../afriflow-admin-market.css','utf8');
const idx=fs.readFileSync(__dirname+'/../index.html','utf8');
const products=(js.match(/\{n:"/g)||[]).length;
const points={
 '12 produits catalogue':products===12,
 'tout le marche reset':js.includes('Tout le marché'),
 'pas de cat.click filtre':!js.includes('cat.click()'),
 'entry promo direct':js.includes('afm-entry-promo')&&js.includes('addEventListener("afm-entry-promo"'),
 'coffre bois ferrures serrure':js.includes('afmWood')&&js.includes('afmIron')&&js.includes('afm-lock')&&js.includes('afm-lid'),
 'coffre pieces lumiere':js.includes('afm-coins')&&js.includes('afmGlow'),
 'pack cadeau boite ruban noeud':js.includes('afmPack')&&js.includes('afmRibbon'),
 'desktop max-width 1240':css.includes('max-width:1240px'),
 'barre basse centree 560':css.includes('width:min(560px'),
 'prix grand badges ship':css.includes('.afm-price{font-size:22px}')&&js.includes('afm-ship'),
 'cache v35':versionedMarketAssets(idx),
 'mangue seule ok':(js.match(/ok:1/g)||[]).length===1,
};
Object.entries(points).forEach(([k,v])=>{console.log((v?'OK  ':'FAIL')+' '+k);assert(v,k)});
console.log('v35 checklist',Object.keys(points).length,'points OK, produits',products);
