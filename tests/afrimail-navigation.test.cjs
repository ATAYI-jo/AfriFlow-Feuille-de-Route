const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),crypto=require("node:crypto");
const workspace=fs.readFileSync("afriflow-workspace.js","utf8");
const html=fs.readFileSync("index.html","utf8");
const mail=fs.readFileSync("modules/messaging/internal-messaging.js","utf8");
test("AfriMail opens the documented fixed HTTPS URL, without identity or tokens, and only after verified role",()=>{
 assert.match(workspace,/AF_MAIL_URL="https:\/\/www\.larksuite\.com\/mail"/);
 assert.match(workspace,/target="_blank" rel="noopener noreferrer"/);
 assert.match(workspace,/mailVerifiedOwner===mailOwner\(\)&&mailVerifiedRole===window.USER_ROLE/);
 assert.match(workspace,/mailVerifiedRole==="admin"\|\|\(\["reader","editor"\]\.includes\(mailVerifiedRole\)&&window.afriMarketSession\?\.access_mode==="shareholder_approved"\)/);
 assert.match(workspace,/window.addEventListener\("afriflow:verified-role"/);
 assert.match(workspace,/if\(!afriMailAllowed\(\)\)\{e.preventDefault\(\)/);
 assert.doesNotMatch(workspace,/larksuite\.com\/admin|wjpyhk8lmc0g/);
});
test("Original internal messages route and unread polling stay intact under distinct history label",()=>{
 assert.match(workspace,/\{id:"messages",n:"Historique messagerie interne",history:true\}/);
 assert.match(workspace,/else base.push\(\{id:"messages",n:"Messagerie"\}\)/);
 assert.match(workspace,/if\(id==="messages"\)\{[\s\S]*?if\(window.renMsg\)window.renMsg\(\);[\s\S]*?return;/);
 assert.match(mail,/b.hasAttribute\("data-afrimail-history"\)\?"Historique messagerie interne":"Messagerie"/);
 assert.match(mail,/window.MSG_UNREAD=n/);
 assert.match(html,/if\(b.hasAttribute\("data-afrimail-fixed"\)\)return/);
 assert.match(fs.readFileSync("modules/admin/access-controls.js","utf8"),/id==="messages"\|\|id==="afrimail"/);
});
test("Brand assets are exact versioned public files; video is never autoplayed",()=>{
 for(const a of workspace.matchAll(/"\/(assets\/afrimail\/(?:symbol|animation)-([a-f0-9]{16})\.(?:webp|mp4|webm))"/g)){
  const bytes=fs.readFileSync(a[1]);assert.equal(crypto.createHash("sha256").update(bytes).digest("hex").slice(0,16),a[2]);
  for(const file of ["_worker.js","tools/build-public.cjs"])assert(fs.readFileSync(file,"utf8").includes("/"+a[1]));
  assert(bytes.length<600000);
 }
 assert.equal([...workspace.matchAll(/"\/assets\/afrimail\//g)].length,3);
 assert.match(workspace,/<video controls preload="none" playsinline/);
 assert.match(workspace,/\[AF_MAIL_WEBM,"video\/webm"\],\[AF_MAIL_VIDEO,"video\/mp4"\]/);
 assert.doesNotMatch(workspace,/<video[^>]+autoplay/);
 assert.match(workspace,/video.pause\(\);video.removeAttribute\("src"\);video.replaceChildren\(\);video.load\(\)/);
});
