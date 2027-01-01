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
  const page=await browser.newPage({viewport:{width:w,height:h},reducedMotion:'reduce'});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('http*/**',r=>{const url=r.request().url();if(url==='https://afriflow.pages.dev/')return r.fulfill({body:html,contentType:'text/html'});if(url.endsWith('/'+asset))return r.fulfill({path:path.join(root,'assets/afrimail',asset),contentType:'video/mp4'});return r.abort()});
  await page.goto('https://afriflow.pages.dev/');await page.evaluate(t=>{document.documentElement.dataset.theme=t},theme);
  await page.addStyleTag({path:path.join(root,'modules/messaging/afrimail.css')});await page.addScriptTag({path:path.join(root,'modules/messaging/afrimail.js')});
  await page.evaluate(()=>AfriMail.open(document.querySelector('#viewHost')));
  const opener=page.locator('[data-mail-connect]'),guide=page.locator('.af-mail-link-guide'),link=page.locator('[data-mail-auth-link]'),verify=page.locator('[data-mail-check]');
  await opener.click();await guide.waitFor();await link.waitFor();assert.deepEqual(await page.evaluate(()=>calls),['status','connect']);
  assert.ok(await guide.locator('video').isVisible());assert.equal(await guide.locator('video').evaluate(v=>v.paused),true);
  assert.equal(await guide.locator('input').count(),0);assert.equal(await page.locator('dialog[open]').count(),0);
  assert.equal(await guide.getAttribute('data-guide-phase'),'link');assert.ok(await link.evaluate(e=>e.classList.contains('af-link-guide-highlight')));
  const rect=await guide.boundingBox();assert.ok(rect.x>=0&&rect.y>=0&&rect.x+rect.width<=w+1&&rect.y+rect.height<=h+1);assert.ok(rect.width<=216);
  await guide.locator('[data-guide-next]').click();assert.match(await guide.locator('[data-guide-title]').textContent(),/connexion par compte/);
  await guide.locator('[data-guide-prev]').click();assert.match(await guide.locator('[data-guide-title]').textContent(),/Activer/);
  // Prevent external navigation in synthetic tests, but exercise the true link action.
  await link.evaluate(e=>e.addEventListener('click',ev=>ev.preventDefault()));
  await link.click();assert.equal(await guide.getAttribute('data-guide-phase'),'external');
  assert.match(await link.getAttribute('href'),/^https:\/\/accounts\.larksuite\.com\/open-apis\/authen\/v1\/authorize/);
  await page.evaluate(()=>{window.dispatchEvent(new Event('blur'));window.dispatchEvent(new Event('focus'))});
  await page.waitForFunction(()=>document.querySelector('.af-mail-link-guide')?.dataset.guidePhase==='returned');
  assert.ok(await verify.evaluate(e=>e.classList.contains('af-link-guide-highlight')));
  await guide.locator('[data-guide-min]').click();assert.equal(await guide.locator('video').isVisible(),false);await guide.locator('[data-guide-min]').click();
  await guide.locator('[data-guide-close]').click();assert.equal(await guide.count(),0);assert.equal(await page.locator('.af-link-guide-highlight').count(),0);
  await opener.click();await page.evaluate(()=>AfriMail.close());assert.equal(await guide.count(),0);assert.deepEqual(errors,[]);
  await page.close();console.log('OK guide '+w+'x'+h+' '+theme+': opt-in OAuth, chapters, close, reduced motion');
 }}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
