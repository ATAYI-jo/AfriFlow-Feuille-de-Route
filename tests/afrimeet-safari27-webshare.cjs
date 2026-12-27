// Regression test: simulated getDisplayMedia capability with mobile Safari user agent.
// This uses fake media and a stub LiveKit room; NOT a real iPhone capture test.
const {webkit}=require("playwright");
const assert=require("node:assert/strict");
(async()=>{
 const browser=await webkit.launch({headless:true});
 try {
  for(const scenario of ['accept','deny','unsupported']){
   const supported=scenario!=='unsupported';
   const page=await browser.newPage({viewport:{width:375,height:812},isMobile:true,hasTouch:true,userAgent:"Mozilla/5.0 (iPhone; CPU iPhone OS "+(supported?"27_0":"26_4")+" like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/"+(supported?"27.0":"26.4")+" Mobile/15E148 Safari/604.1"});
   const errors=[];page.on("pageerror",e=>errors.push(e.message));
   await page.route("https://test.invalid/**",route=>route.fulfill({contentType:"text/html",body:'<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"></head><body></body></html>'}));
   await page.goto("https://test.invalid/");
   await page.evaluate(({supported,scenario})=>{
    window.loggedUserEmail="test";
    window.__sb={rpc:async()=>({data:[]})};
    window.captureCalls=0;window.stopCalls=0;window.captureDenied=scenario==='deny';
    const dummyTrack=new EventTarget();dummyTrack.readyState="live";
    Object.defineProperty(navigator.mediaDevices,"getDisplayMedia",{configurable:true,value:supported?async()=>{
      window.captureCalls++;
      if(window.captureDenied)throw new DOMException("Permission denied","NotAllowedError");
      return {getVideoTracks:()=>[dummyTrack]};
    }:undefined});
    const p={name:"Test",sid:"a",identity:"a",trackPublications:new Map(),isMicrophoneEnabled:false,isCameraEnabled:false,isScreenShareEnabled:false,publishData:async()=>{},getTrackPublication:()=>p.publication};
    p.setScreenShareEnabled=async(enabled,opts)=>{
      if(enabled){const stream=await navigator.mediaDevices.getDisplayMedia({video:true,audio:opts.audio});p.publication={track:{mediaStreamTrack:stream.getVideoTracks()[0]},isMuted:false};}
      else{window.stopCalls++;p.publication=null;}
      p.isScreenShareEnabled=enabled;
    };
    class Room{
     localParticipant=p;remoteParticipants=new Map();canPlaybackAudio=true;state="connected";
     on(){}connect(){}disconnect(){}
    }
    window.LivekitClient={Room,RoomEvent:new Proxy({},{get:(t,k)=>k}),Track:{Source:{ScreenShare:"screen_share",Camera:"camera"},Kind:{Video:"video",Audio:"audio"}}};
   },{supported,scenario});
   await page.addScriptTag({path:"modules/collaboration/visio.js"});
   await page.evaluate(()=>window.AfriVisio.open({meeting:{id:"mobile-test",mode:"visio",start:Date.now(),dur:60,title:"Test Safari"},serverNow:Date.now(),visio:{token:"dummy",moderator:false,roster:[{identity:"a",name:"Test"}]}},"test"));
   const share=page.locator("#share");
   assert.equal(await share.getAttribute("aria-disabled"),String(!supported));
   // Match AfriFlow's mobile viewport (missing meta tag caused a 980px layout).
   // This is a simulated WebKit test, not capture on an actual iPhone.
   assert.equal(await page.evaluate(()=>innerWidth),375);
   console.log(scenario,"button",await share.evaluate(el=>{const r=el.getBoundingClientRect();const hit=el.getRootNode().elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {x:r.x,y:r.y,w:r.width,h:r.height,hit:hit?.id||hit?.tagName};}));
   // Call the DOM click handler explicitly: the Linux WebKit synthetic touch
   // did not dispatch a click. This checks only JS logic with fake capture.
   await share.evaluate(el=>el.click());
   console.log(scenario,"calls after click",await page.evaluate(()=>window.captureCalls));
   await page.waitForFunction(()=>document.querySelector("#afVisio > div")?.shadowRoot?.querySelector("#share")?.disabled===false);
   if(scenario==='accept'){
     await page.locator("#am-share-live").waitFor({state:"visible"});
     assert.equal(await share.getAttribute("aria-pressed"),"true");
     assert.equal(await page.evaluate(()=>window.captureCalls),1);
     await page.waitForTimeout(450);
     await share.evaluate(el=>el.click());
     await page.locator("#am-share-live").waitFor({state:"hidden"});
     assert.equal(await page.evaluate(()=>window.stopCalls),1);
     assert.equal(await share.getAttribute("aria-pressed"),"false");
   }else if(scenario==='deny'){
     await page.waitForFunction(()=>window.captureCalls===1,{},{timeout:5000});
     const status=await page.locator("main > output").textContent();
     console.log("Refusal status:",status,"calls:",await page.evaluate(()=>window.captureCalls),"pressed:",await share.getAttribute("aria-pressed"));
     assert.match(status,/Partage annulé ou non autorisé/);
     assert.equal(await share.getAttribute("aria-pressed"),"false");
   }else{
     const status=await page.locator("main > output").textContent();
     console.log("Unsupported status:",status);
     assert.match(status,/Le partage d’écran n’est pas disponible/);
     assert.match(status,/Safari sur iOS ou iPadOS 27/);
     assert.equal(await page.evaluate(()=>window.captureCalls),0);
   }
   await page.waitForTimeout(400);
   await page.locator("#leave").evaluate(el=>el.click());
   assert.deepEqual(errors,[]);
   console.log(scenario,"PASS");
   await page.close();
  }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
