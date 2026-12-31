const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),crypto=require("node:crypto");
const root=path.join(__dirname,".."),html=fs.readFileSync(path.join(root,"index.html"),"utf8"),css=fs.readFileSync(path.join(root,"modules/ui/startup.css"),"utf8");
const shell=html.slice(html.indexOf('<div id="afStartup"'),html.indexOf('</div>\n  \n<style>',html.indexOf('<div id="afStartup"')));
test("startup shell is a neutral responsive skeleton rather than a centred splash",()=>{
 assert.match(shell,/class="af-start-layout" aria-hidden="true"/);
 assert.match(shell,/class="af-start-head"/);assert.match(shell,/class="af-start-banner"/);assert.match(shell,/class="af-start-cards"/);
 assert.equal((shell.match(/<i><\/i>/g)||[]).length,16);
 assert.doesNotMatch(shell,/user|email|profileMain|admin|Mes parts/i);
 assert.match(css,/grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/);
 assert.match(css,/@media\(max-width:700px\)[\s\S]*grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
 assert.match(css,/data-theme="dark"/);
 assert.match(css,/@media\(prefers-reduced-motion:no-preference\)/);
 assert.match(css,/animation:af-start-shimmer 2\.8s ease-in-out infinite/);
 assert.match(css,/\.af-start-layout::after/);
 assert.match(css,/:not\(\[data-af-start-failed\]\)/);
 assert.doesNotMatch(css,/background-position\s*:/);
});
test("status and retry remain accessible and no unverified content is shown",()=>{
 assert.match(shell,/role="status" aria-live="polite" aria-atomic="true"/);
 assert.match(shell,/<p id="afStartupMessage">Chargement de votre espace…<\/p>/);
 assert.match(shell,/<button id="afStartupRetry" type="button" hidden>Réessayer<\/button>/);
 assert.match(css,/html\.af-startup-pending body > :not\(#afStartup\):not\(#intro\):not\(#afProfessionalSetup\) \*/);
 assert.match(css,/visibility:hidden!important/);
 assert.match(css,/:not\(\[data-af-start-retry\]\) \.af-start-status\{[^}]*clip-path:inset\(50%\)/);
 assert.match(css,/html:not\(\.af-startup-pending\) #afStartup\{display:none!important\}/);
});
test("asset is versioned without adding a script or moving authentication gates",()=>{
 const v=crypto.createHash("sha256").update(css).digest("hex").slice(0,16);
 assert.ok(html.includes('modules/ui/startup.css?v='+v));
 const script=fs.readFileSync(path.join(root,"modules/ui/startup.js"),"utf8");
 assert.ok(html.includes("modules/ui/startup.js?v="+crypto.createHash("sha256").update(script).digest("hex").slice(0,16)));
 assert.match(script,/mode === "error"\) shell\.setAttribute\("data-af-start-failed"/);
 assert.match(script,/if \(retry\) shell\.setAttribute\("data-af-start-retry"/);
 assert.match(script,/!domReady \|\| !mounted \|\| mode === "pending" \|\| mode === "error"/);
 assert.match(script,/document\.documentElement\.classList\.remove\("af-startup-pending"\)/);
 assert.match(script,/retry = true;\s*paint\(\);[\s\S]*20000/);
});
test("normal loading keeps its live message offscreen, slow loading can retry, and failure stops the sheen",()=>{
 const vm=require("node:vm"),attrs=new Map(),nodes=new Map(),timers=[];
 const doc={
   readyState:"complete",documentElement:{classList:{remove(){}}},
   getElementById(id){
     if(!nodes.has(id))nodes.set(id,{
       hidden:false,textContent:"",addEventListener(){},
       setAttribute(k,v){if(id==="afStartup")attrs.set(k,v)},
       removeAttribute(k){if(id==="afStartup")attrs.delete(k)}
     });
     return nodes.get(id);
   }
 };
 const context={document:doc,window:{dispatchEvent(){}},CustomEvent:function(){},setTimeout(fn,ms){timers.push({fn,ms});return 1},clearTimeout(){}};
 vm.runInNewContext(fs.readFileSync(path.join(root,"modules/ui/startup.js"),"utf8"),context);
 assert.equal(doc.getElementById("afStartupRetry").hidden,true);
 assert.equal(attrs.has("data-af-start-retry"),false);
 assert.equal(attrs.has("data-af-start-failed"),false);
 timers.find(t=>t.ms===20000).fn();
 assert.equal(doc.getElementById("afStartupRetry").hidden,false);
 assert.equal(attrs.has("data-af-start-retry"),true);
 assert.equal(attrs.has("data-af-start-failed"),false);
 context.window.AfriStartup.fail("Erreur simulée");
 assert.equal(attrs.has("data-af-start-failed"),true);
 assert.equal(doc.getElementById("afStartupMessage").textContent,"Erreur simulée");
 assert.equal(doc.getElementById("afStartupRetry").hidden,false);
});

test("Only a non-sensitive visual route hint is retained; verified guest and onboarding override it",()=>{
 const vm=require("node:vm"),stored=new Map(),attrs=new Map(),nodes=new Map();
 stored.set("afriflow_startup_layout_v1","home");
 const document={
   readyState:"complete",documentElement:{classList:{remove(){}},setAttribute(k,v){attrs.set(k,v)}},
   getElementById(id){if(!nodes.has(id))nodes.set(id,{hidden:false,textContent:"",addEventListener(){},setAttribute(){},removeAttribute(){}});return nodes.get(id)}
 };
 const context={document,window:{dispatchEvent(){}},sessionStorage:{getItem:k=>stored.get(k),setItem:(k,v)=>stored.set(k,v)},CustomEvent:function(){},setTimeout(){return 1},clearTimeout(){}};
 vm.runInNewContext(fs.readFileSync(path.join(root,"modules/ui/startup.js"),"utf8"),context);
 const api=context.window.AfriStartup;
 assert.equal(attrs.get("data-af-start-layout"),"home");
 assert.equal(api.state(),"pending");
 api.resolveAuth("guest");assert.equal(attrs.get("data-af-start-layout"),"market");
 api.resolveAuth("onboarding");assert.equal(attrs.get("data-af-start-layout"),"neutral");
 api.layout("workspace");assert.equal(attrs.get("data-af-start-layout"),"workspace");
 for(const [route,shape] of Object.entries({home:"home",market:"market",documents:"files",direction:"files",pabc123:"files",treasury:"statement",admin:"dashboard",partners:"dashboard",censor:"dashboard",personal:"dashboard",deadlines:"timeline",marketing:"timeline",unknown:"workspace"})){
   api.layoutForRoute(route);assert.equal(attrs.get("data-af-start-layout"),shape,route);
   assert.equal(stored.get("afriflow_startup_layout_v1"),shape,route);
   if(shape!=="market")assert.ok(css.includes('data-af-start-layout="'+shape+'"'),shape);
 }
 api.resolveAuth("guest");assert.equal(attrs.get("data-af-start-layout"),"market");
 api.layout("private@example.invalid");assert.equal(attrs.get("data-af-start-layout"),"neutral");
 assert.deepEqual([...stored],[["afriflow_startup_layout_v1","neutral"]]);
 assert.match(css,/data-af-start-layout="home"/);assert.match(css,/data-af-start-layout="workspace"/);
});

test("Stored viewport is bounded geometry, restores only matching public or verified member scope",()=>{
 const vm=require("node:vm"),script=fs.readFileSync(path.join(root,"modules/ui/startup.js"),"utf8");
 const sample={v:1,scope:"public",layout:"market",tab:"favorites",w:375,h:812,y:1300,at:Date.now(),boxes:[[10,0,160,300,2]]};
 function boot(snapshot,owner="",user=""){
  const stored=new Map([["afriflow_startup_layout_v1","market"],["afriflow_startup_position_v1",JSON.stringify(snapshot)]]);
  const nodes=new Map(),target={scrollHeight:4000,clientHeight:812,scrollTop:0};
  const document={readyState:"complete",documentElement:{clientWidth:375,classList:{remove(){}},setAttribute(){}},body:{classList:{contains:s=>s==="af-market-mode"}},scrollingElement:target,querySelector(){return null;},
   getElementById(id){if(id==="market-view")return {...target,scrollHeight:812};if(!nodes.has(id))nodes.set(id,{hidden:false,textContent:"",addEventListener(){},setAttribute(){},removeAttribute(){}});return nodes.get(id);}};
  const window={innerWidth:375,innerHeight:812,loggedUserEmail:user,dispatchEvent(){},AfriMarket:{viewportContext:()=>({ready:true,tab:"favorites"})}};
  vm.runInNewContext(script,{document,window,sessionStorage:{getItem:k=>stored.get(k),setItem:(k,v)=>stored.set(k,v),removeItem:k=>stored.delete(k)},localStorage:{getItem:()=>JSON.stringify({e:owner})},getComputedStyle:()=>({overflowY:"visible"}),CustomEvent:function(){},setTimeout(){return 1},clearTimeout(){}});
  return {api:window.AfriStartup,target,stored};
 }
 let b=boot(sample);assert.equal(b.api.marketTab(),"favorites");b.api.resolveAuth("guest");b.api.routeReady();assert.equal(b.target.scrollTop,1300);
 b=boot({...sample,y:0});b.api.resolveAuth("guest");b.api.routeReady();assert.equal(b.target.scrollTop,0);
 b=boot({...sample,tone:"invalid"});assert.equal(b.api.marketTab(),"home");
 b=boot({...sample,at:Date.now()-1900000});assert.equal(b.api.marketTab(),"home");
 b=boot({...sample,boxes:[[0,0,9999,30,2]]});assert.equal(b.api.marketTab(),"home");
 b=boot({...sample,scope:"member"},"fixture@example.invalid","");assert.equal(b.api.marketTab(),"home");b.api.resolveAuth("guest");assert.equal(b.stored.has("afriflow_startup_position_v1"),false);
 b=boot({...sample,scope:"member"},"fixture@example.invalid","another@example.invalid");b.api.resolveAuth("authenticated");assert.equal(b.api.marketTab(),"home");
 b=boot({...sample,scope:"member"},"fixture@example.invalid","fixture@example.invalid");assert.equal(b.api.marketTab(),"favorites");b.api.resolveAuth("authenticated");b.api.routeReady();assert.equal(b.target.scrollTop,1300);
});

test("Returning member wireframe is only anonymous local geometry and the auth gate stays closed",()=>{
 const script=fs.readFileSync(path.join(root,"modules/ui/startup.js"),"utf8");
 assert.match(script,/function canPaintEarly\(\)/);
 assert.match(script,/!!initialOwner && \(position\.layout==="market" \|\| \(!!initialRoute && layoutForRoute\(initialRoute\)===position\.layout\)\)/);
 assert.match(script,/if\(verified \? !selectionMatches\(\) : !canPaintEarly\(\)\)return/);
 assert.match(script,/position\.boxes\.forEach/);
 assert.match(script,/createElementNS\(ns,"rect"\)/);
 assert.match(script,/mode === "pending" \|\| mode === "error"/);
 assert.doesNotMatch(script,/outerHTML|innerHTML|toDataURL|\.textContent\s*[:=]\s*el\./);
});
