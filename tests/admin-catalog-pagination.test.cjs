const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const source=fs.readFileSync(path.join(__dirname,"..","market.js"),"utf8");
const part=source.slice(source.indexOf("  var ADMIN_LIST_PAGE_SIZE"),source.indexOf("\n  window.AfriMarket ="));
function harness(n=92){
 let total=n,admin=true,preview=false,sideLoads=0,held=null;
 const calls=[];
 const state={context:{}},window={loggedUserEmail:"admin@example.test"};
 const list={
  innerHTML:"",busy:false,buttons:[],
  setAttribute(){this.busy=true},removeAttribute(){this.busy=false},
  insertAdjacentHTML(where,html){this.innerHTML+=html;this.buttons=[...html.matchAll(/data-admin-list-page="(-?\d+)"( disabled)?/g)].map(m=>({dataset:{adminListPage:m[1]},disabled:!!m[2]}));},
  querySelectorAll(selector){return selector==="[data-admin-list-page]"?this.buttons:[];},
  querySelector(){return {};}
 };
 const client={from(table){
  const q={table,orders:[]};let range;
  const query={
   select(fields,opts){q.fields=fields;q.opts=opts;return query},
   order(field,opts){q.orders.push([field,opts.ascending]);return query},
   range(a,b){range=[a,b];q.range=range;return query},
   limit(n){q.limit=n;return query},
   then(resolve,reject){
    calls.push(q);
    let response={data:[]};
    if(table==="afriflow_market_products"){
      response={count:total,data:range[0]>=total?[]:Array.from({length:Math.min(range[1]+1,total)-range[0]},(_,i)=>({id:"id-"+(i+range[0]),name:"Item-"+(i+range[0]),is_active:false}))};
      if(held){const hold=held;held=null;return hold.promise.then(()=>response).then(resolve,reject);}
    }
    return Promise.resolve(response).then(resolve,reject);
   }
  };return query;
 }};
 const context={window,state,el:id=>id==="afMarketAdminList"?list:null,sb:()=>client,isAdmin:()=>admin,publicMode:()=>preview,loadQuotes:()=>sideLoads++,loadPartnerAdmin:()=>sideLoads++,loadAccessAdmin:()=>sideLoads++,esc:x=>String(x??""),isAnnouncement:()=>false,inStock:()=>true,statusTag:()=>"status",jobLabel:()=>"job",pollAiJob:()=>{}};
 const api=vm.runInNewContext("(function(){"+part+"\nreturn {loadAdminList,adminListPager};})()",context);
 function hold(){let resume;held={promise:new Promise(r=>resume=r)};return resume;}
 return {api,list,calls,state,window,hold,get sideLoads(){return sideLoads},setTotal:x=>total=x,setAdmin:x=>admin=x,setPreview:x=>preview=x};
}
test("admin list loads 20 rows per page, stable order, all 92 reachable",async()=>{
 const h=harness();await h.api.loadAdminList();
 assert.match(h.list.innerHTML,/Page 1 \/ 5 · 92 entrées/);
 assert.equal((h.list.innerHTML.match(/data-edit=/g)||[]).length,20);
 assert.equal(h.list.buttons[0].disabled,true);assert.equal(h.list.buttons[1].disabled,false);
 assert.equal(h.sideLoads,3);
 for(let page=1;page<5;page++){
  await h.api.loadAdminList(page);
  assert.match(h.list.innerHTML,new RegExp("Page "+(page+1)+" / 5"));
  assert.equal((h.list.innerHTML.match(/data-edit=/g)||[]).length,page===4?12:20);
 }
 assert.equal(h.sideLoads,3,"navigation must not reload side panels");
 assert.equal(h.list.buttons[1].disabled,true);
 const q=h.calls.filter(c=>c.table==="afriflow_market_products");
 assert.deepEqual(q.map(c=>Array.from(c.range)),[[0,19],[20,39],[40,59],[60,79],[80,99]]);
 for(const c of q){assert.deepEqual(JSON.parse(JSON.stringify(c.orders)),[["created_at",false],["id",false]]);assert.equal(c.opts.count,"exact");}
 assert.match(h.list.innerHTML,/data-edit="id-91"/);
});
test("admin keeps current page on refresh and clamps after deleting the last page",async()=>{
 const h=harness(41);await h.api.loadAdminList(2);assert.match(h.list.innerHTML,/Page 3 \/ 3/);
 await h.api.loadAdminList();assert.match(h.list.innerHTML,/Page 3 \/ 3/);
 h.setTotal(40);await h.api.loadAdminList();
 assert.match(h.list.innerHTML,/Page 2 \/ 2/);assert.match(h.list.innerHTML,/id-39/);
 h.setTotal(0);await h.api.loadAdminList();assert.match(h.list.innerHTML,/Aucun brouillon/);assert.doesNotMatch(h.list.innerHTML,/data-admin-list-page/);
});
test("stale admin list requests cannot render after role/context changes",async()=>{
 const h=harness();const resume=h.hold(),pending=h.api.loadAdminList();
 h.setAdmin(false);h.state.context={};resume();await pending;
 assert.equal(h.list.innerHTML,"");
 const n=h.calls.length;await h.api.loadAdminList();assert.equal(h.calls.length,n);
 h.setAdmin(true);h.setPreview(true);await h.api.loadAdminList();assert.equal(h.calls.length,n);
});
test("existing management actions and public catalogue query remain separate",()=>{
 for(const a of ["data-edit","data-stock","data-product","data-delete","data-variant","data-job"])
  assert.match(part,new RegExp(a));
 assert.match(source,/var publicCatalog = sb\(\).*\.limit\(100\)/);
 assert.match(part,/list\.querySelectorAll\("\[data-admin-list-page\]"\)/);
 assert.match(part,/!isAdmin\(\)\|\|publicMode\(\)/);
});
