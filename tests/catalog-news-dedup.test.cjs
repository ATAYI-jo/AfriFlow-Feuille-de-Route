const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const source=fs.readFileSync(process.env.AFRIFLOW_CATALOG_TEST_SOURCE||path.join(__dirname,"..","market.js"),"utf8");
const part=source.slice(source.indexOf("  var catalogRequest=0;"),source.indexOf("  function showCatalogError",source.indexOf("  var catalogRequest=0;")));
function harness({products=12,news=1,admin=false,pub=true,unknownCount=false,cap=1000}={}){
 const rows=[],calls=[];let renders=0;
 for(let i=0;i<products;i++)rows.push({id:"p"+i,listing_type:"product",is_active:true,created_at:5000-i});
 for(let i=0;i<news;i++)rows.push({id:"n"+i,listing_type:"announcement",is_active:true,created_at:1000-i});
 if(admin)rows.push({id:"draft",listing_type:"product",is_active:false,created_at:6000});
 const db={from(table){
  assert.equal(table,"afriflow_market_products");let filtered=rows,limit=1000,fields,count=false,filters={};
  const query={select(f,opts){fields=f;count=opts?.count==="exact";return query;},
    eq(k,v){filters[k]=v;filtered=filtered.filter(r=>r[k]===v);return query;},
    order(){filtered=[...filtered].sort((a,b)=>b.created_at-a.created_at);return query;},
    limit(n){limit=n;return query;},
    then(resolve,reject){calls.push({fields,filters,limit,count});return Promise.resolve({data:filtered.slice(0,Math.min(limit,cap)),count:count&&!unknownCount?filtered.length:null,error:null}).then(resolve,reject);}};
  return query;
 }};
 const state={context:{},products:[],adminProducts:[]};
 const context={setTimeout,clearTimeout,AbortController,state,publicCatalogStatus:"ready",sb:()=>db,publicMode:()=>pub,isAdmin:()=>admin,isAnnouncement:p=>p.listing_type==="announcement",el:()=>null,render:()=>renders++,scheduleImages:()=>{},loadAdminList:()=>{},showCatalogError:msg=>{throw Error(msg);}};
 const run=vm.runInNewContext("(function(){"+part+"\nreturn loadCatalog;})()",context);
 return {run,state,calls,get renders(){return renders}};
}
const ids=h=>Array.from(h.state.products,p=>p.id);
test("complete public catalogue avoids duplicate current-news request",async()=>{
 const h=harness();await h.run();
 assert.equal(h.calls.length,1);assert.equal(ids(h).length,13);assert.ok(ids(h).includes("n0"));
 assert.equal(h.calls[0].count,true);
});
test("complete admin response retains drafts and all authorised active news with two queries",async()=>{
 const h=harness({products:12,news:23,admin:true,pub:false});await h.run();
 assert.equal(h.calls.length,2);assert.equal(ids(h).length,35);
 assert.equal(h.state.adminProducts.length,36);assert.ok(h.state.adminProducts.some(x=>x.id==="draft"));
 assert.ok(!ids(h).includes("draft"));
});
test("full first page still fetches supplementary recent news, without duplicate IDs",async()=>{
 const h=harness({products:100,news:7});await h.run();
 assert.equal(h.calls.length,2);assert.equal(h.calls[1].filters.listing_type,"announcement");
 assert.equal(ids(h).length,106);assert.equal(new Set(ids(h)).size,106);
 const overlapping=harness({products:98,news:7});await overlapping.run();
 assert.equal(ids(overlapping).length,104);assert.equal(new Set(ids(overlapping)).size,104);
});
test("unknown total or server cap cannot silently hide news",async()=>{
 for(const args of [{unknownCount:true},{products:12,news:9,cap:10}]){
  const h=harness(args);await h.run();assert.equal(h.calls.length,2);
  assert.ok(ids(h).some(x=>x.startsWith("n")));
 }
});
