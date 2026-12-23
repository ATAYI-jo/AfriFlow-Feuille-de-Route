const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const read=f=>fs.readFileSync(path.join(__dirname,"..",f),"utf8");
const profile=read("afriflow-profile.js");
const source=profile.slice(profile.indexOf("function profileLoadingHTML()"),profile.indexOf('async function open(){var p=$("profilePanel")'));
function harness(){
 const main={innerHTML:"old private profile",setAttribute(k,v){this[k]=v},removeAttribute(k){delete this[k]}};
 let opened=true,owner="one@example.test",requests=[];
 const panel={classList:{contains:()=>opened}};
 const context=vm.createContext({profileViewRun:0,$:id=>id==="profileMain"?main:panel,profileEmail:()=>owner,
  esc:s=>String(s).replaceAll("<","&lt;"),load:run=>new Promise((resolve,reject)=>requests.push({run,resolve,reject})),
  profilePage:()=>{main.innerHTML="verified profile";}});
 vm.runInContext(source,context);
 return {main,requests,context,run:()=>context.openProfileContent(),close(){opened=false;context.profileViewRun++;main.removeAttribute("aria-busy");},switch(){owner="two@example.test";context.profileViewRun++;main.removeAttribute("aria-busy");}};
}
test("profile opening replaces old content immediately with a neutral accessible loading shape",async()=>{
 const h=harness(),p=h.run();
 assert.match(h.main.innerHTML,/Chargement du profil/);
 assert.match(h.main.innerHTML,/role="status"/);
 assert.match(h.main.innerHTML,/aria-hidden="true"/);
 assert.doesNotMatch(h.main.innerHTML,/old private profile|verified profile|FCFA|parts|%/);
 assert.equal(h.main["aria-busy"],"true");
 assert.equal(h.requests.length,1);
 h.requests[0].resolve();await p;
 assert.equal(h.main.innerHTML,"verified profile");
 assert.equal(h.main["aria-busy"],undefined);
});
test("profile loading failure and close replace or clear the busy state without rendering stale data",async()=>{
 const h=harness(),p=h.run();h.requests[0].reject(new Error("<test>"));await p;
 assert.match(h.main.innerHTML,/Profil indisponible/);
 assert.doesNotMatch(h.main.innerHTML,/<test>/);assert.equal(h.main["aria-busy"],undefined);
 const p2=h.run();h.close();h.requests[1].resolve();await p2;
 assert.doesNotMatch(h.main.innerHTML,/verified profile/);
 assert.equal(h.main["aria-busy"],undefined);
});
test("late results from an older profile opening or different account cannot replace the loading view",async()=>{
 const h=harness(),first=h.run();h.switch();const second=h.run();
 h.requests[0].resolve();await first;
 assert.match(h.main.innerHTML,/Chargement du profil/);assert.equal(h.main["aria-busy"],"true");
 h.requests[1].resolve();await second;assert.equal(h.main.innerHTML,"verified profile");
 assert.equal(h.main["aria-busy"],undefined);
 assert.match(profile,/viewRun!==undefined&&viewRun!==profileViewRun/);
});
test("profile placeholders are scoped, non-animated and use theme variables",()=>{
 const css=read("afriflow-ux-polish.css");
 const block=css.slice(css.indexOf("/* Neutral glass loading state"));
 assert.match(block,/#profilePanel \.af-profile-loading/);
 assert.match(block,/color-mix\(in srgb,var\(--ink\)/);
 assert.doesNotMatch(block,/animation:|@keyframes/);
});
