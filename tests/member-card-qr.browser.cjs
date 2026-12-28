/* Browser regression: synthetic owner/other cases; no production requests. */
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const { chromium }=require('playwright');
const root=path.resolve(__dirname,'..'),origin='https://afriflow.pages.dev';
const token='a'.repeat(48),svg='<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120"><rect width="120" height="120" fill="white"/><path d="M10 10h30v30H10zM80 10h30v30H80zM10 80h30v30H10zM50 50h20v20H50z"/></svg>';
const fixture=`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{font-family:system-ui;margin:16px;background:#f1f5f2}body[data-theme=dark]{background:#26362d;color:#eef8ec}</style><section id="profilePanel"><main id="profileMain"><div data-holder-card id="holder"></div></main></section><script>
window.calls=[];window.mode='inactive';window.activeShare=false;
window.__sb={functions:{invoke:async(name,options)=>{
 if(name!=='afriflow-member-card')return {data:null,error:true};
 const body=options.body;calls.push({...body});
 const response=()=>({url:location.origin+'/verifier-carte-membre#'+${JSON.stringify(token)},qrSvg:${JSON.stringify(svg)},expiresAt:new Date(Date.now()+30000).toISOString()});
 if(body.action==='status')return {data:activeShare?{active:true,...response()}:{active:false}};
 if(body.action==='issue'&&body.consent===true){if(mode==='denied')return {error:{context:{json:async()=>({error:'Statut approuvé requis.'})}}};
 activeShare=true;return {data:response()};}
 if(body.action==='revoke'){activeShare=false;return {data:{revoked:true}};}
 throw Error('unexpected request');
}},auth:{getUser:async()=>({data:{user:{created_at:'2025-01-01'}}})}};
</script>`;
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox']});
try{for(const [width,height] of [[1280,800],[375,812]])for(const admin of [false,true])for(const theme of ['light','dark']){
 const p=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});const errors=[],unexpected=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(origin+'/'))unexpected.push(r.url())});
 await p.route('**/*',r=>r.abort());await p.route(origin+'/**',r=>{
  const pathname=new URL(r.request().url()).pathname;
  if(pathname==='/')return r.fulfill({contentType:'text/html',body:fixture});
  if(pathname==='/logo.svg')return r.fulfill({contentType:'image/svg+xml',path:path.join(root,'logo.svg')});
  return r.abort();
 });
 await p.goto(origin+'/');await p.clock.install();await p.addStyleTag({path:path.join(root,'afriflow-member-card.css')});await p.addStyleTag({path:path.join(root,'afriflow-holder-card.css')});
 await p.addScriptTag({path:path.join(root,'afriflow-member-card.js')});await p.addScriptTag({path:path.join(root,'afriflow-holder-card.js')});
 await p.evaluate(({admin,theme})=>{document.body.dataset.theme=theme;if(admin){window.USER_ROLE='admin';document.querySelector('#profileMain').innerHTML='<div class="profile-grid"></div>';localStorage.setItem('afriflow_admin_theme_v1',theme)}else{AfriHolderCard(document.querySelector('#holder'),{name:'Titulaire de test',job:'Actionnaire',since:'2025-01-01'});}}, {admin,theme});
 if(admin){await p.addStyleTag({path:path.join(root,'afriflow-admin-profile.css')});await p.addScriptTag({path:path.join(root,'afriflow-admin-profile.js')});}
 const card=p.locator(admin?'#afvCard':'[data-holder-card-face]'),back=card.locator('.afv2-back'),prompt=back.locator('[data-qr-open]'),img=back.locator('[data-af-card-qr] img'),sharing=p.locator('[data-af-card-sharing]'),consent=sharing.locator('[data-qr-consent]'),issue=sharing.locator('[data-qr-issue]');
 await card.waitFor();await p.waitForFunction(()=>calls.length===1);assert.deepEqual(await p.evaluate(()=>calls),[{action:'status'}]);
 assert.equal(await back.getAttribute('aria-hidden'),'true');assert.equal(await back.getAttribute('inert'),'');assert.equal(await img.count(),0);
 await card.focus();await card.press('Enter');assert.equal(await back.getAttribute('aria-hidden'),'false');assert.equal(await back.getAttribute('inert'),null);
 await prompt.waitFor();assert.equal(await prompt.textContent(),'Activer mon QR code');await prompt.click();
 assert.equal(await card.getAttribute('aria-pressed'),'true');assert.equal(await sharing.locator('details').getAttribute('open'),'');assert.equal(await consent.isChecked(),false);assert.equal(await issue.isEnabled(),false);assert.deepEqual(await p.evaluate(()=>calls),[{action:'status'}]);
 assert.equal(await consent.evaluate(el=>document.activeElement===el),true);
 await consent.check();await p.evaluate(()=>window.mode='denied');await issue.click();await p.getByText('Statut approuvé requis.').waitFor();assert.equal(await img.count(),0);
 await p.evaluate(()=>window.mode='inactive');await issue.click();await img.waitFor();assert.equal(await prompt.count(),0);
 assert.equal(await sharing.locator('[data-qr-link]').getAttribute('href'),origin+'/verifier-carte-membre#'+token);
 assert.equal(await img.getAttribute('alt'),'QR de vérification du statut AfriFlow');
 const r=await img.boundingBox(),b=await back.boundingBox();assert.ok(r.width>100&&r.height>100,JSON.stringify(r));assert.ok(r.x>=b.x-1&&r.y>=b.y-1&&r.x+r.width<=b.x+b.width+1&&r.y+r.height<=b.y+b.height+1);
 if(process.env.QR_PREVIEW){fs.mkdirSync(process.env.QR_PREVIEW,{recursive:true});await card.screenshot({path:path.join(process.env.QR_PREVIEW,`${admin?'admin':'holder'}-${width}-${theme}-active.png`)});}
 await card.press('Enter');assert.equal(await back.getAttribute('aria-hidden'),'true');await card.press('Space');assert.equal(await back.getAttribute('aria-hidden'),'false');
 await p.clock.fastForward(31000);await prompt.waitFor();assert.equal(await prompt.textContent(),'Renouveler mon QR code');assert.equal(await img.count(),0);assert.equal(await sharing.locator('[data-qr-link]').getAttribute('href'),null);
 // The browser knows this lease expired; a fresh call reports inactive only.
 await p.evaluate(()=>window.activeShare=false);await prompt.click();assert.equal(await issue.isEnabled(),false);await consent.check();await issue.click();await img.waitFor();
 await sharing.locator('[data-qr-revoke]').click();await prompt.waitFor();assert.equal(await prompt.textContent(),'Activer mon QR code');assert.equal(await img.count(),0);assert.equal(await consent.isChecked(),false);
 if(process.env.QR_PREVIEW){await card.screenshot({path:path.join(process.env.QR_PREVIEW,`${admin?'admin':'holder'}-${width}-${theme}-inactive.png`)});}
 // Other-person previews and compact menu are deliberately non-interactive.
 if(!admin){const count=await p.evaluate(()=>calls.length);await p.evaluate(()=>{AfriHolderCard(document.querySelector('#holder'),{name:'Autre membre fictif',preview:true});});await p.locator('[data-holder-card-face]').press('Enter');assert.equal(await p.locator('[data-af-card-qr-label]').textContent(),'QR privé · aperçu');assert.equal(await p.locator('[data-qr-open],[data-af-card-qr] img,[data-af-card-sharing]').count(),0);await p.evaluate(()=>{AfriHolderCard(document.querySelector('#holder'),{name:'Aperçu compact fictif',compact:true});});assert.equal(await p.locator('[data-af-card-qr],[data-af-card-sharing]').count(),0);assert.equal(await p.evaluate(()=>calls.length),count);}
 assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);console.log(`OK ${admin?'admin':'holder'} ${width}x${height} ${theme} : flip, consent, denial, active QR, expiry, revoke, private preview`);await p.close();
}}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
