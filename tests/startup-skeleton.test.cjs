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
 assert.doesNotMatch(css,/animation:|@keyframes/);
});
test("status and retry remain accessible and no unverified content is shown",()=>{
 assert.match(shell,/role="status" aria-live="polite" aria-atomic="true"/);
 assert.match(shell,/<p id="afStartupMessage">Chargement de votre espace…<\/p>/);
 assert.match(shell,/<button id="afStartupRetry" type="button" hidden>Réessayer<\/button>/);
 assert.match(css,/html\.af-startup-pending body > :not\(#afStartup\):not\(#intro\) \*/);
 assert.match(css,/visibility:hidden!important/);
 assert.match(css,/html:not\(\.af-startup-pending\) #afStartup\{display:none!important\}/);
});
test("asset is versioned without adding a script or moving authentication gates",()=>{
 const v=crypto.createHash("sha256").update(css).digest("hex").slice(0,16);
 assert.ok(html.includes('modules/ui/startup.css?v='+v));
 const script=fs.readFileSync(path.join(root,"modules/ui/startup.js"),"utf8");
 assert.match(script,/!domReady \|\| !mounted \|\| mode === "pending" \|\| mode === "error"/);
 assert.match(script,/document\.documentElement\.classList\.remove\("af-startup-pending"\)/);
 assert.match(script,/retry = true;\s*paint\(\);[\s\S]*20000/);
});
