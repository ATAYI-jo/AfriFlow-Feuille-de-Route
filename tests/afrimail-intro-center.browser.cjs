/* Local synthetic mail geometry only; no real user, messages, credentials or provider requests. */
const assert=require("node:assert/strict"),path=require("node:path"),{chromium}=require("playwright");
const root=path.resolve(__dirname,"..");
const html='<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:0}.wrap{position:relative}</style><main id="viewHost" class="wrap"><section class="af-native-mail intro-playing"><div class="af-mail-work" style="height:1500px!important">Long inbox</div><div class="af-mail-intro"><div class="af-mail-intro-mark"><img class="af-mail-intro-fallback" alt=""><img class="af-mail-intro-media" alt=""><span class="af-mail-intro-title">AfriMail</span></div></div></section></main>';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:["--no-sandbox"]});
 try {
  for(const [w,h] of [[1440,900],[1280,720],[375,812],[360,780],[844,390],[667,320],[320,280]]){
   const page=await browser.newPage({viewport:{width:w,height:h}});
   await page.setContent(html);
   await page.evaluate(()=>document.body.classList.add("af-afrimail-open"));
   await page.addStyleTag({path:path.join(root,"modules/messaging/afrimail.css")});
   const measure=()=>page.evaluate(()=>{
     const r=document.querySelector(".af-mail-intro").getBoundingClientRect(),m=document.querySelector(".af-mail-intro-mark").getBoundingClientRect();
     return {r:{x:r.x,y:r.y,w:r.width,h:r.height},m:{x:m.x,y:m.y,w:m.width,h:m.height},w:innerWidth,h:innerHeight,height:document.documentElement.scrollHeight};
   });
   for(const scroll of [0,450]){
    await page.evaluate(y=>scrollTo(0,y),scroll);const g=await measure();
    assert(g.height>h,"fixture must scroll");
    assert(Math.abs(g.r.x)<1&&Math.abs(g.r.y)<1&&Math.abs(g.r.w-w)<1&&Math.abs(g.r.h-h)<1,JSON.stringify(g));
    assert(Math.abs(g.m.x+g.m.w/2-w/2)<1.1&&Math.abs(g.m.y+g.m.h/2-h/2)<1.1,JSON.stringify(g));
    assert(g.m.x>=0&&g.m.y>=0&&g.m.x+g.m.w<=w&&g.m.y+g.m.h<=h,JSON.stringify(g));
   }
   await page.emulateMedia({reducedMotion:"reduce"});assert.equal(await page.locator(".af-mail-intro").isVisible(),false);
   await page.evaluate(()=>document.querySelector(".af-native-mail").classList.add("intro-motion-optin"));assert.equal(await page.locator(".af-mail-intro").isVisible(),true);
   await page.close();console.log("OK centered "+w+"x"+h+" with scroll and reduced motion");
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
