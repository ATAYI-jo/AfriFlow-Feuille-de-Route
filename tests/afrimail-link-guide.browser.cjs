/* Guide fixture: never contacts Lark or uses real identity/credentials. */
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),asset=fs.readdirSync(path.join(root,'assets/afrimail')).find(n=>/^guide-liaison-.*\.mp4$/.test(n));
const html=`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>:root{--ink:#172e24;--card:#fff;--line:#c8d8cf;--green:#21593b;--muted:#4a665a}body{margin:0}[hidden]{display:none!important}</style><main id="viewHost"></main><script>
window.loggedUserEmail='member@example.test';window.USER_ROLE='reader';window.afriMarketSession={access_mode:'shareholder_approved'};window.calls=[];window.mode="needs_connection";
window.AfriInternalHistory={list:async()=>({items:[]})};
window.AfriAppearance={get:()=>document.documentElement.dataset.theme||'light'};
window.__sb={functions:{invoke:async(n,r)=>{calls.push(r.body.action);if(r.body.action==='status')return {data:{status:mode}};if(r.body.action==='connect')return {data:{authorization_url:'https://accounts.larksuite.com/open-apis/authen/v1/authorize?state=synthetic'}};throw new Error('unexpected');}}}
</script>`;
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox']});
 try{for(const [w,h,theme] of [[1280,800,'light'],[375,812,'dark'],[320,568,'light']]){
  const page=await browser.newPage({viewport:{width:w,height:h},reducedMotion:'no-preference'});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('http*/**',r=>{const url=r.request().url();if(url==='https://afriflow.pages.dev/')return r.fulfill({body:html,contentType:'text/html'});if(url.endsWith('/'+asset))return r.fulfill({path:path.join(root,'assets/afrimail',asset),contentType:'video/mp4'});return r.abort()});
  await page.goto('https://afriflow.pages.dev/');await page.evaluate(t=>{document.documentElement.dataset.theme=t},theme);
  await page.addStyleTag({path:path.join(root,'modules/messaging/afrimail.css')});await page.addScriptTag({path:path.join(root,'modules/messaging/afrimail.js')});
  await page.evaluate(()=>AfriMail.open(document.querySelector('#viewHost')));
  const opener=page.locator('[data-mail-connect]'),video=page.locator('.af-mail-pip-preload'),link=page.locator('[data-mail-auth-link]');
  await page.evaluate(()=>{
    window.pipInvocations=0;
    // Controlled WebKit stand-in: verifies the explicit gesture invokes native
    // PiP, without asserting an OS-level PiP window on synthetic Chromium.
    if(innerWidth>=375){
      HTMLVideoElement.prototype.webkitSupportsPresentationMode=function(){return true};
      HTMLVideoElement.prototype.webkitSetPresentationMode=function(mode){if(mode==="picture-in-picture")pipInvocations++};
    }else{
      HTMLVideoElement.prototype.webkitSupportsPresentationMode=function(){return false};
      Object.defineProperty(document,"pictureInPictureEnabled",{value:false,configurable:true});
    }
  });
  await opener.click();await link.waitFor();assert.deepEqual(await page.evaluate(()=>calls),['status','connect']);
  assert.equal(await page.locator('.af-mail-link-guide,dialog[open]').count(),0);
  assert.equal(await page.evaluate(()=>pipInvocations),0);
  assert.equal(await video.evaluate(v=>v.paused),true);
  assert.equal(await video.evaluate(v=>Number(getComputedStyle(v).opacity)<.01&&getComputedStyle(v).pointerEvents==='none'),true);
  assert.ok(await page.locator('[data-mail-guide-fallback]').isVisible());
  await link.evaluate(e=>e.addEventListener('click',ev=>ev.preventDefault()));
  await link.click();
  assert.equal(await page.evaluate(()=>pipInvocations),w>=375?1:0);
  await page.evaluate(()=>{window.dispatchEvent(new Event('blur'));window.dispatchEvent(new Event('focus'))});
  await page.waitForFunction(()=>!document.querySelector('.af-mail-pip-preload'));
  assert.ok(await page.locator('[data-mail-check]').isVisible());
  await opener.click();await page.evaluate(()=>AfriMail.close());assert.equal(await video.count(),0);assert.deepEqual(errors,[]);
  await page.close();console.log('OK guide '+w+'x'+h+' '+theme+': opt-in OAuth, chapters, close, reduced motion');
 }}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
