/* Browser smoke tests against a static local server, without credentials. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const types = { '.html':'text/html; charset=utf-8', '.js':'text/javascript', '.css':'text/css',
  '.json':'application/json', '.webmanifest':'application/manifest+json',
  '.svg':'image/svg+xml', '.png':'image/png', '.jpg':'image/jpeg',
  '.webp':'image/webp', '.mp4':'video/mp4', '.webm':'video/webm' };
function serve(req, res) {
  const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  const safe = path.resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
  if (!safe.startsWith(root + path.sep)) { res.writeHead(403); res.end(); return; }
  fs.stat(safe, (err, stat) => {
    if (err || !stat.isFile()) { res.writeHead(404); res.end(); return; }
    if (safe.endsWith('.html')) {
      const headers = fs.readFileSync(path.join(root, '_headers'), 'utf8').split('\n\n')[0];
      for (const line of headers.split('\n').slice(1)) {
        const colon = line.indexOf(':');
        if (colon > 0) res.setHeader(line.slice(0,colon).trim(),line.slice(colon+1).trim());
      }
    }
    res.setHeader('Content-Type', types[path.extname(safe)] || 'application/octet-stream');
    fs.createReadStream(safe).pipe(res);
  });
}
async function declineOptionalStorage(page) {
  await page.evaluate(() => document.getElementById('introSkip')?.click());
  await page.locator('#afCookieSettings #deny').click();
  const choice=await page.evaluate(()=>JSON.parse(localStorage.getItem('af_cookie_choices_v1')));
  assert.deepEqual([choice.preferences,choice.statistics,choice.recommendations],[false,false,false]);
}
test('Anonymous page boots and locally hosted JavaScript loads', { timeout: 90000 }, async () => {
  const server = http.createServer(serve);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  let browser;
  try {
    const port = server.address().port;
    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const failedScripts = [];
    page.on('response', response => {
      const url = new URL(response.url());
      if (url.hostname === '127.0.0.1' && /\.js$/.test(url.pathname) && response.status() >= 400) {
        failedScripts.push(url.pathname + ': ' + response.status());
      }
    });
    await page.goto('http://127.0.0.1:' + port + '/', { waitUntil: 'domcontentloaded', timeout: 45000 });
    await declineOptionalStorage(page);
    await page.waitForTimeout(2000);
    assert.equal(await page.title(), 'AfriFlow – Produits africains et demandes de devis');
    assert.equal(await page.locator('#introVideo').count(), 1);
    assert.equal(await page.locator('#auth-screen').count(), 1);
    assert.equal(await page.locator('#market-view').count(), 1);
    assert.equal(await page.locator('#afPwaInstallBtn').getAttribute('aria-label'),
      'Installer ou télécharger AfriFlow');
    assert.equal(await page.locator('#afPwaInstallBtn svg').count(), 1);
    assert.equal((await page.locator('#afPwaInstallBtn').textContent()).trim(), '');
    // A legacy install flag must never hide the invitation in a normal browser.
    await page.evaluate(() => { localStorage.setItem('afriflow_pwa_installed_v1','yes'); });
    await page.reload({ waitUntil: 'domcontentloaded' });
    assert.equal(await page.locator('#afPwaInstallArea').evaluate(el => el.hidden), false);
    await page.evaluate(() => { localStorage.removeItem('afriflow_pwa_installed_v1'); });
    await page.reload({ waitUntil: 'domcontentloaded' });
    assert.equal(await page.locator('#afPwaInstallArea').evaluate(el => el.hidden), false);
    const installedPage = await browser.newPage({ viewport: { width: 390, height: 844 } });
    try {
      await installedPage.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true, configurable: true }));
      await installedPage.goto('http://127.0.0.1:' + port + '/', { waitUntil: 'domcontentloaded' });
      assert.equal(await installedPage.locator('#afPwaInstallArea').evaluate(el => el.hidden), true);
    } finally { await installedPage.close(); }

    assert.equal(await page.locator('#navList').count(), 1);
    assert.deepEqual(failedScripts, [], 'Local JavaScript returned HTTP errors');
    assert.equal(await page.locator('script[src*="/modules/documents/word-editor.js"]').count(), 0,
      'Word editor should not load before it is requested');
    const loaderReady = await page.evaluate(() => typeof window.dvWordEdit === 'function' &&
      typeof window.dvPerm === 'function' && typeof window.dvTogglePerm === 'function');
    assert.ok(loaderReady, 'Word editor compatibility API should be available');
    await page.evaluate(() => { window.dvPerm('__smoke_no_access__'); });
    await page.waitForFunction(() =>
      document.querySelector('script[src*="/modules/documents/word-editor.js"]') !== null,
      { timeout: 10000 });

    const modules = await page.evaluate(() => ({
      supabase: typeof window.__sb !== 'undefined',
      messaging: typeof window.AFRI !== 'undefined',
      market: typeof window.AfriMarket !== 'undefined'
    }));
    assert.ok(modules.supabase && modules.messaging && modules.market,
      'Startup APIs missing: ' + JSON.stringify(modules));
    // Public Market and authentication dialog must coexist without a real user session.
    await page.evaluate(() => window.AfriMarket.openPublic());
    assert.equal(await page.locator('body.af-market-mode').count(), 1,
      'Public Market should show the market mode');
    assert.equal(await page.locator('#afMarketBack').count(), 0,
      'A visitor must never see Retour à l’accueil or Retour à mon espace');
    await page.evaluate(() => {
      // Model the verified client session, not merely an untrusted view label.
      window.loggedUserEmail='fixture@example.invalid';
      window.afriMarketSession={access_mode:'client'};
      window.AfriMarket.open({kind:'authenticated',market:window.afriMarketSession});
    });
    assert.equal(await page.locator('#afMarketBack').count(), 0,
      'A customer must not see the shareholder workspace navigation');
    assert.equal(await page.locator('#afMarketSignOut').count(), 1,
      'Authenticated customers need a logout button');
    // The compact mobile storefront places account actions in the Compte tab.
    if (!await page.locator('#afMarketSignOut').isVisible()) {
      const accountDock = page.locator('.afm-customer-dock [data-mobile-store="account"]');
      assert.equal(await accountDock.isVisible(), true, 'Mobile account tab must remain accessible');
      await accountDock.click();
      assert.equal(await page.locator('#afMarketSignOut').isVisible(), true,
        'Logout must be visible from the mobile account tab');
      await page.locator('.afm-customer-dock [data-mobile-store="home"]').click();
    } else {
      assert.equal(await page.locator('#afMarketSignOut').isVisible(), true);
    }
    await page.evaluate(() => window.AfriMarket.open({
      kind: 'authenticated', market: { access_mode: 'shareholder_pending' }
    }));
    assert.equal(await page.locator('#afMarketBack').count(), 0,
      'A pending shareholder must not see the workspace navigation');
    await page.evaluate(() => window.AfriMarket.openPublic());
    await page.evaluate(() => window.AfriMarket.openAuth('login'));
    assert.equal(await page.locator('#auth-screen:not(.off)').count(), 1,
      'Login dialog should open from public Market');
    await page.evaluate(() => window.AfriMarket.closeAuth());
    assert.equal(await page.locator('#auth-screen.off').count(), 1,
      'Login dialog should close and return to Market');
    // Once loaded on first use, the Word module must remain a singleton.
    const wordSources = await page.evaluate(() =>
      [...document.querySelectorAll('script[src*="/modules/documents/word-editor.js"]')].length);
    assert.equal(wordSources, 1, 'Word editor script should load only once');
    // Simulate workspace roles after the public-market checks.
    await page.evaluate(() => {
      window.USER_ROLE = 'reader';
      window.loggedUserEmail = 'member@example.test';
      window.onPending(0);
    });
    const footer = page.locator('#admBox #fdrFooter');
    assert.equal(await footer.textContent(), 'Échéances et alertes');
    assert.equal(await page.locator('#addNav').count(), 0);
    await footer.dispatchEvent('click');
    assert.equal(await page.locator('[data-fdr-view="deadlines"] h2').textContent(), 'Échéances et alertes');
    assert.equal(await page.locator('#b-dl > button').getAttribute('aria-expanded'), 'true');
    assert.equal(await page.locator('#mkDoc, #fdrGo').count(), 0);
    assert.equal(await footer.getAttribute('aria-current'), 'page');
    await page.locator('#navList [data-fdr-nav]').dispatchEvent('click');
    await page.locator('[data-fdr-view="marketing"] #mkDoc').waitFor({state:'attached'});
    assert.equal(await footer.getAttribute('aria-current'), null);
    await page.evaluate(() => { window.USER_ROLE = 'admin'; window.onPending(0); });
    assert.equal(await page.locator('#admBox #addNav').count(), 1);
    assert.equal(await footer.count(), 0);
    await page.close();
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
});

test('Inbox cards contain their subject, sender and preview while scrolling', async () => {
  const browser = await chromium.launch({headless:true});
  try {
    const page = await browser.newPage();
    const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    // Keep the production stylesheet cascade and test with synthetic messages offline.
    const styles = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>|<link\b[^>]*rel="stylesheet"[^>]*href="\.\/([^"?]+)[^"]*"[^>]*>/gi)]
      .map(match => match[1] ?? fs.readFileSync(path.join(root, match[2]), 'utf8')).join('\n');
    const card = '<button class="dcard"><b>Non lu · Urgent · nouveau devis pour Mangue Séchée – Sachet 50 g</b><small>De : Portail partenaire · 24/11/2026 11:45</small><small>Le vendeur a accepté votre demande de livraison. Consultez le détail dans la messagerie.</small></button>';
    await page.setContent('<style>'+styles+'</style><body class="af-mail-open"><div id="afMailLayer"><section id="msgBox" class="msg-box"><div class="toolbar">Messagerie</div><div class="auth-tabs">Réception</div><div id="msgList" class="dgrid">'+card.repeat(18)+'</div></section></div></body>');
    for (const width of [320,375,430,1024]) {
      await page.setViewportSize({width,height:812});
      const result = await page.locator('#msgList').evaluate(list => {
        list.scrollTop = list.scrollHeight;
        const cards = [...list.children];
        return {
          scrolled: list.scrollTop > 0,
          contained: cards.every(card => [...card.children].every(child =>
            child.getBoundingClientRect().bottom <= card.getBoundingClientRect().bottom + 1)),
          finalVisible: cards.at(-1).getBoundingClientRect().bottom <= list.getBoundingClientRect().bottom + 1
        };
      });
      assert.deepEqual(result, {scrolled:true, contained:true, finalVisible:true}, 'Inbox layout at '+width+'px');
    }
  } finally { await browser.close(); }
});

test('Deadline form submits only selected members and relaunches the same deadline', async () => {
  const browser = await chromium.launch({headless:true});
  try {
    const page = await browser.newPage({viewport:{width:375,height:812}});
    await page.setContent('<style>[hidden]{display:none}</style><nav id="navList"><div><button class="nv" data-id="home">Accueil</button></div></nav><div id="view-home"></div><div id="fdrBanner"></div><div id="viewHost"></div>');
    await page.evaluate(() => {
      Object.assign(window, {
        USER_ROLE:'admin', loggedUserEmail:'admin@example.test', confirm:()=>true, toast:()=>{},
        sent:[], records:{}, AFRI:{
          page:()=>{}, listUsers:async()=>[
            {name:'Élodie',email:'elodie@example.test'},
            {name:'Samuel',email:'samuel@example.test'},
            {name:'Joël',email:'joel@example.test'},
            {name:'Admin',email:'admin@example.test'}
          ]
        },
        __sb:{
          from:()=>({ select:()=>({eq:()=>({maybeSingle:async()=>({data:null})})}) }),
          rpc:async (name,{p_action,p_payload})=>{
            if(name!=='af_deadline_action')throw Error(name);
            if(p_action==='directory')return {data:await window.AFRI.listUsers()};
            window.sent.push({action:p_action,payload:p_payload});
            if(p_action==='create')window.records.item={id:'fixture',title:p_payload.title,due:p_payload.due,author:'admin@example.test'};
            return {data:{count:2,items:[window.records.item]}};
          }
        }
      });
    });
    await page.addScriptTag({path:path.join(root, 'modules/roadmap/timeline.js')});
    await page.locator('[data-fdr-nav]').click();
    await page.locator('#b-dl > button').click();
    await page.locator('#fdrT').fill('Préparer le bilan');
    await page.locator('#fdrTarget').selectOption('selected');
    await page.locator('#fdrGo').click();
    assert.match(await page.locator('#fdrErr').innerText(), /Sélectionnez/);
    await page.locator('#fdrSearch').fill('elodie');
    await page.getByRole('checkbox', {name:/Élodie/}).check();
    await page.locator('#fdrSearch').fill('samuel');
    await page.getByRole('checkbox', {name:/Samuel/}).check();
    assert.match(await page.locator('#fdrSelected').innerText(), /^2 membres/);
    await page.locator('#fdrGo').click();
    await page.getByRole('button', {name:'Relancer',exact:true}).click();
    const calls=await page.evaluate(()=>window.sent);
    assert.deepEqual(calls.map(call=>call.action),['create','resend']);
    assert.deepEqual(calls[0].payload.recipients.sort(),['elodie@example.test','samuel@example.test']);
    assert.equal(calls[0].payload.targeted,true);
    assert.deepEqual(calls[1].payload,{id:'fixture'});
  } finally { await browser.close(); }
});

test('Partner removal requires confirmation in Administration and refreshes the list', async () => {
  const browser = await chromium.launch({headless:true});
  try {
    const page = await browser.newPage({viewport:{width:375,height:812}});
    await page.setContent('<div id="adPartnerTerms"></div>');
    await page.evaluate(() => {
      const partner = {user_id:'00000000-0000-4000-8000-000000000002', email:'partner@example.test'};
      window.USER_ROLE = 'reader';
      window.removalCalls = [];
      window.toast = () => {};
      window.__sb = {functions:{invoke:async (_fn,{body}) => {
        if (body.action === 'admin_dashboard') {
          return {data:{partners:window.removalCalls.length ? [] : [partner]}};
        }
        if (body.action === 'admin_remove_partner') {
          window.removalCalls.push(body.partnerId);
          return {data:{ok:true}};
        }
        return {data:{}};
      }}};
    });
    await page.addScriptTag({path:path.join(root, 'market.js')});
    await page.evaluate(() => AfriMarket.renderPartnerTermsAdmin('adPartnerTerms'));
    const remove = page.getByRole('button',{name:'Supprimer le partenaire',exact:true});
    assert.equal(await remove.count(), 0);
    await page.evaluate(() => {
      window.USER_ROLE = 'admin';
      return AfriMarket.renderPartnerTermsAdmin('adPartnerTerms');
    });
    await remove.click();
    assert.match(await page.getByRole('dialog').innerText(), /partner@example.test/);
    await page.getByRole('button',{name:'Annuler',exact:true}).click();
    assert.equal(await page.evaluate(() => window.removalCalls.length), 0);
    await remove.click();
    await page.getByRole('button',{name:'Confirmer la suppression',exact:true}).click();
    await page.getByText('Aucun compte partenaire à configurer.').waitFor();
    assert.deepEqual(await page.evaluate(() => window.removalCalls), ['00000000-0000-4000-8000-000000000002']);
  } finally { await browser.close(); }
});

require('./admin-intro-gate.browser.cjs');

test('Account recovery accepts an AF login and returns to the email field', async () => {
  const server=http.createServer(serve);
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try {
    browser=await chromium.launch();
    const page=await browser.newPage({viewport:{width:320,height:750}});
    await page.addInitScript(()=>localStorage.setItem('afriflow_market_cart_v2_visitor',JSON.stringify([
      null,{id:'fixture',quantity:'2'},{id:'invalid',quantity:-1}
    ])));
    await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'domcontentloaded'});
    await declineOptionalStorage(page);
    await page.evaluate(()=>window.AfriMarket.openPublic());
    await page.waitForFunction(() => document.querySelector('#afMarketCart b')?.innerText === '2', null, {timeout: 10000});
    assert.equal(await page.locator('#afMarketCart b').innerText(),'2');
    assert.equal(await page.locator('.afm-public-shell').count(),1);
    assert.equal(await page.locator('#afMarketSearchInput').count(),1);
    await page.evaluate(()=>window.AfriMarket.openAuth('login'));
    await page.locator('#authNext').evaluate(button=>button.click());
    await page.locator('#authEmailInput').fill('AF-000001');
    await page.locator('#authNext').evaluate(button=>button.click());
    await page.locator('#authForgot').evaluate(button=>button.click());
    assert.ok(await page.locator('#authEmailInput').isVisible());
    assert.match(await page.locator('#authError').innerText(),/adresse email/);
  } finally {
    if(browser)await browser.close();
    await new Promise(resolve=>server.close(resolve));
  }
});

test('Document formatting and second-factor challenge work with the production policy', async () => {
  const server=http.createServer(serve);
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try {
    browser=await chromium.launch();
    const page=await browser.newPage({viewport:{width:360,height:720}});
    await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'domcontentloaded'});
    await declineOptionalStorage(page);
    assert.equal(await page.evaluate(()=>window.afCleanRichText('<p><strong>AfriFlow</strong></p><form></form>')), '<p><strong>AfriFlow</strong></p>');
    await page.evaluate(()=>{
      let currentLevel='aal1';
      const client={auth:{mfa:{
        async getAuthenticatorAssuranceLevel(){return {data:{currentLevel}}},
        async challengeAndVerify({factorId,code}){
          if (factorId!=='fixture' || code!=='123456') return {error:true};
          currentLevel='aal2'; return {data:{ok:true}};
        }
      }}};
      window.fixtureDone=window.AfriSecondFactor.check(client,{factors:[{id:'fixture',factor_type:'totp',status:'verified'}]}).then(()=>true);
    });
    const dialog=page.locator('#afSecondFactor');
    await dialog.locator('input').fill('123456',{timeout:5000});
    await dialog.getByText('Confirmer',{exact:true}).click();
    assert.equal(await page.evaluate(()=>window.fixtureDone),true);
    assert.equal(await dialog.count(),0);
  } finally { if(browser) await browser.close(); await new Promise(resolve=>server.close(resolve)); }
});

test('Single-phone MFA setup keeps the manual key hidden until requested and clears it on close', async () => {
  const browser=await chromium.launch();
  try {
    const page=await browser.newPage({viewport:{width:360,height:720}});
    await page.setContent('<main><div id="editStatusIndicator"></div></main>');
    await page.addScriptTag({path:path.join(root,'modules/auth/admin-mfa.js')});
    await page.evaluate(()=>{
      window.__sb={auth:{mfa:{
        listFactors:async()=>({data:{totp:[],all:[]}}),
        enroll:async()=>({data:{id:'local',totp:{qr_code:'data:,example',secret:'LOCAL EXAMPLE'}}}),
        challengeAndVerify:async()=>({data:{ok:true}})
      }}};
      window.USER_ROLE='admin';
      window.dispatchEvent(new CustomEvent('afriflow:verified-role'));
    });
    await page.locator('#afEnableMfa').click();
    const modal=page.locator('#afSecondFactor');
    assert.equal(await modal.locator('code').textContent(),'');
    await modal.getByText('Afficher la clé de saisie manuelle').click();
    assert.equal(await modal.locator('code').textContent(),'LOCAL EXAMPLE');
    await modal.getByText('Masquer la clé').click();
    assert.equal(await modal.locator('code').textContent(),'');
    await modal.locator('input').fill('123456');
    await modal.getByText('Confirmer',{exact:true}).click();
    await modal.waitFor({state:'detached'});
    assert.equal(await page.getByText('LOCAL EXAMPLE').count(),0);
    await page.evaluate(()=>{window.USER_ROLE='reader';window.dispatchEvent(new CustomEvent('afriflow:verified-role'));});
    assert.equal(await page.locator('#afEnableMfa').count(),0);
  } finally {await browser.close();}
});

test('Shared shop across roles at mobile and desktop widths, including verified management', {timeout:90000}, async()=>{
  const browser=await chromium.launch();
  const server=http.createServer(serve);
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const origin='http://127.0.0.1:'+server.address().port;
  const styles=fs.readFileSync(path.join(root,'index.html'),'utf8').match(/<link rel="stylesheet" href="\.\/[^"]+">/g).join('');
  try{
    for(const width of [375,1400]){
      const page=await browser.newPage({viewport:{width,height:812}, reducedMotion:'reduce'});
      page.on('pageerror',err=>console.log('Shop fixture',err.message.slice(0,120)));
      page.setDefaultTimeout(4500);
      await page.route('**/*',route=>{
        const url=new URL(route.request().url());
        if(url.origin!==origin)return route.abort();
        if(url.pathname!=='/fixture')return route.continue();
        return route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8">'+styles+
          '<body><button id="aiBtn" style="position:fixed;bottom:0;right:60px;z-index:900;width:64px;height:60px">Assistant</button><button id="profileReminder" style="position:fixed;bottom:55px;right:10px;z-index:900">Profil</button><div id="market-view"></div><div hidden id="afAdminMarketAssets" data-market-src="./afriflow-admin-market.js?v=fixture"></div>'});
      });
      await page.goto(origin+'/fixture');
      await page.evaluate(()=>{
        const data=['Mangue séchée','Cacao en poudre','Noix de cajou','Beurre de karité','Café arabica','Pagne wax','Panier tissé','Hibiscus','Ananas','Moringa','Baobab','Miel'].map((name,i)=>({name,id:'row'+i,price:7,is_active:true,is_in_stock:true,category:'Épicerie',currency:'EUR'}));
        const client={supabaseUrl:'https://mock.invalid',supabaseKey:'sb_publishable_fixture',functions:{invoke:async()=>({data:{rates:{},enabled:false}})},from(table){
          const rows=table==='afriflow_market_products'?data:[];
          return {select(){return this},eq(){return this},order(){return this},limit(){return this},then(ok){ok({data:rows,count:rows.length})}};
        }};
        Object.assign(window,{__sb:client,supabase:{createClient:(url,key,opts)=>{if(url!==client.supabaseUrl||key!==client.supabaseKey||opts.auth.persistSession!==false||opts.auth.autoRefreshToken!==false||opts.auth.detectSessionInUrl!==false)throw Error('Unsafe preview client');return client;}},
          AfriStartup:{state:()=>'loading',routeReady(){}},loggedUserEmail:'test@example.invalid'});
      });
      await page.addScriptTag({url:origin+'/market.js'});
      let baseline;
      async function compare(role){
        const section=page.locator('.afm-editorial-rhythm').first();
        await section.waitFor({state:'visible'});
        const keys=await section.locator('[data-market-detail]').evaluateAll(nodes=>nodes.map(n=>n.dataset.marketDetail));
        assert.ok(keys.length>=10,role+' offers');
        if(!baseline)baseline=keys;
        assert.deepEqual(keys,baseline,role+' selection order');
        assert.equal(await page.locator('.afm-customer-dock:visible').count(),width<=700?1:0,role+' navigation');
        assert.equal(await page.locator('.afm-bottom:visible').count(),0);
        if(width<=700){
          if(role!=='management'){
            assert.equal(await page.locator('body>nav[data-af-customer-dock]').count(),1,'customer dock outside storefront');
            assert.equal(await page.locator('#market-view>nav.afm-customer-dock').count(),0);
            await page.evaluate(()=>{document.querySelector('#market-view').style.transform='translateZ(0)';});
            for(const scroll of [0,400,850]){
              await page.evaluate(y=>window.scrollTo(0,y),scroll);
              const bottom=await page.locator('body>nav[data-af-customer-dock]').evaluate(n=>n.getBoundingClientRect().bottom);
              assert.ok(Math.abs(bottom-812)<=2,'customer dock remains on viewport under a composited storefront');
            }
            await page.evaluate(()=>{document.querySelector('#market-view').style.removeProperty('transform');window.scrollTo(0,0);});
          }
          assert.deepEqual(await page.locator('.afm-customer-dock:visible button').allTextContents(),['Accueil','Catégories','Panier','Favoris','Compte']);
          assert.equal(await page.locator('#aiBtn:visible,#profileReminder:visible').count(),0,'workspace floating controls cannot overlay Marketplace');
          assert.ok(await page.locator('.afm-customer-dock:visible button').evaluateAll(nodes=>nodes.every(n=>{
            const b=n.getBoundingClientRect();
            const hits=[.18,.5,.82].every(f=>{const el=document.elementFromPoint(b.x+b.width*f,b.y+b.height/2);return el===n||n.contains(el)});
            return hits&&b.height>=44&&getComputedStyle(n).touchAction==='manipulation';
          })),'all tab touch regions reachable without double-tap zoom');
          if(role!=='management')assert.ok(await page.evaluate(()=>getComputedStyle(document.body,'::before').position==='fixed'&&getComputedStyle(document.body,'::before').backgroundImage.includes('pagne-')),'fixed public pagne layer');
          else assert.ok(await page.evaluate(()=>getComputedStyle(document.querySelector('body>.afm.afm-sourcing')).backgroundAttachment.split(',').every(x=>x.trim()==='scroll')),'fixed-scroller pagne stationary');
        }
        console.log('Shared storefront',width,role,keys.length);
      }
      for(const role of ['public','client','collaborator','shareholder_approved','shareholder_pending','partner_waiting','partner_approved','admin']){
        await page.evaluate(role=>{
          window.USER_ROLE=role;
          window.afriMarketSession={access_mode:role};
          if(role==='admin')window.dispatchEvent(new CustomEvent('afriflow:verified-role',{detail:{role}}));
          if(role==='public')window.AfriMarket.openPublic();
          else window.AfriMarket.open({kind:'authenticated',market:window.afriMarketSession});
        },role);
        await compare(role);
        const workspaceRole=['shareholder_approved','collaborator'].includes(role);
        const exit=page.locator('#afMarketBack');
        assert.equal(await exit.count(),workspaceRole?1:0,role+' workspace access');
        if(workspaceRole)assert.ok(await exit.isVisible(),role+' visible return');
        assert.equal(await page.locator('.af-market-return [data-role-tools]').count(),role==='partner_approved'?1:0);
        assert.equal(await page.locator('.afm-add-product').count(),0);
        if(width<=700){
          for(const tab of ['categories','cart','favorites','account','home']){
            await page.locator('.afm-customer-dock [data-mobile-store="'+tab+'"]').click();
            assert.equal(await page.locator('.afm-customer-dock [aria-current=page]').getAttribute('data-mobile-store'),tab);
            assert.equal(await page.locator('.afm-customer-dock [aria-current=page]').evaluate(n=>getComputedStyle(n,'::after').display),'block','active tab has a visible line, not a square');
            if(workspaceRole)assert.ok(await exit.isVisible(),role+' return on '+tab);
            if(tab==='account'){
              assert.equal(await page.locator('#afMarketSignIn').count(),role==='public'?1:0,role+' login presentation');
              assert.equal(await page.locator('#afMarketAccount').count(),role==='public'?0:1,role+' own profile button');
            }
            if(tab!=='home'){
              const title=page.locator('#afMobileStoreTitle');
              assert.equal(await title.evaluate(n=>document.activeElement===n),true,'heading focus preserved');
              assert.equal(await title.evaluate(n=>getComputedStyle(n).outlineStyle),'none','no browser focus frame on heading');
            }
          }
        }
        if(workspaceRole){
          await page.evaluate(()=>{
            const nav=document.createElement('nav');nav.id='navList';nav.hidden=true;
            const home=document.createElement('button');home.className='nv';home.dataset.id='home';
            home.onclick=()=>nav.dataset.returned='true';
            nav.append(home);document.body.append(nav);window.scrollTo(0,320);
          });
          const box=await exit.boundingBox();
          assert.ok(box && box.y>=0 && box.y<90 && box.height>=44,role+' sticky return');
          await exit.click();
          assert.equal(await page.locator('#navList').getAttribute('data-returned'),'true');
          assert.equal(await page.locator('body.af-market-mode,.afm-customer-dock').count(),0);
          await page.locator('#navList').evaluate(n=>n.remove());
        }
        if(['partner_waiting','partner_approved','shareholder_pending'].includes(role)){
          await page.locator('[data-role-tools]').click();
          await page.locator('[data-store-return]').waitFor();
          if(role==='partner_approved')await page.locator('.af-partner-catalog').waitFor();
          await page.locator('[data-store-return]').click();
          await compare(role+' return');
        }
      }
      if(width<=700) {
        const toolbar=page.locator('#afCustomerPreviewExit');
        const center=await toolbar.evaluate(n=>{const b=n.getBoundingClientRect();return b.left+b.width/2});
        assert.ok(Math.abs(center-width/2)<=1,'management and exit group centered within mobile viewport');
        assert.equal(await toolbar.locator('button').count(),2);
        assert.ok(await toolbar.locator('button').evaluateAll(ns=>ns.every(n=>n.getBoundingClientRect().height>=44)));
      }
      await page.locator('#afCustomerPreviewExit button').first().click();
      await page.locator('.afm-add-product').waitFor();
      await compare('management');
      assert.equal(await page.locator('.afm-editorial-rhythm .afm-demo-card').count(),0);
      if(width===375){
        const managementDock=page.locator('body>nav[data-af-management-dock]');
        assert.equal(await managementDock.count(),1,'dock outside scrolling admin root');
        await page.evaluate(()=>{const root=document.querySelector('body>.afm.afm-sourcing');root.style.transform='translateZ(0)';});
        for(const y of [0,400,850]){
          await page.evaluate(y=>document.querySelector('body>.afm.afm-sourcing').scrollTop=y,y);
          const bottom=await managementDock.evaluate(n=>n.getBoundingClientRect().bottom);
          assert.ok(Math.abs(bottom-812)<=2,'dock stays anchored to viewport at scroll '+y);
        }
        await page.evaluate(()=>{const root=document.querySelector('body>.afm.afm-sourcing');root.style.removeProperty('transform');root.scrollTop=0;});
        await page.locator('.afm-sourcing .afm-search').focus();
        assert.equal(await managementDock.isVisible(),false,'dock is hidden while typing');
        await page.locator('.afm-sourcing .afm-search').blur();
        assert.equal(await managementDock.isVisible(),true,'dock is visible after keyboard dismissal');
        for(const size of [701,700,375]){
          await page.setViewportSize({width:size,height:812});
          assert.equal(await page.locator('.afm-customer-dock:visible').count(),size<=700?1:0);
        }
        await page.locator('.afm-customer-dock [data-mobile-store="categories"]').click();
        await page.locator('.afm-customer-panel-categories').waitFor();
        assert.equal(await managementDock.count(),0,'detached management dock removed');
        await page.locator('.afm-customer-dock [data-mobile-store="home"]').click();
        await page.locator('#afCustomerPreviewExit button').first().click();
        await page.locator('.afm-add-product').waitFor();
      }
      await page.locator('.afm-mini-tile').first().click();
      await page.locator('.afm-pub-sheet').waitFor();
      await page.close();
    }
  }finally{await browser.close();server.close();}
});

