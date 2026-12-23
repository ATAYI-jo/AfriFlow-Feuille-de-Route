const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const root=path.join(__dirname,".."),market=fs.readFileSync(path.join(root,"market.js"),"utf8"),admin=fs.readFileSync(path.join(root,"afriflow-admin-market.js"),"utf8"),html=fs.readFileSync(path.join(root,"index.html"),"utf8");
const loader=market.slice(market.indexOf("/* AF_ADMIN_MARKET_LOADER"));
function harness(){
 const events={},scripts=[],opened=[],notices=[];
 const slot={dataset:{marketSrc:"./afriflow-admin-market.js?v=fixture123"}};
 const ctx={loggedUserEmail:"",USER_ROLE:"reader",toast:m=>notices.push(m),dispatchEvent(){},CustomEvent:function(type){this.type=type},addEventListener:(ev,fn)=>{events[ev]=fn;},document:{
   getElementById:id=>id==="afAdminMarketAssets"?slot:null,querySelectorAll:()=>[],
   head:{appendChild:s=>scripts.push(s)},
   createElement:()=>({remove(){this.removed=true;}})
 }};
 ctx.window=ctx;vm.createContext(ctx);vm.runInContext(loader,ctx);
 const role=(email,role)=>{ctx.loggedUserEmail=email;ctx.USER_ROLE=role;events["afriflow:verified-role"]({detail:{role}});};
 const succeed=(script)=>{ctx.AfriAdminMarketOpen=()=>opened.push(ctx.loggedUserEmail);script.onload();};
 return {ctx,role,scripts,succeed,opened,notices,slot};
}
test("public showcase stays in market.js; exact admin URL is a descriptor, not a loaded script",()=>{
 assert.match(market,/const roots="\.afm-sourcing, \.afm-public-shell"/);
 assert.doesNotMatch(admin,/const roots="\.afm-sourcing, \.afm-public-shell"/);
 assert.match(html,/<div id="afAdminMarketAssets" data-market-src="\.\/afriflow-admin-market\.js\?v=[a-f0-9]{16}" hidden><\/div>/);
 assert.doesNotMatch(html,/<script\s+src="\.\/afriflow-admin-market\.js/);
 assert.equal((admin.match(/window\.AfriAdminMarketAuthorized\?\.\(\)===true/g)||[]).length,2);
});
test("no admin download for guest, pending roles, or unverified admin",async()=>{
 const {ctx,role,scripts}=harness();
 assert.equal(await ctx.AfriAdminMarketLoad(),false);
 role("shareholder@example.invalid","reader");assert.equal(await ctx.AfriAdminMarketLoad(),false);
 ctx.USER_ROLE="admin";ctx.loggedUserEmail="unverified@example.invalid";
 assert.equal(await ctx.AfriAdminMarketLoad(),false);assert.equal(await ctx.AfriAdminMarketOpen(),false);
 assert.equal(scripts.length,0);
});
test("verified admin loads once; duplicate calls await the same exact asset",async()=>{
 const h=harness();h.role("admin@example.invalid","admin");
 const p=h.ctx.AfriAdminMarketLoad(),q=h.ctx.AfriAdminMarketOpen();
 assert.equal(h.scripts.length,1);assert.equal(h.scripts[0].src,h.slot.dataset.marketSrc);
 h.succeed(h.scripts[0]);assert.equal(await p,true);assert.equal(await q,true);
 assert.deepEqual(h.opened,["admin@example.invalid"]);assert.equal(await h.ctx.AfriAdminMarketLoad(),true);assert.equal(h.scripts.length,1);
});
test("role loss during loading prevents stale open; retry after failure is possible",async()=>{
 const h=harness();h.role("admin@example.invalid","admin");const p=h.ctx.AfriAdminMarketOpen();
 h.role("","reader");h.succeed(h.scripts[0]);assert.equal(await p,false);assert.equal(h.opened.length,0);assert.equal(await h.ctx.AfriAdminMarketLoad(),false);
 const x=harness();x.role("admin@example.invalid","admin");const fail=x.ctx.AfriAdminMarketLoad();x.scripts[0].onerror();assert.equal(await fail,false);assert.equal(x.scripts[0].removed,true);
 const next=x.ctx.AfriAdminMarketLoad();assert.equal(x.scripts.length,2);x.succeed(x.scripts[1]);assert.equal(await next,true);
});
test("unexpected asset URL fails closed",async()=>{
 const h=harness();h.slot.dataset.marketSrc="https://elsewhere.invalid/script.js";h.role("admin@example.invalid","admin");assert.equal(await h.ctx.AfriAdminMarketLoad(),false);assert.equal(h.scripts.length,0);
});
