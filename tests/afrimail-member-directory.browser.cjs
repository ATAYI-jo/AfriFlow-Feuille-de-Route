/* Integration test with synthetic members and mock APIs. Never logs into or writes to production. */
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const { chromium }=require("playwright");
const root=path.resolve(__dirname,"..");
const output=process.env.AFRIMAIL_DIRECTORY_SCREENSHOTS;
const fixtureMembers=[
  {email:"owner@private.invalid",display_name:"Compte courant"},
  {email:"one@private.invalid",display_name:"Amélie Exemple",job_title:"Responsable de projet",department:"Direction",avatar_kind:"photo",avatar_value:"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR42mP8/x8AAwMCAO+aX2sAAAAASUVORK5CYII="},
  {email:"two@private.invalid",display_name:"Brice Exemple",job_title:"Logistique",avatar_kind:"dicebear",avatar_value:"seed-private"},
  {email:"three@private.invalid",display_name:"<img src=x onerror=alert(1)>",job_title:"never@private.invalid",avatar_kind:"photo",avatar_value:"https://bad.invalid/image"},
  {email:"duplicate@private.invalid",name:"duplicate@private.invalid"},
  {email:"ONE@PRIVATE.INVALID",display_name:"Doublon"}
];
const html=String.raw`<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>
:root{--card:#fff;--ink:#172e24;--line:#c8d8cf;--green:#21593b;--muted:#4a665a;--font-family:Montserrat,system-ui,sans-serif}
html[data-theme=dark]{--card:#202b27;--ink:#ecf6f0;--line:#486052;--green:#79c897;--muted:#b7c9c1}
body{margin:0;color:var(--ink);background:var(--card)}button,input,textarea,select{font:inherit}#afMailLayer{position:fixed;inset:0;background:#0005;z-index:500;display:grid;place-items:center}.msg-box{background:var(--card);border-radius:8px;color:var(--ink);padding:16px;max-height:90vh;overflow:auto;width:min(560px,85vw)}.fm{display:grid;gap:8px}.fm input,.fm textarea{color:inherit;background:var(--card)}.rq{display:block;min-height:26px}[hidden]{display:none!important}
</style></head><body><main id="viewHost"></main><script>
window.loggedUserEmail="owner@private.invalid";window.USER_ROLE="reader";window.USER_NAME="Propriétaire fictif";window.afriMarketSession={access_mode:"shareholder_approved"};
window.metrics={members:0,write:0,actions:[],purposes:[]};window.mockMembers=MEMBERS;
window.AFRI={listMembers:async function(p){metrics.members++;metrics.purposes.push(p);return mockMembers}};
window.__sb={functions:{invoke:async function(name,o){metrics.actions.push(o.body.action);
 if(o.body.action==="status")return {data:{status:"connected",email:"owner@afriflow.cc.cd"}};
 if(o.body.action==="folders")return {data:{items:[]}};
 if(o.body.action==="list")return {data:{items:[{id:"mail-1",subject:"Amélie réunion projet",from:"collaborator@afriflow.cc.cd",preview:"Projet",unread:true},{id:"mail-2",subject:"Rapport logistique",from:"team@afriflow.cc.cd",preview:"Rapport"}]}};
 metrics.write++;throw Error("unexpected external action");
}},from(){return {select(){return this},like(){return this},order(){return this},limit:async()=>({data:[]}),insert(){metrics.write++;throw Error("unexpected mutation")}}}};
window.AfriAppearance={get:()=>document.documentElement.dataset.theme||"light",set:(mode)=>{document.documentElement.dataset.theme=mode;window.dispatchEvent(new CustomEvent("afriflow:appearance"))}};
</script></body></html>`.replace("MEMBERS",JSON.stringify(fixtureMembers).replace(/</g,"\\u003c"));
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:["--no-sandbox"]});
try{
 for(const [w,h] of [[1280,800],[375,812]])for(const theme of ["light","dark"]){
  const page=await browser.newPage({viewport:{width:w,height:h},colorScheme:theme,reducedMotion:"reduce"});
  const errors=[];const network=[];page.on("pageerror",e=>errors.push(e.message));page.on("request",r=>{if(/^https?:/.test(r.url()))network.push(r.url())});
  await page.route("http*/**",r=>r.request().url()==="https://afriflow.pages.dev/"?r.fulfill({body:html,contentType:"text/html"}):r.abort());
  await page.goto("https://afriflow.pages.dev/");
  await page.addStyleTag({path:path.join(root,"modules/messaging/afrimail.css")});
  await page.addScriptTag({path:path.join(root,"modules/messaging/internal-messaging.js")});
  await page.addScriptTag({path:path.join(root,"modules/messaging/afrimail.js")});
  await page.evaluate(mode=>{AfriAppearance.set(mode);AfriMail.open(document.querySelector("#viewHost"));},theme);
  await page.locator("[data-mail-items] button").first().waitFor();
  assert.equal(await page.evaluate(()=>metrics.members),0,"directory loads on demand only");
  const search=page.locator("[data-mail-search]");
  await search.click();const cards=page.locator(".af-mail-directory-card");
  await cards.first().waitFor();assert.equal(await cards.count(),4);
  assert.equal(await page.evaluate(()=>metrics.members),1);
  assert.doesNotMatch(await page.locator("#afMailDirectory").textContent(),/Responsable de projet|Logistique/);
  assert.doesNotMatch(await page.locator("#afMailDirectory").innerHTML(),/@private\.invalid|https:\/\/bad\.invalid|seed-private/);
  assert.equal(await page.locator(".af-mail-directory-avatar img").count(),1,"safe public photo only");
  assert.doesNotMatch(await page.locator("#afMailDirectory").innerHTML(),/<img src="x"/);
  if(output){fs.mkdirSync(output,{recursive:true});await page.screenshot({path:path.join(output,`annuaire-${w}-${theme}.png`)});}
  let rect=await page.locator("#afMailDirectory").boundingBox();assert.ok(rect&&rect.x>=0&&rect.x+rect.width<=w+1,"directory within viewport");
  await search.fill("amelie");assert.equal(await cards.count(),1,"accent insensitive member search");
  await search.fill("Amélie");assert.equal(await page.locator("[data-mail-items] button").count(),1,"mail search preserved");
  await page.getByRole("button",{name:"Tous les membres",exact:true}).click();
  assert.equal(await cards.count(),4);assert.equal(await page.locator("[data-mail-items] button").count(),1,"all-member filter doesn't clear mail search");
  await page.getByRole("button",{name:"Écrire à Amélie Exemple",exact:true}).click();
  await page.locator("#mList").waitFor();
  assert.equal(await page.locator("#mList input:checked").count(),1);
  assert.match(await page.locator("#mList label").first().textContent(),/Amélie Exemple/);
  assert.doesNotMatch(await page.locator("#mList").innerHTML(),/@private\.invalid/);
  assert.equal(await page.evaluate(()=>metrics.members),2,"composer refreshes existing recipient set");
  assert.equal(await page.evaluate(()=>metrics.write),0);
  await page.locator("#mBack").click();
  await search.click();await cards.first().waitFor();await page.getByRole("button",{name:"Tous les membres",exact:true}).click();
  await page.getByRole("button",{name:"Sélection multiple",exact:true}).click();
  await page.getByRole("button",{name:"Tout sélectionner",exact:true}).click();
  assert.match(await page.locator(".af-mail-directory-bulk").textContent(),/4 sélectionnés/);
  await page.evaluate(()=>{mockMembers=mockMembers.filter(m=>m.email!=="two@private.invalid")});
  await page.locator(".af-mail-directory-bulk").getByRole("button",{name:"Écrire",exact:true}).click();
  await page.locator("#mList").waitFor();
  assert.equal(await page.locator("#mList input:checked").count(),3,"revoked/stale recipient removed by fresh selector");
  assert.equal(await page.evaluate(()=>metrics.write),0,"never sends on selection");
  assert.deepEqual(await page.evaluate(()=>metrics.purposes),["mail-annuaire","mail-annuaire","mail-annuaire","mail-annuaire"]);
  await page.locator("#mBack").click();
  await search.click();await search.press("Escape");assert.equal(await page.locator("#afMailDirectory").isVisible(),false);
  await page.evaluate(()=>{window.USER_ROLE="guest";window.dispatchEvent(new CustomEvent("afriflow:verified-role"));});assert.equal(await page.locator("#afMailDirectory").count(),0);
  assert.equal(await page.evaluate(()=>AfriMail.open(document.querySelector("#viewHost"))),false);
  assert.deepEqual(errors,[]);assert(network.every(u=>u.startsWith("https://afriflow.pages.dev/")));
  console.log(`OK ${w}x${h} ${theme}: directory, filter, single/multi, fresh revalidation, private addresses hidden, no writes.`);
  await page.close();
 }
 // Do not display delayed results after account change.
 const page=await browser.newPage();await page.route("http*/**",r=>r.request().url()==="https://afriflow.pages.dev/"?r.fulfill({body:html,contentType:"text/html"}):r.abort());await page.goto("https://afriflow.pages.dev/");
 await page.addScriptTag({path:path.join(root,"modules/messaging/afrimail.js")});
 await page.evaluate(()=>{AFRI.listMembers=()=>new Promise(resolve=>window.resolveDirectory=resolve);AfriMail.open(document.querySelector("#viewHost"))});
 await page.locator("[data-mail-items] button").first().waitFor();await page.locator("[data-mail-search]").click();
 await page.evaluate(()=>{window.loggedUserEmail="other@private.invalid";window.dispatchEvent(new CustomEvent("afriflow:verified-role"));window.resolveDirectory(mockMembers)});
 assert.equal(await page.locator("#afMailDirectory").count(),0);
 console.log("OK stale directory response discarded on owner change");
 await page.close();
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
