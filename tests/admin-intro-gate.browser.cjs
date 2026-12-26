const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const test = require('node:test');
const root = path.resolve(__dirname, '..');
const html = '<!doctype html><html><head><meta charset="utf-8"><script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.164.1/build/three.module.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.164.1/examples/jsm/"}}</script></head><body><div id="customizer-modal"><div class="customizer-box"><div><button id="closeCustomBtn">Fermer</button></div></div></div><script>var USER_ROLE="reader",loggedUserEmail="";</script><script defer src="/avatar-3d/admin-intro-preview.js"></script></body></html>';
const server = http.createServer((req,res)=>{
  if(req.url === '/'){res.setHeader('Content-Type','text/html');res.end(html);return;}
  const file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
  if(!file.startsWith(root+path.sep)){res.writeHead(403);res.end();return;}
  fs.readFile(file,(err,data)=>{if(err){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':'application/octet-stream');res.end(data);});
});
test('3D preview is available only to a signed-in administrator',async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  try{
    const page=await browser.newPage();
    await page.goto('http://127.0.0.1:'+server.address().port+'/');
    await page.evaluate(()=>window.dispatchEvent(new CustomEvent('afriflow:verified-role',{detail:{role:'reader'}})));
    assert.equal(await page.$('#afSettingsPreview3D'),null,'ordinary reader must not see preview');
    await page.evaluate(()=>window.dispatchEvent(new CustomEvent('afriflow:verified-role',{detail:{role:'admin'}})));
    assert.equal(await page.$('#afSettingsPreview3D'),null,'forged role event without authenticated admin must not show preview');
    await page.evaluate(()=>{window.USER_ROLE='admin';window.loggedUserEmail='admin@example.invalid';window.dispatchEvent(new CustomEvent('afriflow:verified-role',{detail:{role:'admin'}}));});
    assert.ok(await page.$('#afSettingsPreview3D'),'authenticated admin should see preview button');
    await page.click('#afSettingsPreview3D');
    await page.waitForSelector('#afAdminIntroPreview video', {timeout:10000});
    await page.waitForSelector('#afAdminIntroPreview canvas', {timeout:30000});
    console.log('PASS: admin-only preview creates a Three.js canvas');
    await page.evaluate(()=>{window.USER_ROLE='reader';window.loggedUserEmail='';window.dispatchEvent(new CustomEvent('afriflow:verified-role',{detail:{role:'reader'}}));});
    assert.equal(await page.$('#afSettingsPreview3D'),null,'logout must remove admin button');
    console.log('PASS: reader denied, unverified event denied, admin shown, logout hidden.');
    await page.close();
  }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
});
