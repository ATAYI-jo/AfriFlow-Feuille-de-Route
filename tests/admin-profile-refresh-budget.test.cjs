const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const source=fs.readFileSync(path.join(__dirname,"../afriflow-admin-profile.js"),"utf8");
function harness(code=source,{frameSupport=true}={}){
 let admin=true,owner="one@example.invalid",id=0,promo,observers=[],checks={},events={};
 const frames=new Map(),intervals=new Map(),ticks=new Map();
 function mark(name){return ()=>{checks[name]=(checks[name]||0)+1}}
 const cls={add(){},remove(){},toggle(){}},elem=()=>({classList:cls});
 const adm={parentNode:{insertBefore(p){promo=p;p.isConnected=true}}};
 const document={body:{classList:cls},getElementById(id){if(id==="admBox")return adm;if(id==="afvSidePromo")return promo||null;return null},
  querySelector(){return null},querySelectorAll(){return []},
  createElement(){return {id:"",className:"",isConnected:false,setAttribute(){},addEventListener(){},querySelectorAll(sel){return [elem(),elem()]},remove(){this.isConnected=false;if(promo===this)promo=null}}}};
 const window={addEventListener(k,f){(events[k]||=[]).push(f)}};
 if(frameSupport){window.requestAnimationFrame=fn=>{let n=++id;frames.set(n,fn);return n};window.cancelAnimationFrame=n=>frames.delete(n)}
 const ctx={window,document,isAdmin:()=>admin,portraitOwner:()=>owner,registryOwner:"",
  applyTheme:mark("theme"),decorateNav:mark("nav"),ensureSideAvatar:mark("avatar"),syncGreetingPhoto:mark("greet"),upgradeLogo:mark("logo"),injectProfile:mark("profile"),upgradeStoredPhoto:mark("stored"),readSharedCrop:mark("crop"),syncCardIdentity:mark("cardIdentity"),clearCardIdentity:mark("clearCardIdentity"),syncRegistry:mark("registry"),loadBackInfo:mark("back"),refreshIdentity:mark("identity"),restoreGreetingPhoto:mark("restore"),clearRegistry:mark("clear"),
  shareRun:0,sharedCrop:null,shareBusy:false,localCropPending:false,miniCardHTML:()=>"",icon:()=>"",
  MutationObserver:class{constructor(fn){this.fn=fn;this.connected=false;observers.push(this)}observe(){this.connected=true}disconnect(){this.connected=false}},
  setInterval(fn,ms){let n=++id;intervals.set(n,{fn,ms});return n},clearInterval:n=>intervals.delete(n),
  setTimeout(fn,ms){let n=++id;ticks.set(n,{fn,ms});return n},clearTimeout:n=>ticks.delete(n)};
 // Actual production promo and activation code, with unrelated renderers stubbed.
 const a=code.includes("  var promoTimer=null;")?"  var promoTimer=null;":"  function injectSidePromo() {";
 const promoCode=code.slice(code.indexOf(a),code.indexOf("  function upgradeLogo()",code.indexOf(a)));
 const life=code.slice(code.indexOf("  var active = false, observer = null"),code.indexOf("  // Visual-only adaptation."));
 vm.createContext(ctx);vm.runInContext(promoCode+"\n"+life,ctx);
 function flush(){for(const [n,fn] of [...frames]){frames.delete(n);fn()}for(const [n,v] of [...ticks]){ticks.delete(n);v.fn()}}
 return {ctx,checks,intervals,frames,ticks,observers,flush,activate:()=>ctx.activate(),deactivate:()=>ctx.deactivate(),
  mutate(n){for(let i=0;i<n;i++)for(const o of observers)if(o.connected)o.fn([])},
  changeRole(x){admin=x;for(const f of events["afriflow:verified-role"]||[])f({detail:{role:x?"admin":"reader"}})},
  get promo(){return promo},get themeTimers(){return [...intervals.values()].filter(x=>x.ms===60000).length},get promoTimers(){return [...intervals.values()].filter(x=>x.ms===4000).length}};
}
test("twenty DOM mutation batches in one frame cause one profile refresh",()=>{
 const h=harness();h.activate();assert.equal(h.checks.cardIdentity,1);let n=h.checks.nav;h.mutate(20);assert.equal(h.checks.nav,n);assert.equal(h.frames.size,1);
 h.flush();assert.equal(h.checks.nav-n,1);assert.equal(h.checks.profile,2);assert.equal(h.checks.identity,1);assert.equal(h.checks.back,1);
 h.mutate(2);h.flush();assert.equal(h.checks.nav-n,2);
});
test("role loss cancels a pending callback before clearing the profile",()=>{
 const h=harness();h.activate();const n=h.checks.nav;h.mutate(20);h.changeRole(false);
 assert.equal(h.frames.size,0);assert.equal(h.intervals.size,0);assert.equal(h.promo,null);assert.equal(h.checks.clearCardIdentity,1);
 h.flush();assert.equal(h.checks.nav,n);h.mutate(4);assert.equal(h.frames.size,0);
 h.changeRole(true);assert.equal(h.themeTimers,1);assert.equal(h.promoTimers,0);assert.ok(h.promo.isConnected);
});
test("three reconnects cannot accumulate timers; no timers remain for non-admin",()=>{
 const h=harness();for(let i=0;i<3;i++){h.activate();assert.equal(h.themeTimers,1);assert.equal(h.promoTimers,0);assert.ok(h.promo.isConnected);h.deactivate();assert.equal(h.intervals.size,0)}
 assert.ok(h.observers.every(o=>!o.connected));
});
test("fallback without animation-frame support is cancellable and coalesced",()=>{
 const h=harness(source,{frameSupport:false});h.activate();h.mutate(20);assert.equal(h.ticks.size,1);h.flush();assert.equal(h.checks.identity,1);
 h.mutate(10);h.deactivate();assert.equal(h.ticks.size,0);h.flush();assert.equal(h.checks.identity,1);
});
test("static promo has one slide and never starts a rotation timer",()=>{
 const h=harness();h.activate();const p=h.promo;assert.equal((p.innerHTML.match(/afv-promo-slide/g)||[]).length,1);
 assert.equal(h.intervals.size,1);assert.equal(h.themeTimers,1);
 p.remove();h.mutate(1);h.flush();assert.equal(h.promoTimers,0);assert.equal(p.isConnected,false);
 h.deactivate();assert.equal(h.intervals.size,0);
});
if(process.env.AFRIFLOW_REFRESH_BASELINE)test("controlled before/after comparison of actual dispatches and active timers",()=>{
 const old=harness(fs.readFileSync(process.env.AFRIFLOW_REFRESH_BASELINE,"utf8")),next=harness();
 old.activate();next.activate();const a=old.checks.nav,b=next.checks.nav;old.mutate(20);next.mutate(20);old.flush();next.flush();
 assert.equal(old.checks.nav-a,20);assert.equal(next.checks.nav-b,1);
 for(let i=0;i<2;i++){old.deactivate();next.deactivate();old.activate();next.activate()}
 assert.equal(old.intervals.size,6);assert.equal(next.intervals.size,2);
 console.log(JSON.stringify({oldRefreshes:old.checks.nav-a-2,newRefreshes:next.checks.nav-b-2,oldTimers:old.intervals.size,newTimers:next.intervals.size}));
});
