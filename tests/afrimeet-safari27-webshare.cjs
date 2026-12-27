// Regression test: simulated getDisplayMedia capability with mobile Safari user agent.
// This uses fake media and a stub LiveKit room; NOT a real iPhone capture test.
const {webkit}=require("playwright");
const assert=require("node:assert/strict");
(async()=>{
 const browser=await webkit.launch({headless:true});
 try {
  for(const supported of [true,false]){
   const page=await browser.newPage({viewport:{width:375,height:812},isMobile:true,hasTouch:true,userAgent:"Mozilla/5.0 (iPhone; CPU iPhone OS "+(supported?"27_0":"26_4")+" like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/"+(supported?"27.0":"26.4")+" Mobile/15E148 Safari/604.1"});
   const errors=[];page.on("pageerror",e=>errors.push(e.message));
   await page.route("https://test.invalid/**",route=>route.fulfill({contentType:"text/html",body:"<!doctype html><body></body>"}));
   await page.goto("https://test.invalid/");
   await page.evaluate(supported=>{
    window.loggedUserEmail="test";
    window.__sb={rpc:async()=>({data:[]})};
    window.captureCalls=0;window.stopCalls=0;window.captureDenied=false;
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
   },supported);
   await page.addScriptTag({path:"modules/collaboration/visio.js"});
   await page.evaluate(()=>window.AfriVisio.open({meeting:{id:"mobile-test",mode:"visio",start:Date.now(),dur:60,title:"Test Safari"},serverNow:Date.now(),visio:{token:"dummy",moderator:false,roster:[{identity:"a",name:"Test"}]}},"test"));
   const share=page.locator("#share");
   assert.equal(await share.getAttribute("aria-disabled"),String(!supported));
   await share.click({force:true});
   await page.waitForFunction(()=>!document.querySelector("#afVisio")?.shadowRoot?.querySelector("#share")?.disabled);
   if(supported){
     await page.locator("#am-share-live").waitFor({state:"visible"});
     assert.equal(await share.getAttribute("aria-pressed"),"true");
     assert.equal(await page.evaluate(()=>window.captureCalls),1);
     await share.click();
     await page.locator("#am-share-live").waitFor({state:"hidden"});
     assert.equal(await page.evaluate(()=>window.stopCalls),1);
     await page.evaluate(()=>window.captureDenied=true);
     await share.click();
     await page.waitForFunction(()=>window.captureCalls===2);
     await page.waitForFunction(()=>[...document.querySelectorAll("dialog")].every(d=>!d.shadowRoot?.querySelector("#share")?.disabled));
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
   await page.click("#leave");
   assert.deepEqual(errors,[]);
   console.log(supported?"Safari 27 simulated: start, stop, refusal PASS":"Older Safari simulated: unavailable, no capture PASS");
   await page.close();
  }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
