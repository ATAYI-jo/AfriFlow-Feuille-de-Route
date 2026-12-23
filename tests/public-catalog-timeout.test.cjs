const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const source=fs.readFileSync(path.join(__dirname,"../market.js"),"utf8");

function harness(delays, {code=source,pub=true,admin=false,unknownCount=false,abortSupport=true}={}){
 const part=code.slice(code.indexOf("  var catalogRequest=0;"),code.indexOf("  function showCatalogError",code.indexOf("  var catalogRequest=0;")));
 let now=0,id=0,rendered=0,images=0,errors=[],calls=[],aborts=0;
 const jobs=new Map(),state={context:{},products:[],adminProducts:[]};
 function schedule(fn,ms){const n=++id;jobs.set(n,{fn,time:now+ms});return n}
 const clear=n=>jobs.delete(n);
 async function flush(){for(let i=0;i<20;i++)await Promise.resolve()}
 async function advance(ms){const end=now+ms;await flush();while(true){const next=[...jobs.entries()].filter(x=>x[1].time<=end).sort((a,b)=>a[1].time-b[1].time)[0];if(!next)break;now=next[1].time;jobs.delete(next[0]);next[1].fn();await flush()}now=end;await flush()}
 const db={from(table){
  assert.equal(table,"afriflow_market_products");let news=false,signal;
  const query={select(){return query},eq(k,v){if(k==="listing_type"&&v==="announcement")news=true;return query},order(){return query},limit(){return query},
   then(resolve){const i=calls.length;calls.push({news,t:now,signal:!!signal});
     const data=news?[{id:"news",listing_type:"announcement"}]:[{id:"p",listing_type:"product"}];
     const t=schedule(()=>resolve({data,count:unknownCount?null:1,error:null}),delays[i]??100);
     if(signal)signal.addEventListener("abort",()=>{aborts++;clear(t);resolve({data:null,error:new Error("aborted")})},{once:true});
   }};
  if(abortSupport)query.abortSignal=s=>{signal=s;return query};return query;
 }};
 const context={state,publicCatalogStatus:"ready",sb:()=>db,publicMode:()=>pub,isAdmin:()=>admin,isAnnouncement:p=>p.listing_type==="announcement",el:()=>null,render:()=>rendered++,scheduleImages:()=>images++,loadAdminList:()=>{},showCatalogError:msg=>errors.push({msg,t:now}),setTimeout:schedule,clearTimeout:clear,AbortController};
 const run=vm.runInNewContext("(function(){"+part+"\nreturn loadCatalog;})()",context);
 return {run,state,advance,errors,calls,jobs,get aborts(){return aborts},get rendered(){return rendered},get images(){return images},get now(){return now}};
}
test("public request is bounded at 15s and aborts in-flight query; retry still works",async()=>{
 const h=harness([60000,100]);const first=h.run();await h.advance(14999);assert.equal(h.errors.length,0);
 await h.advance(1);await first;assert.equal(h.errors.length,1);assert.equal(h.errors[0].t,15000);assert.equal(h.aborts,1);assert.equal(h.jobs.size,0);
 const retry=h.run();await h.advance(100);await retry;assert.equal(h.state.products[0].id,"p");assert.equal(h.errors.length,1);assert.equal(h.jobs.size,0);
});
test("fast successful response stays unchanged and cancels deadline",async()=>{
 const h=harness([175]);const done=h.run();await h.advance(175);await done;
 assert.equal(h.now,175);assert.equal(h.state.products[0].id,"p");assert.equal(h.calls.length,1);assert.equal(h.aborts,0);assert.equal(h.jobs.size,0);assert.equal(h.rendered,1);
});
test("optional news supplement timeout preserves visible product catalogue",async()=>{
 const h=harness([100,60000],{unknownCount:true}),done=h.run();await h.advance(100);
 assert.equal(h.state.products[0].id,"p");assert.equal(h.rendered,1);
 await h.advance(15000);await done;assert.equal(h.aborts,1);assert.equal(h.errors.length,0);assert.equal(h.state.products.length,1);
});
test("fallback without abort support is bounded; late response cannot overwrite a retry",async()=>{
 const h=harness([60000,100],{abortSupport:false});const first=h.run();await h.advance(15000);await first;
 assert.equal(h.errors.length,1);const next=h.run();await h.advance(100);await next;assert.equal(h.rendered,1);
 await h.advance(44900);assert.equal(h.rendered,1);assert.equal(h.errors.length,1);
});
test("private administration remains unchanged",async()=>{
 const h=harness([16000,16000],{pub:false,admin:true});const done=h.run();await h.advance(15000);assert.equal(h.errors.length,0);assert.equal(h.aborts,0);
 await h.advance(1000);await done;assert.ok(h.calls.every(c=>!c.signal));assert.equal(h.rendered,1);
});
test("stale context does not surface a timeout to another role",async()=>{
 const h=harness([60000]);const done=h.run();await h.advance(100);h.state.context={changed:true};await h.advance(14900);await done;assert.equal(h.errors.length,0);assert.equal(h.rendered,0);
});
if(process.env.AFRIFLOW_TIMEOUT_BASELINE)test("controlled comparison: hung 60s response versus bounded 15s",async()=>{
 const old=harness([60000],{code:fs.readFileSync(process.env.AFRIFLOW_TIMEOUT_BASELINE,"utf8")}),next=harness([60000]);
 const b=old.run(),a=next.run();await old.advance(15000);await next.advance(15000);await a;
 assert.equal(old.rendered,0);assert.equal(old.errors.length,0);assert.equal(next.errors[0].t,15000);
 await old.advance(45000);await b;assert.equal(old.rendered,1);console.log(JSON.stringify({oldWaitSeconds:60,newRetrySeconds:15}));
});
