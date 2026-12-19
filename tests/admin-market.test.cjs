const test=require("node:test");const assert=require("node:assert/strict");const fs=require("node:fs");const path=require("node:path");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
const js=read("afriflow-admin-market.js"),index=read("index.html");
test("Marketplace admin v31 remplace entierement l'ancienne",()=>{
 assert.match(js,/afm31/);assert.match(js,/window\.AfriMarket\.open=wrapped/);
 assert.match(js,/id==="market"&&admin\(\)/);assert.match(js,/market-v31/);
 assert.match(index,/afriflow-admin-market\.js\?v=20261219-market-v31/);
 assert.match(js,/Mangue séchée/);assert.match(js,/Rupture de stock/);
 assert.doesNotMatch(js,/sk_live|api[_-]?key\s*[:=]/i);
});
