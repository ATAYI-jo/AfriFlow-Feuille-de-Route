const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const read=f=>fs.readFileSync(path.join(__dirname,"..",f),"utf8");
const profile=read("afriflow-profile.js");
const source=profile.slice(profile.indexOf("// AF_PROFILE_DESIGN_LOADER"));
function harness(){
 const winEvents={},docEvents={},requests=[],scripts=[];
 const window={USER_ROLE:"reader",loggedUserEmail:"",afriMarketSession:null,addEventListener:(type,fn)=>winEvents[type]=fn};
 const link={dataset:{profileHref:"./afriflow-admin-profile.css?v=1",profileSrc:"./afriflow-admin-profile.js?v=2"},onload:null,onerror:null,removeAttribute(k){delete this["_"+k]},
  set href(v){this._href=v;requests.push(v)},get href(){return this._href}};
 const document={getElementById:id=>id==="afAdminProfileAssets"?link:null,addEventListener:(type,fn)=>docEvents[type]=fn,
  createElement:()=>({remove(){this.removed=true;}}),head:{appendChild(script){requests.push(script.src);scripts.push(script);}}};
 vm.runInNewContext(source,{window,document});
 const verify=(role,mode,owner="member@example.test")=>{
  window.USER_ROLE=role;window.loggedUserEmail=owner;window.afriMarketSession=mode?{access_mode:mode}:null;
  winEvents["afriflow:verified-role"]({detail:{role}});
 };
 return {window,verify,link,docEvents,requests,scripts};
}
async function settle(){for(let i=0;i<12;i++)await Promise.resolve();}
test("public, client, pending shareholder and unverified cached admin do not request role-design assets",async()=>{
 const h=harness();
 h.window.USER_ROLE="admin";h.window.loggedUserEmail="unverified@example.test";
 h.docEvents.DOMContentLoaded();await settle();
 assert.deepEqual(h.requests,[]);
 h.verify("reader","client");h.verify("reader","shareholder_pending");h.verify("reader","partner_approved");await settle();
 assert.deepEqual(h.requests,[]);
});
test("verified admin and approved shareholder load exact scoped stylesheet, then script exactly once",async()=>{
 for(const [role,mode] of [["admin",null],["reader","shareholder_approved"]]){
  const h=harness();h.verify(role,mode);h.verify(role,mode);
  assert.deepEqual(h.requests,["./afriflow-admin-profile.css?v=1"]);
  h.link.onload();await settle();
  assert.deepEqual(h.requests,["./afriflow-admin-profile.css?v=1","./afriflow-admin-profile.js?v=2"]);
  h.scripts[0].onload();await settle();h.verify(role,mode);await settle();
  assert.equal(h.requests.length,2);
 }
});
test("deauth during stylesheet download prevents JavaScript loading until subsequent verified session",async()=>{
 const h=harness();h.verify("admin",null);h.verify("reader",null,"");
 h.link.onload();await settle();assert.equal(h.requests.length,1);
 h.verify("reader","shareholder_approved","another@example.test");await settle();
 assert.equal(h.requests.length,2);h.scripts[0].onload();await settle();
});
test("request failures preserve fallback and may retry only after an eligible interaction",async()=>{
 const h=harness();h.verify("admin",null);h.link.onerror();await settle();
 assert.equal(h.requests.length,1);
 h.docEvents.click({target:{closest:()=>true}});assert.equal(h.requests.length,2);
 h.link.onload();await settle();assert.equal(h.requests.length,3);
 h.scripts[0].onerror();await settle();assert.equal(h.scripts[0].removed,true);
 h.verify("reader","client");h.docEvents.click({target:{closest:()=>true}});await settle();assert.equal(h.requests.length,3);
});
