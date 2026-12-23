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
 assert.match(css,/html\.af-startup-pending body > :not\(#afStartup\):not\(#intro\) \*/);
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
