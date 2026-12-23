const {versionedMarketAssets}=require('./market-test-helpers.cjs');
const test=require("node:test");const assert=require("node:assert/strict");const fs=require("node:fs");const path=require("node:path");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
const js=read("afriflow-admin-market.js"),index=read("index.html");
test("Marketplace admin v32 remplace entierement l'ancienne",()=>{
 assert.match(js,/afm31/);assert.match(js,/window\.AfriMarket\.open=wrapped/);
 assert.match(js,/id==="market"&&admin\(\)/);
 assert.ok(versionedMarketAssets(index));
 assert.match(js,/Mangue séchée/);assert.match(js,/Rupture de stock/);
 assert.doesNotMatch(js,/sk_live|api[_-]?key\s*[:=]/i);
});
test("Ajouter un produit avec photo v32",()=>{
 assert.match(js,/Ajouter un produit/);assert.match(js,/upload_original/);
 assert.match(js,/afm_local_products/);assert.match(js,/afm-f-photo/);
});