test('AfriMail production keeps internal messages working without Lark permission, PC and mobile', {timeout:90000}, async()=>{
  const server=http.createServer(serve);
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const port=server.address().port;
  const browser=await chromium.launch({headless:true,...(process.env.AF_TEST_CHROMIUM?{executablePath:process.env.AF_TEST_CHROMIUM,args:['--no-sandbox']}:{})});
  try {
    for(const viewport of [{width:1280,height:800},{width:375,height:812}]){
      const ctx=await browser.newContext({viewport,serviceWorkers:'block',reducedMotion:'no-preference',isMobile:viewport.width<600,hasTouch:viewport.width<600,deviceScaleFactor:1});
      const external=[];
      await ctx.route('**/*',route=>{
        const url=new URL(route.request().url());if(viewport.width<600&&url.pathname.endsWith('ribbon-74970f5604b5d06c.webp'))return route.abort();if(url.origin==='https://afriflow.pages.dev'){return route.fetch({url:'http://127.0.0.1:'+port+url.pathname+url.search}).then(response=>route.fulfill({response}));}
        if(url.hostname==='127.0.0.1')return route.continue();external.push(url.origin);return route.abort();
      });
      await ctx.addInitScript(()=>{localStorage.setItem('afriflow_terms_2026-11-v1_browser_fictional@example.test','accepted');});
      const page=await ctx.newPage();
      await page.goto('https://afriflow.pages.dev/',{waitUntil:'domcontentloaded'});
      await declineOptionalStorage(page);
      await page.waitForFunction(()=>typeof window.onPending==='function'&&!!window.AfriMail);
      const nav=page.locator('#navList');
      assert.equal(await nav.locator('[data-id=afrimail]').count(),0);
      await page.evaluate(()=>{window.USER_ROLE='reader';window.loggedUserEmail='fictional@example.test';window.afriMarketSession={access_mode:'shareholder_approved'};window.onPending(0);});
      assert.equal(await nav.locator('[data-id=afrimail]').count(),0);
      await page.evaluate(()=>{
        window.dispatchEvent(new CustomEvent('afriflow:verified-role',{detail:{role:'reader'}}));
        window.__afMailCalls=[];window.__afInternalCalls=[];window.__afInternalCompose=0;window.__afMapped=false;
        window.__sb=Object.assign({},window.__sb||{}, {functions:{invoke:async(name,{body})=>{window.__afMailCalls.push({name,body});if(name!=='afrimail')throw Error('Unexpected mocked endpoint');
          if(body.action==='status')return {data:window.__afMapped?{status:'connected',email:'alice.demo@afriflow.cc.cd'}:{status:'unavailable'},error:null};
          if(!window.__afMapped)throw Error('Unmapped account must not invoke provider');
          if(body.action==='folders')return {data:{items:[{id:'fixture-folder',name:'Projet fictif',folder_type:2,parent_folder_id:'0'}]},error:null};
          if(body.action==='list')return {data:{items:[{id:'m1',subject:'Courrier professionnel fictif',from:'exemple@example.test',preview:'Aperçu fictif',date:'2026-12-27T10:00:00Z',unread:true}]},error:null};
          if(body.action==='read')return {data:{id:body.id,subject:'Courrier professionnel fictif',from:'exemple@example.test',body_text:'Texte professionnel fictif',date:'2026-12-27T10:00:00Z',to:['alice.demo@afriflow.cc.cd'],attachments:[]},error:null};
          throw Error('Unexpected or unsafe action');
        }}});
        window.AfriInternalHistory={list:async(folder)=>{window.__afInternalCalls.push(folder);return {items:folder==='INTERNAL_OUT'?[{id:'out:fiction',origin:'internal',subject:'Message envoyé fictif',from:'Alice',preview:'Envoi fictif',date:'2026-12-26T14:00:00Z',unread:false}]:[{id:'in:fiction',origin:'internal',subject:'Ordre du jour interne',from:'Secrétariat',preview:'Documents préparés',date:'2026-12-26T14:00:00Z',unread:true,has_attachments:false}]}},read:async(id)=>({id,origin:'internal',subject:'Ordre du jour interne',from:'Secrétariat',to:['alice.demo@example.test'],date:'2026-12-26T14:00:00Z',body_text:'<img src=x onerror=alert(1)> Message historique fictif',attachments:[]})};
        window.AfriOpenInternalCompose=(recipients)=>{window.__afInternalCompose++;window.__afDirectoryTargets=recipients;};
        window.__afDirectoryMembers=[{email:'member@private.invalid',display_name:'Membre fictif'}];window.AFRI.listMembers=async(purpose)=>{if(purpose!=='mail-annuaire')throw Error('Unexpected directory query');return window.__afDirectoryMembers;};
        window.MSG_UNREAD=4;window.onPending(0);window.confirm=()=>true;
      });
      const link=nav.locator('button[data-id=afrimail]'),legacy=nav.locator('button[data-id=messages]');
      assert.equal(await link.count(),1);assert.equal(await link.locator('svg.af-mail-nav-mark').count(),1);assert.equal(await legacy.count(),0);
      assert.equal(await link.locator('svg.af-mail-nav-mark').evaluate(el=>getComputedStyle(el).width),'18px');
      assert.equal(await link.locator(':scope > .afv-ic,:scope > .af-local-icon,:scope > svg:not(.af-mail-nav-mark)').count(),0);
      await page.evaluate(()=>window.AfriStartup?.routeReady());await page.waitForTimeout(300);
      await page.evaluate(()=>{document.body.classList.remove('af-market-mode','af-auth-open');document.documentElement.classList.remove('af-role-checking','af-startup-pending','af-choosing-cookies');document.getElementById('auth-screen')?.classList.add('off');});
      if(!await link.isVisible())await page.evaluate(()=>document.getElementById('menuBtn')?.click());
      await link.waitFor({state:'visible',timeout:6000});
      if(process.env.AF_INTRO_CAPTURE)await page.screenshot({path:process.env.AF_INTRO_CAPTURE+'/sidebar-'+viewport.width+'.png'});
      await page.evaluate(()=>{window.__introZoom=[];new MutationObserver(records=>{for(const r of records){const el=r.target;if(el.matches?.('.af-native-mail.intro-exiting')&&!window.__introZoom.length){const mark=el.querySelector('.af-mail-intro-mark');window.__introZoom.push({name:getComputedStyle(mark).animationName,duration:getComputedStyle(mark).animationDuration});}}}).observe(document.body,{subtree:true,attributes:true,attributeFilter:['class']});});
      await link.click();
      const pane=page.locator('.af-native-mail');await pane.waitFor();
      const intro=pane.locator('.af-mail-intro');await intro.waitFor({timeout:1000});
      await pane.locator('.af-mail-intro-fallback').waitFor({state:'attached'});
      assert.equal(await intro.evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)');
      assert.match(await intro.evaluate(el=>getComputedStyle(el).backdropFilter),/blur\(8px\)/);
      const img=intro.locator('.af-mail-intro-mark');assert.equal(await img.locator('.af-mail-intro-fallback').count(),1);
      assert.equal(await pane.locator('[data-mail-work]').evaluate(el=>getComputedStyle(el).visibility),'hidden');
      const start=Date.now();await page.waitForTimeout(500);const first=await img.screenshot();await page.waitForTimeout(650);const second=await img.screenshot();assert.notDeepEqual(first,second);
      if(process.env.AF_INTRO_CAPTURE){fs.writeFileSync(process.env.AF_INTRO_CAPTURE+'/light-'+viewport.width+'-phase1.png',first);fs.writeFileSync(process.env.AF_INTRO_CAPTURE+'/light-'+viewport.width+'-phase2.png',second);await page.screenshot({path:process.env.AF_INTRO_CAPTURE+'/light-'+viewport.width+'-final.png'});}
      await page.waitForFunction(()=>window.__introZoom.length>0,{timeout:3500});
      const zoom=await page.evaluate(()=>window.__introZoom[0]);assert.equal(zoom.name,'afriMailZoomExit');assert.equal(zoom.duration,'0.52s');
      if(process.env.AF_INTRO_CAPTURE&&await intro.count())await page.screenshot({path:process.env.AF_INTRO_CAPTURE+'/zoom-'+viewport.width+'.png'});
      await intro.waitFor({state:'detached',timeout:4500});assert(Date.now()-start<4400);
      await pane.locator('.af-native-mail-row').first().waitFor({state:'visible',timeout:10000});
      assert.equal(await page.evaluate(()=>window.AfriNav.current()),'afrimail');
      // Actual selected menu styles must be translucent in both themes and role skins.
      for(const skin of ['af-shareholder-ui','af-admin-v2'])for(const theme of ['light','dark']){
        const visual=await link.evaluate((el,{skin,theme})=>{const body=document.body,root=document.documentElement;const oldClass=body.className,oldTheme=root.dataset.theme;body.classList.remove('af-shareholder-ui','af-admin-v2','afv-night');body.classList.add(skin);if(theme==='dark')body.classList.add('afv-night');root.dataset.theme=theme;const c=getComputedStyle(el);const out={bg:c.backgroundColor,image:c.backgroundImage,shadow:c.boxShadow};body.className=oldClass;if(oldTheme===undefined)delete root.dataset.theme;else root.dataset.theme=oldTheme;return out;},{skin,theme});
        assert.match(visual.bg,/(?:0\.18|18%)/,skin+' '+theme+' selected fill');assert.equal(visual.image,'none');assert.equal(visual.shadow,'none');
      }
      assert.equal(await pane.locator('[data-mail-account]').textContent(),'AfriMail');
      assert.equal(await pane.locator('[data-mail-connect]').isVisible(),false);assert.equal(await pane.locator('[data-folder=INBOX]').count(),1);assert.equal(await pane.locator('[data-folder=DRAFT]').count(),0);assert.equal(await pane.locator('[data-mail-compose]').isVisible(),true);
      assert.equal(await pane.locator('.af-mail-brand img').getAttribute('src'),'/assets/afrimail/ribbon-symbol-d302ad86ed2e9b07.png');
      await pane.locator('.af-native-mail-row').first().click();await pane.locator('.af-native-mail-text').waitFor();
      assert.match(await pane.locator('.af-native-mail-text').textContent(),/<img src=x onerror=alert\(1\)> Message historique fictif/);
      assert.equal(await pane.locator('.af-native-mail-text img').count(),0);assert.equal(await pane.locator('.af-mail-origin').count(),0);
      await pane.locator('[data-mail-theme=dark]').click();assert.equal(await pane.locator('[data-mail-theme=dark]').getAttribute('aria-pressed'),'true');assert.equal(await pane.evaluate(el=>el.classList.contains('mail-dark')),true);
      const borderless=await pane.locator('[data-mail-theme=dark]').evaluate(el=>({border:getComputedStyle(el).borderTopWidth,shadow:getComputedStyle(el).boxShadow}));assert.equal(borderless.border,'0px');assert.equal(borderless.shadow,'none');
      assert.equal(await pane.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
      await pane.locator('[data-mail-theme=light]').click();assert.equal(await pane.locator('[data-mail-theme=light]').getAttribute('aria-pressed'),'true');
      if(viewport.width<600){assert.equal(await pane.locator('.af-native-mail-list').isVisible(),false);await pane.locator('.af-mail-mobile-back').click();assert.equal(await pane.locator('.af-native-mail-list').isVisible(),true);}
      await pane.locator('[data-mail-compose]').click();await page.getByRole('button',{name:'Sélectionner Membre fictif',exact:true}).click();await page.locator('[data-r-continue]').click();assert.equal(await page.evaluate(()=>window.__afInternalCompose),1);
      await pane.locator('[data-mail-search]').click();const contact=pane.locator('.af-mail-directory-card');await contact.waitFor();assert.equal(await contact.count(),1);
      assert.doesNotMatch(await pane.locator('#afMailDirectory').innerHTML(),/@private\.invalid/);await contact.click();assert.equal(await page.evaluate(()=>window.__afInternalCompose),2);assert.deepEqual(await page.evaluate(()=>window.__afDirectoryTargets),['member@private.invalid']);
      await page.evaluate(()=>{window.__afDirectoryMembers=[]});await pane.locator('[data-mail-search]').click();
      await pane.locator('#afMailDirectory').getByText('Aucun membre correspondant.').waitFor();
      assert.equal(await contact.count(),0,'removed member disappears when active directory reopens');
      await pane.locator('[data-mail-search]').press('Escape');

      if(viewport.width<600)await pane.locator('[data-mail-folder-toggle]').click();await pane.locator('[data-folder=SENT]').click();
      await pane.locator('.af-native-mail-row').filter({hasText:'Message envoyé fictif'}).waitFor();
      assert.deepEqual(await page.evaluate(()=>window.__afMailCalls.map(c=>c.body.action)),['status']);
      assert(await page.evaluate(()=>window.__afInternalCalls.includes('INTERNAL_IN')&&window.__afInternalCalls.includes('INTERNAL_OUT')));
      // Same production origin, synthetic server-authorized mapping now connected.
      await pane.locator('[data-mail-theme=dark]').click();await page.evaluate(()=>{window.__afMapped=true;});if(!await link.isVisible())await page.evaluate(()=>document.getElementById('menuBtn')?.click());await link.click();
      await intro.waitFor({timeout:4200});assert.equal(await pane.evaluate(el=>el.classList.contains('mail-dark')),true);if(process.env.AF_INTRO_CAPTURE){await page.waitForTimeout(600);await page.screenshot({path:process.env.AF_INTRO_CAPTURE+'/dark-'+viewport.width+'-phase1.png'});await page.waitForTimeout(1350);await page.screenshot({path:process.env.AF_INTRO_CAPTURE+'/dark-'+viewport.width+'-phase2.png'});}await intro.waitFor({state:'detached',timeout:4500});
      await pane.locator('.af-native-mail-row').filter({hasText:'Courrier professionnel fictif'}).waitFor({state:'visible',timeout:10000});
      assert.equal(await pane.locator('[data-mail-account]').textContent(),'alice.demo@afriflow.cc.cd');
      assert.equal(await pane.locator('[data-folder=INBOX]').count(),1);
      await pane.locator('.af-native-mail-row').filter({hasText:'Ordre du jour interne'}).waitFor();
      assert.equal(await pane.locator('.af-native-mail-row').count(),2);
      assert.equal(await pane.locator('[data-folder=SPAM]').count(),1);assert.equal(await pane.locator('[data-folder=FLAGGED]').count(),1);assert.equal(await pane.locator('[data-folder=fixture-folder]').count(),1);
      assert.match(await pane.locator('.af-native-mail-row').first().textContent(),/Courrier professionnel fictif/);
      await pane.locator('.af-native-mail-row').first().click();await pane.locator('.af-native-mail-text').waitFor();
      assert.match(await pane.locator('.af-native-mail-text').textContent(),/Texte professionnel fictif/);
      assert.deepEqual(await page.evaluate(()=>window.__afMailCalls.map(c=>c.body.action)),['status','status','list','folders','read']);
      assert.equal(await page.locator('.af-mail-intro').count(),0);
      // Respect platform reduced motion by default; an explicit session preference replays.
      if(viewport.width<600){await page.emulateMedia({reducedMotion:'reduce'});await page.evaluate(()=>document.getElementById('menuBtn')?.click());await link.click();await pane.locator('[data-mail-animation]').waitFor();assert.equal(await intro.count(),0);await pane.locator('[data-mail-animation]').click();await intro.waitFor({timeout:1000});assert.equal(await pane.evaluate(el=>el.classList.contains('intro-motion-optin')),true);await intro.waitFor({state:'detached',timeout:4500});}
      const verifiedCalls=await page.evaluate(()=>window.__afMailCalls.map(c=>c.body.action));
      for(const fixture of [{role:'reader',mode:'shareholder_pending'},{role:'reader',mode:'client'},{role:'reader',mode:'partner_approved'},{role:'editor',mode:'collaborator'}]){
        await page.evaluate(({role,mode})=>{window.USER_ROLE=role;window.loggedUserEmail='other@example.test';window.afriMarketSession={access_mode:mode};window.dispatchEvent(new CustomEvent('afriflow:verified-role',{detail:{role}}));},fixture);
        assert.equal(await link.count(),0);assert.equal(await pane.count(),0);assert.equal(await legacy.count(),1);
      }
      assert.equal(external.includes('https://accounts.larksuite.com'),false);assert.deepEqual(await page.evaluate(()=>window.__afMailCalls.map(c=>c.body.action)),verifiedCalls);
      await ctx.close();
    }
  }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
});

// Verified owner data only, with the real front/back member-card renderer.
test('Persistent identity capsule: expandable card, private owner, route controls, mobile and themes', {timeout:90000}, async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox']});
 try{
  const source=fs.readFileSync(path.join(root,'afriflow-profile.js'),'utf8');
  const capsuleSource=source.slice(source.indexOf('// Persistent identity belongs'),source.indexOf('function profilePage(){'));
  for(const [width,height] of [[1280,800],[375,812],[320,640]])for(const theme of ['light','dark']){
   const p=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'}),errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   await p.route('**/*',r=>r.abort());
   await p.route('https://afriflow.pages.dev/**',r=>new URL(r.request().url()).pathname==='/'?r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><body style="margin:0;font:16px system-ui;min-height:110vh"><div id="auth-screen" class="off"></div><nav id="side"><small id="afBuildLabel" data-build-seed="e8d8fede" hidden><span>Votre identifiant AfriFlow :</span><strong id="afSidebarIdentifier"></strong></small></nav><div id="navList"><button class="nv" data-id="market">Market</button></div><main id="market-view"><header class="af-market-top" style="height:78px">Existing marketplace search</header></main><main id="layout-probe" style="height:200px;background:#d6e8df">Existing layout</main><div id="view-home" style="position:relative;padding-top:120px"><div class="af-home-tools" style="position:sticky;top:6px"><div id="afHomeTheme"><button>Clair</button><button>Sombre</button></div></div></div></body>'}):new URL(r.request().url()).pathname==='/logo.svg'?r.fulfill({contentType:'image/svg+xml',path:path.join(root,'logo.svg')}):r.abort());
   await p.goto('https://afriflow.pages.dev/');
   await p.addStyleTag({content:':root{--ink:#16392b;--green:#28794b;--card:#fff;--line:#cbd6c9}:root[data-theme=dark]{--ink:#e0eae4;--green:#61cf8b;--card:#1b332a;--line:#516b5f}'});
   await p.addStyleTag({path:path.join(root,'afriflow-core.css')});await p.addStyleTag({path:path.join(root,'market.css')});
   await p.addStyleTag({path:path.join(root,'afriflow-member-card.css')});await p.addStyleTag({path:path.join(root,'afriflow-holder-card.css')});
   await p.addScriptTag({path:path.join(root,'afriflow-member-card.js')});await p.addScriptTag({path:path.join(root,'afriflow-holder-card.js')});
   await p.evaluate(theme=>{
    document.documentElement.dataset.theme=theme;
    window.loggedUserEmail='one@example.invalid';window.USER_ROLE='reader';window.USER_NAME='Alex Test';window.afriMarketSession={access_mode:'shareholder_approved',user_id:'one'};
    window.$=id=>document.getElementById(id);
    window.profileEmail=()=>loggedUserEmail;
    window.memberWorkspace=()=>afriMarketSession?.access_mode==='shareholder_approved';
    window.profileSession=()=>({owner:loggedUserEmail,generation:1});
    window.sameProfileSession=s=>s.owner===loggedUserEmail;
    window.avatarSource=()=>'';window.avatar=()=>'<span class="pf-avatar">AT</span>';
    window.cardAccess=async user=>{await new Promise(r=>setTimeout(r,350));return {user_id:user.id,access_mode:'shareholder_approved'}};
    window.approvedForCard=(a,id)=>a.user_id===id&&a.access_mode==='shareholder_approved';
    window.ensureCardAssets=async()=>{};
    window.profileOpened=0;window.open=()=>{profileOpened++};
    window.workspaceRoute='home';window.marketTab='home';window.AfriNav={current:()=>document.body.classList.contains('af-market-mode')?'market':workspaceRoute};
    document.querySelector('#navList button').onclick=()=>document.body.classList.add('af-market-mode');
    window.AfriMarket={viewportContext:()=>({tab:marketTab,filtered:false}),closeToWorkspace:()=>document.body.classList.remove('af-market-mode')};
    window.AfriProfessionalIdentity={email:()=>'',reservation:()=>loggedUserEmail==='one@example.invalid'?{address:'alex.test@afriflow.cc.cd',status:'pending'}:null};window.calls=[];window.__sb={from:()=>({select(){return this},eq(k,id){calls.push(id);return this},maybeSingle:async()=>({data:{code:'AFW-26-GM7T-ZT'}})}),functions:{invoke:async(name,opts)=>{calls.push(name+':'+opts.body.action);if(name==='afrimail'){if(!window.mailboxStatusResolved)await new Promise(r=>window.resolveMailboxStatus=()=>{window.mailboxStatusResolved=true;r()});return {data:{status:'connected',email:'alex.test@afriflow.cc.cd'}};}return {data:{active:false}}}}};
   },theme);
   await p.addScriptTag({content:capsuleSource});
   await p.evaluate(()=>updateIdentityCapsule({first_name:'Alex',last_name:'Test',job_title:'Actionnaire'},{},{id:'one',email:loggedUserEmail,created_at:'2025-01-01'}));
   const host=p.locator('#afIdentityCapsule'),shell=host.locator('.af-id-shell'),arrow=host.locator('.af-id-arrow'),shortcut=host.locator('.af-id-shortcut');
   await host.getByText('alex.test@afriflow.cc.cd · en attente de création',{exact:true}).waitFor();await p.evaluate(()=>window.resolveMailboxStatus());await host.getByText('alex.test@afriflow.cc.cd',{exact:true}).waitFor();
   assert.equal(await host.locator('.af-id-code').textContent(),'AFW-26-GM7T-ZT');assert.equal(await p.locator('#afSidebarIdentifier').textContent(),'AFW-26-GM7T-ZT');assert.equal(await p.locator('#afBuildLabel').getAttribute('hidden'),null);assert.equal(await shortcut.getAttribute('aria-label'),'Marketplace');
   assert.equal(await host.locator('.af-id-row [role=button]').last().getAttribute('class'),'af-id-arrow');
   const closedBox=await shell.boundingBox(),closed=closedBox.height;
   assert.ok(parseFloat(await shell.evaluate(el=>getComputedStyle(el).borderTopLeftRadius))<=48,'closed radius avoids giant oval');
   assert.ok(Math.abs(closedBox.x+closedBox.width/2-width/2)<1,'capsule horizontally centered');
   await p.evaluate(()=>document.fonts.ready);
   const layout=await p.evaluate(()=>{const probe=document.querySelector('#layout-probe'),host=document.querySelector('#afIdentityCapsule');const shown=probe.getBoundingClientRect().y;host.style.display='none';const absent=probe.getBoundingClientRect().y;host.style.removeProperty('display');return {shown,absent}});
   assert.equal(layout.shown,layout.absent,'fixed capsule takes no space in actual layout');
   const layoutY=await p.locator("#layout-probe").boundingBox();
   assert.equal(await host.evaluate(el=>getComputedStyle(el).position),'fixed');
   const tools=await p.locator('#view-home .af-home-tools').evaluate(el=>({margin:getComputedStyle(el).marginTop,top:getComputedStyle(el).top,position:getComputedStyle(el).position}));
   assert.equal(tools.margin,width<=600?'14px':'0px');assert.equal(tools.top,'6px');assert.equal(tools.position,'sticky');

   const start=await host.boundingBox();
   await p.evaluate(()=>window.scrollTo(0,120));
   assert.ok(Math.abs((await host.boundingBox()).y-start.y)<1,'capsule stays fixed while scrolling');
   await p.evaluate(()=>window.scrollTo(0,0));
   assert.equal(await host.locator('.af-id-dock').count(),0);
   const portrait=await host.locator('.af-id-avatar').boundingBox();
   await p.mouse.move(portrait.x+portrait.width/2,portrait.y+portrait.height/2);await p.mouse.down();
   await p.mouse.move(portrait.x+portrait.width/2,portrait.y+portrait.height/2+30,{steps:5});await p.mouse.up();
   assert.ok(Math.abs((await host.boundingBox()).y-start.y)<1,'capsule cannot be dragged');
   for(const b of [arrow,shortcut])assert.equal(await b.evaluate(el=>el.tagName),'SPAN');
   for(const b of [arrow,shortcut])assert.deepEqual(await b.evaluate(el=>{const s=getComputedStyle(el);return [s.backgroundColor,s.borderTopWidth,s.borderRadius,s.boxShadow,getComputedStyle(el,'::before').content]}),['rgba(0, 0, 0, 0)','0px','0px','none','none']);
   await arrow.focus();await arrow.press('Enter');await host.locator('.af-id-card.is-loading').waitFor();
   const loadingHeight=(await shell.boundingBox()).height;
   const card=host.locator('[data-holder-card-face]');await card.waitFor();
   assert.ok(Math.abs((await shell.boundingBox()).height-loadingHeight)<8,'loading card keeps the reserved height');
   assert.ok((await shell.boundingBox()).height>closed+70);
   assert.equal((await p.locator("#layout-probe").boundingBox()).y,layoutY.y,"expansion never pushes existing content");
   await card.focus();await card.press('Enter');assert.equal(await card.getAttribute('aria-pressed'),'true');
   // No activation, subscription or access grant is initiated.
   assert.ok(!(await p.evaluate(()=>calls)).some(c=>c.includes(':issue')));
   const profileBox=await host.locator('.af-id-profile').boundingBox();
   assert.ok(profileBox.width<100);assert.ok(Math.abs(profileBox.x+profileBox.width/2-width/2)<2);
   await host.locator('.af-id-profile').click();assert.equal(await p.evaluate(()=>profileOpened),1);
   if(width===375&&theme==='light'){
    await p.emulateMedia({reducedMotion:'no-preference'});await arrow.click();
    const radii=await p.evaluate(async()=>{const el=document.querySelector('#afIdentityCapsule .af-id-shell'),samples=[];for(let i=0;i<8;i++){await new Promise(r=>requestAnimationFrame(r));samples.push(parseFloat(getComputedStyle(el).borderTopLeftRadius))}return samples});
    assert.ok(radii.every(r=>r>=26&&r<=42),'opening animation never expands the radius excessively');
    await p.emulateMedia({reducedMotion:'reduce'});await arrow.click();
   }
   await p.evaluate(()=>{workspaceRoute='documents';window.dispatchEvent(new CustomEvent('afriflow:navigate'))});await host.waitFor({state:'hidden'});
   await p.evaluate(()=>{workspaceRoute='home';window.dispatchEvent(new CustomEvent('afriflow:navigate'))});await host.waitFor({state:'visible'});
   await shortcut.click();await p.waitForFunction(()=>document.body.classList.contains('af-market-mode'));await host.waitFor({state:'hidden'});
   await p.evaluate(()=>{marketTab='cart';document.querySelector('#market-view').append(document.createElement('span'))});await host.waitFor({state:'hidden'});
   await p.evaluate(()=>{marketTab='home';document.querySelector('#market-view').append(document.createElement('span'))});await host.waitFor({state:'hidden'});
   await p.evaluate(()=>window.AfriMarket.closeToWorkspace());await host.waitFor({state:'visible'});
   await p.evaluate(()=>{window.__sb.auth={getUser:async()=>({data:{user:{id:'one',email:loggedUserEmail,created_at:'2025-01-01'}}})};const before=window.__sb.from;window.__sb.from=table=>['afriflow_private_portrait_crops','afriflow_profiles','afriflow_private_card_roles'].includes(table)?({select(){return this},eq(){return this},maybeSingle:async()=>({data:table==='afriflow_profiles'?{first_name:'Alex',last_name:'Test'}:table==='afriflow_private_card_roles'?{primary_title:'Direction générale',title_detail:'Responsable'}:{portrait:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRKoAAAAASUVORK5CYII=',cut:true}})}):before(table)});
   await p.addScriptTag({path:path.join(root,'afriflow-admin-profile.js')});
   await p.evaluate(()=>{window.USER_ROLE='admin';window.AfriAdminMarketAuthorized=()=>true;document.body.classList.add('af-market-mode','af-customer-preview')});
   await host.waitFor({state:'hidden'});
   await p.evaluate(()=>document.body.classList.remove('af-market-mode','af-customer-preview'));await host.waitFor({state:'visible'});
   const nCalls=await p.evaluate(()=>calls.filter(c=>c.startsWith('afriflow-member-card:')).length);
   await arrow.click();await host.getByText('Administrateur',{exact:true}).waitFor();await host.getByText('Test Alex',{exact:true}).waitFor();assert.match(await host.locator('.afv2-mc-poste').textContent(),/Direction générale/);assert.match(await host.locator('.afv2-mc-poste small').textContent(),/Responsable/);assert.equal(await p.locator('#profileMain').count(),0);await host.locator('[data-holder-card-face]').click();
   await host.getByText('QR de vérification inactif',{exact:true}).waitFor();
   assert.ok(await host.locator('[data-af-admin-capsule] .afv2-mc-photo img').getAttribute('src').then(x=>x.startsWith('data:image/png;base64,')));
   assert.ok(await p.evaluate(()=>calls.filter(c=>c.startsWith('afriflow-member-card:')).length)>=nCalls);
   assert.ok(!(await p.evaluate(()=>calls)).some(c=>c.includes(':issue')));
   await arrow.click();
   // An actual customer or changed account cannot inherit this owner capsule.
   await p.evaluate(()=>{window.USER_ROLE='reader';window.AfriAdminMarketAuthorized=()=>false});
   await p.evaluate(()=>document.getElementById('side').classList.add('on'));await host.waitFor({state:'hidden'});
   await p.evaluate(()=>document.getElementById('side').classList.remove('on'));await host.waitFor({state:'visible'});
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   await p.evaluate(()=>{window.loggedUserEmail='other@example.invalid';window.afriMarketSession=null;window.dispatchEvent(new CustomEvent('afriflow:verified-role'))});
   assert.equal(await host.count(),0);assert.equal(await p.locator('#afSidebarIdentifier').textContent(),'');assert.notEqual(await p.locator('#afBuildLabel').getAttribute('hidden'),null);assert.deepEqual(errors,[]);
   await p.close();
  }
 }finally{await browser.close()}
});
