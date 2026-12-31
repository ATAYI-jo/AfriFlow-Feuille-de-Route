const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(root,'modules/auth/account-management.js'),'utf8');
const gate=source.slice(source.indexOf('// Mandatory reservation only;'));
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox']});
try {
 for(const [w,h,mode] of [[320,568,'light'],[375,812,'light'],[375,812,'dark'],[1280,800,'light']]){
  const page=await browser.newPage({viewport:{width:w,height:h},colorScheme:mode,reducedMotion:'reduce'});
  await page.route('http*/**',r=>r.abort());
  await page.setContent('<!doctype html><html class="af-startup-pending af-role-checking" data-theme="'+mode+'"><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="background:#17744d"><main style="position:fixed;inset:30px;background:#fff;color:#000;font-size:26px">Conditions essentielles d’utilisation<br>Texte à ne pas traverser</main></body></html>');
  for(const file of ['style.css','afriflow-core.css','modules/ui/startup.css','modules/messaging/afrimail.css'])await page.addStyleTag({path:path.join(root,file)});
  await page.evaluate(()=>{window.loggedUserEmail='demo@invalid.example';window.USER_ROLE='reader';window.afriMarketSession={access_mode:'shareholder_approved'};window.calls=[];window.__sb={rpc:async(name,args)=>{calls.push(name);if(name==='af_professional_onboarding_status'){await new Promise(resolve=>window.releaseStatus=resolve);return {data:{eligible:true,required:true,first:'Ayikoé',last:'Exemple'}};}return {data:{prefix:args.p_prefix,status:'pending',memberConfirmed:true}}}};});
  await page.addScriptTag({content:gate});
  await page.evaluate(()=>{window.entryOpened=false;window.AfriProfessionalIdentity.requireBeforeEntry().then(ok=>{window.entryOpened=ok;if(ok)document.documentElement.classList.remove('af-startup-pending','af-role-checking');});});
  const modal=page.locator('#afProfessionalSetup');await modal.waitFor({state:'visible'});assert.match(await modal.textContent(),/Vérification de votre adresse professionnelle/);assert.equal(await page.evaluate(()=>window.entryOpened),false);await page.evaluate(()=>window.releaseStatus());await page.locator('[name=prefix]').waitFor();assert.equal(await page.evaluate(()=>window.entryOpened),false);assert.equal(await page.locator('main').evaluate(e=>getComputedStyle(e).visibility),'hidden');
  const box=await modal.boundingBox(); assert(box.x>=0&&box.y>=0&&box.x+box.width<=w+1&&box.y+box.height<=h+1,'modal fits viewport');
  const metrics=await modal.evaluate(e=>({scroll:e.scrollWidth,client:e.clientWidth,background:getComputedStyle(e).backgroundColor,opacity:getComputedStyle(e).opacity}));
  assert(metrics.scroll<=metrics.client+1,'no horizontal scroll'); assert.equal(metrics.opacity,'1');assert(!/rgba\(/.test(metrics.background),'opaque background');
  const checkbox=await page.locator('[name=consent]').boundingBox();assert(checkbox.width<=23&&checkbox.height<=23,'checkbox must remain compact');
  assert.equal(await page.locator('[name=prefix]').inputValue(),'');await page.locator('[name=prefix]').fill('ayikoe.exemple');assert.equal(await page.locator('[data-preview]').textContent(),'ayikoe.exemple@afriflow.cc.cd');
  await page.locator('[name=job]').fill('Direction commerciale');await page.locator('[name=phoneSearch]').fill('+228');await page.locator('[name=phoneCountry]').selectOption('TG');assert.equal(await page.locator('[data-phone-dial]').textContent(),'+228');await page.locator('[name=phone]').fill('90123456');assert.equal(await page.locator('[name=personal]').inputValue(),'demo@invalid.example');
  if(process.env.AFRI_PRO_UI_SCREENSHOTS){const dir=process.env.AFRI_PRO_UI_SCREENSHOTS;fs.mkdirSync(dir,{recursive:true});await page.screenshot({path:path.join(dir,`adresse-${w}-${mode}.png`)});}
  await page.locator('[name=consent]').check();await page.getByRole('button',{name:'Confirmer mon adresse'}).click();await page.getByRole('button',{name:'Accéder à AfriFlow'}).waitFor();
  assert.match(await page.locator('[data-status]').textContent(),/attente/);
  await page.getByRole('button',{name:'Accéder à AfriFlow'}).click();assert.equal(await page.locator('#afProfessionalSetup').count(),0);assert.equal(await page.evaluate(()=>window.entryOpened),true);await page.waitForFunction(()=>getComputedStyle(document.querySelector('main')).visibility==='visible',{},{timeout:5000});assert.equal(await page.locator('main').evaluate(e=>getComputedStyle(e).visibility),'visible');
  await page.close();
 }
 console.log('Professional onboarding: mobile 320/375px, dark mode and desktop reservation passed.');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
