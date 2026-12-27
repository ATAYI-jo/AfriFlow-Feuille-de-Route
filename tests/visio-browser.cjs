const {chromium}=require('playwright');
const assert=require("node:assert/strict");
(async()=>{
 const browser=await chromium.launch({channel:"chrome",headless:true});
 try{
 for(const [width,height,moderator] of [[375,812,true],[1366,768,false],[320,568,true],[568,320,true],[812,375,false],[768,1024,true]]){
 const page=await browser.newPage({viewport:{width,height}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route("https://test.invalid/**",route=>route.fulfill({contentType:"text/html",body:"<!doctype html><body></body>"}));
 await page.route("https://test.invalid/logo.svg*",route=>route.fulfill({path:"logo.svg",contentType:"image/svg+xml"}));
 await page.route("https://test.invalid/afriflow-accueil-anime.webp*",route=>route.fulfill({path:"afriflow-accueil-anime.webp",contentType:"image/webp"}));
 await page.emulateMedia({reducedMotion:width===320?"reduce":"no-preference"});
 await page.goto("https://test.invalid/");
 await page.evaluate(()=>{
   window.loggedUserEmail="test";
   window.__sb={rpc:async(name,params)=>{
     if(name!=="af_meeting_live_presence"||params.p_meeting_id!=="mtest01")throw Error("unexpected query");
     if(window.historyResponse)return window.historyResponse;
     return new Promise(resolve=>window.finishHistory=resolve);
   }};
   const participant=(name,sid)=>({name,sid,identity:sid,trackPublications:new Map()});
   class Room{
     localParticipant=participant("Joël Atayi","a");
     remoteParticipants=new Map([["b",participant("Marie K.","b")],["c",participant("Pierre D.","c")]]);
     canPlaybackAudio=true;
     constructor(){window.testRoom=this;this.localParticipant.publishData=async()=>{}}
     on(e,cb){const prev=window.events[e];window.events[e]=(...args)=>{prev?.(...args);cb(...args)}}
     connect(){} disconnect(){}
   }
   window.events={};
   window.LivekitClient={Room,RoomEvent:new Proxy({},{get:(t,k)=>k}),Track:{Source:{},Kind:{}}};
 });
 await page.addScriptTag({path:"modules/collaboration/visio.js"});
 await page.evaluate(moderator=>window.AfriVisio.open({meeting:{id:"mtest01",mode:"visio",start:Date.now(),dur:60,title:"Comité de direction · Suivi des activités"},serverNow:Date.now(),visio:{token:"dummy",moderator,roster:["a","b","c","d","e"].map(identity=>({identity,name:"Membre "+identity}))}},"test"),moderator);
 await page.locator("header img").evaluate(img=>img.decode());
 assert.match(await page.locator(".am-name").textContent(),/AfriMeetby AfriFlow/);
 assert.equal(await page.locator("header img").evaluate(img=>img.currentSrc.includes("webp")),width!==320);
 assert.equal(await page.locator("article").count(),5);
 const past=page.locator('.am-absence-status[data-identity="d"]');
 assert.equal(await past.textContent(),"Vérification…");
 await page.evaluate(()=>{
   const t=Date.now()-1800000;
   window.finishHistory(window.historyResponse={data:[{identity:"d",seen:true,returned:true,periods:[[t,t+1035000,null],[t+1100000,t+1204000,null],[t+1205000,t+1237000,null]]},{identity:"e",seen:false},{identity:"b",seen:true,returned:true}]});
 });
 assert.equal(await past.textContent(),"Déconnecté");
 assert.equal(await page.locator('.am-absence-status[data-identity="e"]').textContent(),"Absent");
 assert.match(await page.locator('article[data-key="b:false"]').innerText(),/Reconnecté/);
 await page.click("#am-tools");await page.click("#am-presence summary");
 await page.locator("#am-timeline").filter({hasText:"00:19:31"}).waitFor();
 assert.match(await page.locator("#am-timeline").innerText(),/Membre d · Déconnecté[\s\S]*00:19:31/);
 await page.click("#am-close");
 await page.evaluate(()=>{
   const p={identity:"d",sid:"d2",name:"Membre d",trackPublications:new Map()};
   testRoom.remoteParticipants.set("d",p);events.ParticipantConnected(p);
 });
 assert.equal(await past.count(),0);
 await page.evaluate(()=>{const p=testRoom.remoteParticipants.get("d");testRoom.remoteParticipants.delete("d");events.ParticipantDisconnected(p)});
 assert.equal(await past.textContent(),"Déconnecté");
 // The server can still report seen:false immediately after a quick visit.
 const visitor=page.locator('.am-absence-status[data-identity="e"]');
 assert.equal(await visitor.textContent(),"Absent");
 await page.evaluate(()=>{
   const p={identity:"e",sid:"e1",name:"Membre e",trackPublications:new Map()};
   testRoom.remoteParticipants.set("e",p);events.ParticipantConnected(p);
 });
 assert.equal(await visitor.count(),0);
 await page.evaluate(()=>{
   const p=testRoom.remoteParticipants.get("e");
   testRoom.remoteParticipants.delete("e");events.ParticipantDisconnected(p);
 });
 assert.equal(await visitor.textContent(),"Déconnecté");
 assert.equal(await page.locator("#vote").isVisible(),moderator);
 await page.click("#hand");assert.match(await page.locator("article").first().innerText(),/Main levée/);
 await page.click("#chat");await page.fill("aside input","Bonjour");await page.click("aside form button");assert.match(await page.locator("aside").innerText(),/Bonjour/);const visibleChat=await page.locator("aside form").evaluate(form=>{
   const box=form.getBoundingClientRect(),stage=form.closest(".am-stage").getBoundingClientRect();
   return box.bottom<=stage.bottom+1&&box.right<=stage.right+1&&box.bottom<=innerHeight;
 });
 assert.ok(visibleChat,"Chat accessible at "+width);
 await page.keyboard.press("Escape");assert.equal(await page.locator("aside").isVisible(),false);
 await page.click("#reaction");await page.keyboard.press("Escape");
 assert.equal(await page.locator("#am-reactions").isVisible(),false);
 await page.keyboard.press("Escape");assert.equal(await page.locator("dialog").count(),1);
 await page.click("#am-theme-toggle");
 await page.evaluate(()=>window.events.DataReceived(new TextEncoder().encode(JSON.stringify({id:"x",question:"Faux"})),{identity:"b",metadata:"{}"},0,"af-visio"));
 assert.equal(await page.locator("#poll").isVisible(),false);
 if(moderator){
 await page.click("#vote");await page.keyboard.press("Escape");
 assert.equal(await page.locator("#poll").isVisible(),false);
 await page.click("#vote");await page.fill("#poll input","Valider le calendrier ?");await page.getByText("Lancer",{exact:true}).click();
 await page.getByText("Oui · 0").click();await page.getByText("Oui · 1").waitFor();
 await page.getByText("Clôturer").click();await page.getByText("Masquer").click();
 }
 const request=async moderator=>page.evaluate(moderator=>{
   const packet=new TextEncoder().encode(JSON.stringify({id:"01234567-0123-4567-89ab-0123456789ab",action:"request"}));
   window.events.DataReceived(packet,{identity:"b",name:"Marie",metadata:JSON.stringify({moderator})},0,"af-record-v1");
 },moderator);
 await request(false);assert.equal(await page.locator("#am-rec-banner").isVisible(),false);
 await request(true);await page.click("#am-rec-no");
 assert.equal(await page.locator("#am-rec-banner").isVisible(),false);
 await page.click("#am-tools");
 await page.getByText("Sous-titres et transcription",{exact:true}).click();
 await page.fill("#am-manual","Bonjour au groupe");await page.click("#am-caption-send");
 assert.match(await page.locator("#am-transcript").innerText(),/Bonjour au groupe/);
 await page.getByText("Sous-titres et transcription",{exact:true}).click();
 await page.getByText("Traduction et synthèse",{exact:true}).click();
 await page.click("#am-outline");assert.match(await page.inputValue("#am-summary"),/Bonjour au groupe/);
 await page.getByText("Traduction et synthèse",{exact:true}).click();
 assert.equal(await page.locator("#am-electors").evaluate(e=>e.closest("details").parentElement.hidden),!moderator);
 if(moderator){
   await page.getByText("Quorum et vote pondéré",{exact:true}).click();
   await page.getByText("Poids des invités",{exact:true}).click();
   await page.locator("#am-electors input").first().fill("3");
   assert.match(await page.innerText("#am-quorum"),/5 \/ 7/);
   assert.match(await page.innerText("#am-weights"),/Oui : 3/);
   await page.fill("#am-limit","80");assert.match(await page.innerText("#am-quorum"),/non atteint/);
   await page.getByText("Quorum et vote pondéré",{exact:true}).click();
 }
 await page.getByText("Questions et notes partagées",{exact:true}).click();
 await page.fill("#am-post","Ordre de passage");await page.click("#am-send");
 assert.match(await page.locator("#am-feed").innerText(),/Ordre de passage/);
 await page.evaluate(()=>window.events.DataReceived(new TextEncoder().encode(JSON.stringify({kind:"Note",body:"<b>texte</b>"})),{name:"Marie",identity:"b"},0,"af-tools-v1"));
 assert.equal(await page.locator("#am-feed b").count(),0);
 assert.match(await page.locator("#am-feed").innerText(),/Marie/);
 await page.click("#am-feed button");assert.match(await page.locator("#am-feed button").innerText(),/Retirer mon vote · 1/);
 await page.click("#am-feed button");assert.match(await page.locator("#am-feed button").innerText(),/Soutenir · 0/);
 await page.click("#am-direct summary");await page.selectOption("#am-to","b");
 await page.evaluate(()=>window.events.DataReceived(new TextEncoder().encode(JSON.stringify({to:"c",body:"Exclu"})),{identity:"b"},0,"af-direct-v1"));
 assert.equal(await page.locator("#am-thread").innerText(),"");
 await page.fill("#am-draft","Message direct");await page.click("#am-deliver");
 assert.match(await page.locator("#am-thread").innerText(),/Message direct/);
 await page.selectOption("#am-to","c");assert.equal(await page.locator("#am-thread").innerText(),"");
 assert.ok(await page.locator("#am-desk").evaluate(el=>el.scrollWidth<=el.clientWidth+1));
 await page.keyboard.press("Escape");assert.equal(await page.locator("#am-desk").isVisible(),false);
 const overflow=await page.locator("main,header,footer,section").evaluateAll(els=>els.filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.tagName));
 console.log(width,overflow,errors);
 await page.screenshot({path:"screen"+width+".png"});
 await page.click("#leave");assert.equal(await page.locator("dialog").count(),0);
 assert.deepEqual(errors,[]);assert.deepEqual(overflow,[]);
 await page.close();
 }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});