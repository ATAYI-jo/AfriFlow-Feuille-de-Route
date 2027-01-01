const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),crypto=require("node:crypto");
const workspace=fs.readFileSync("afriflow-workspace.js","utf8");
const native=fs.readFileSync("modules/messaging/afrimail.js","utf8");
const html=fs.readFileSync("index.html","utf8");
const mail=fs.readFileSync("modules/messaging/internal-messaging.js","utf8");
test("AfriMail opens an in-app route only after verified role; approved mark, no external link in the sidebar",()=>{
 assert.match(workspace,/mailVerifiedOwner===mailOwner\(\)&&mailVerifiedRole===window.USER_ROLE/);
 assert.match(workspace,/mailVerifiedRole==="admin"\|\|\(\["reader","editor"\]\.includes\(mailVerifiedRole\)&&window.afriMarketSession\?\.access_mode==="shareholder_approved"\)/);
 assert.match(workspace,/window.addEventListener\("afriflow:verified-role"/);
 assert.match(workspace,/if\(id==="afrimail"&&!afriMailAllowed\(\)\)/);
 assert.match(workspace,/data-id="afrimail" data-afrimail-fixed><img class="af-mail-nav-mark" src="\/assets\/afrimail\/ribbon-symbol-[a-f0-9]+\.png"[^>]+><span class="af-mail-nav-name">AfriMail<\/span>/);
 assert.doesNotMatch(workspace,/href=.*larksuite|AF_MAIL_SYMBOL|data-afrimail-play/);
 assert.match(workspace,/window.AfriMail.open\(\$\("viewHost"\),\{intro:!preserving,callback:options.mailCallback\}\)/);
});
test("Original internal messages are integrated in the unified inbox, with legacy route preserved for other roles",()=>{
 assert.match(workspace,/if\(mail\)base.push\(\{id:"afrimail",n:"AfriMail"\}\)/);
 assert.match(native,/INTERNAL_IN","Messages internes"/);
 assert.match(native,/window.AfriInternalHistory.list\(source.folder\)/);
 assert.match(native,/window.AfriInternalHistory.read\(row.id\)/);
 assert.match(workspace,/else base.push\(\{id:"messages",n:"Messagerie"\}\)/);
 assert.match(workspace,/if\(id==="messages"\)\{[\s\S]*?if\(window.renMsg\)window.renMsg\(\);[\s\S]*?return;/);
 assert.match(mail,/b.hasAttribute\("data-afrimail-history"\)\?"Historique messagerie interne":"Messagerie"/);
 assert.match(mail,/window.MSG_UNREAD=n/);
 assert.match(html,/if\(b.hasAttribute\("data-afrimail-fixed"\)\)return/);
 assert.match(fs.readFileSync("modules/admin/access-controls.js","utf8"),/id==="messages"\|\|id==="afrimail"/);
});
test("Approved ribbon animation is opt-in at manual route click; exact versioned files; reduced motion and cleanup",()=>{
 for(const a of native.matchAll(/"\/(assets\/afrimail\/ribbon-([a-f0-9]{16})\.webp)"/g)){
  const bytes=fs.readFileSync(a[1]);assert.equal(crypto.createHash("sha256").update(bytes).digest("hex").slice(0,16),a[2]);
  for(const file of ["_worker.js","tools/build-public.cjs"])assert(fs.readFileSync(file,"utf8").includes("/"+a[1]));
  assert(bytes.length<900000);
 }
 assert.equal([...native.matchAll(/"\/assets\/afrimail\/(?!guide-liaison-)/g)].length,3);
 assert.match(native,/if\(options\?\.intro\)playIntro\(s\)/);
 assert.match(native,/prefers-reduced-motion: reduce/);
 assert.match(native,/image.addEventListener\("load",/);
 assert.match(native,/URL.createObjectURL\(b\)/);
 assert.match(native,/URL.revokeObjectURL/);
 assert.match(fs.readFileSync("modules/messaging/afrimail.css","utf8"),/\.af-native-mail \.af-mail-intro\{[^}]*background:transparent/);
 assert.match(native,/setTimeout\(finish,3300\)/);
 assert.match(native,/af-mail-intro-fallback/);assert.match(native,/systemReducedIntro/);
});
test("Client uses the authenticated Edge function, not a Lark tenant token or arbitrary mailbox; remote content is text",()=>{
 assert.match(native,/sb.functions.invoke\("afrimail",\{body:Object.assign\(\{action:action\}/);
 assert.match(native,/u.hostname!=="accounts.larksuite.com"\|\|u.pathname!=="\/open-apis\/authen\/v1\/authorize"/);
 assert.match(native,/target="_blank" rel="noopener noreferrer"/);
 assert.match(native,/node\("div",m.body_text/);
 assert.doesNotMatch(native,/localStorage\.|sessionStorage\.|innerHTML\s*=\s*m\./);
});

test("AfriMail shares the account-scoped appearance engine; no separate theme preference",()=>{
 assert.match(native,/window\.AfriAppearance\?\.set\?\.\(b\.dataset\.mailTheme\)/);
 assert.match(native,/data-mail-theme="light"/);assert.match(native,/data-mail-theme="dark"/);
 assert.match(native,/afriflow:appearance/);
});

test("Approved transparent AfriMail mark is in the header beside its name",()=>{
 assert.match(native,/class="af-mail-brand"><img src="\/assets\/afrimail\/ribbon-symbol-[a-f0-9]+\.png"[^>]+><h1>AfriMail<\/h1>/);
 assert.match(fs.readFileSync("modules/messaging/afrimail.css","utf8"),/\.af-mail-brand img\{[^}]*background:transparent!important/);
});

test("AfriMail status exposes professional folders only to a server-mapped account",()=>{
 assert.match(native,/var LARK_ALLOWED=\["https:\/\/afriflow\.pages\.dev","https:\/\/afrimail-pilot\.afriflow\.pages\.dev"\]\.includes\(location.origin\)/);
 assert.match(native,/var hasLark=LARK_ALLOWED&&\["connected","needs_connection","reconnect_required"\]\.includes\(status\)/);
 assert.match(native,/if\(!hasLark&&!internalAvailable\(s.folder\)\)s.folder="INBOX"/);
 assert.match(native,/s.folders=folders.filter\(function\(f\)\{return s.hasLark\|\|internalAvailable\(f\[0\]\)/);
 assert.match(native,/if\(!LARK_ALLOWED\)throw Error\("disabled"\)/);
});

test("Sidebar uses exact current-account unread count, 99+ overflow and no duplicated label",()=>{
 assert.match(workspace,/count>99\?"99\+":String\(count\)/);
 assert.match(workspace,/detail.account!==account\)return/);
 assert.match(workspace,/navUnreadOwner===mailOwner\(\)/);
 assert.match(workspace,/mailBadgeHTML\(\)/);
 assert.match(mail,/select\("key",\{count:"exact",head:true\}\)/);
 assert.match(mail,/!b.querySelector\("\[data-mail-nav-count\]"\)/);
 assert.match(fs.readFileSync("modules/messaging/afrimail.css","utf8"),/af-mail-nav-count\[hidden\]\{display:none!important\}/);
});
test("Unread counter renders 1, 99 and 99+; ignores another user's event and clears when account changes",()=>{
 const vm=require("node:vm"),callbacks={},badge={hidden:true,textContent:""},attrs={},button={dataset:{id:"afrimail"},querySelector(){return badge},setAttribute(k,v){attrs[k]=v}};
 const context={window:{loggedUserEmail:"a@example.invalid",addEventListener:(n,fn)=>callbacks[n]=fn},document:{querySelectorAll:()=>[button]}};
 vm.runInNewContext(workspace.slice(workspace.indexOf('var mailVerifiedOwner='),workspace.indexOf('function restoreAfriMailCallback()')),context);
 const update=count=>callbacks["afriflow:internal-unread"]({detail:{account:"a@example.invalid",count}});
 update(1);assert.equal(badge.textContent,"1");assert.equal(badge.hidden,false);assert.equal(attrs["aria-label"],"AfriMail · 1 message interne non lu");
 update(99);assert.equal(badge.textContent,"99");
 update(100);assert.equal(badge.textContent,"99+");
 callbacks["afriflow:internal-unread"]({detail:{account:"b@example.invalid",count:2}});
 assert.equal(badge.textContent,"99+");
 context.window.loggedUserEmail="b@example.invalid";
 vm.runInNewContext("paintMailNavUnread()",context);
 assert.equal(badge.hidden,true);
});

test("Native PiP is requested only by the external link click; no floating panel inside mail",()=>{
 const asset=native.match(/"\/(assets\/afrimail\/guide-liaison-([a-f0-9]{16})\.mp4)"/);
 assert.ok(asset);
 const bytes=fs.readFileSync(asset[1]);assert.equal(crypto.createHash("sha256").update(bytes).digest("hex").slice(0,16),asset[2]);assert.ok(bytes.length<600000);
 for(const file of ["_worker.js","tools/build-public.cjs"])assert(fs.readFileSync(file,"utf8").includes("/"+asset[1]));
 assert.match(native,/data-mail-connect\]"\)\.onclick=function\(\)\{connect\(s\);\}/);
 assert.match(native,/data-mail-auth-link\]"\)\.onclick=function\(\)\{startLinkGuide\(s\);\}/);
 const guide=native.slice(native.indexOf("// Lark is a separate origin."),native.indexOf("async function connect(s)"));
 assert.doesNotMatch(guide,/@gmail\.com|<input|request\("connect"\)|localStorage|sessionStorage|showModal\(|node\("aside"\)/);
 assert.match(guide,/v\.webkitSetPresentationMode\("picture-in-picture"\)/);
 assert.match(guide,/v\.requestPictureInPicture\(\)/);
 assert.match(guide,/v\.currentTime=7\.1/);
 assert.match(guide,/document.body.append\(v\)/);
 assert.match(native,/if\(s\)\{closeLinkGuide\(s,false\);/);
});
