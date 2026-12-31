const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const read = file => fs.readFileSync(require('node:path').join(__dirname,'..',file),'utf8');

test('Only explicitly published files are routed to Pages assets', async () => {
  const routes=JSON.parse(read('_routes.json'));
  assert.ok(routes.exclude.length+routes.include.length <= 100);
  assert.deepEqual(routes.include,['/*']);
  for (const path of routes.exclude) {
    assert.ok(!path.includes('*') && !path.includes('..'));
    assert.doesNotMatch(path,/^\/(supabase|tools|docs|tests|desktop|android|\.github)\//);
    assert.doesNotMatch(path,/\.(sql|ts|cjs|md|key|pem|bin)$/);
  }
  // These specific assets are intentionally served through the worker,
  // not directly through the Pages route exclusions. No wildcard paths.
  const workerAssets = ['/modules/admin/shareholder-governance.js','/modules/admin/shareholder-governance.css','/vendor/dicebear-10.7.2/afriflow-avatar.js','/vendor/dicebear-10.7.2/DICEBEAR-LICENSE.txt','/vendor/dicebear-10.7.2/DICEBEAR-NOTICE.txt','/modules/messaging/afrimail.css','/modules/messaging/afrimail.js','/assets/afrimail/ribbon-c5a777b27504fd38.mp4','/assets/afrimail/ribbon-18f925cc3f0067f7.webm', '/afriflow-simple-glass.js', '/afriflow-simple-glass.css', '/vendor/simple-liquid-glass/web-component.esm.js', '/vendor/simple-liquid-glass/LICENSE', '/vendor/simple-liquid-glass/THIRD_PARTY_NOTICES.md', '/afriflow-snow.js', '/afriflow-holder-card.css', '/afriflow-holder-card.js', '/afriflow-card-session.js', '/afriflow-perf-rum.js', '/afriflow-intro-mobile-540.mp4', '/market-store.css', '/assets/storefront/pagne-1d42983d05fc5fba.svg', '/assets/storefront/pagne-60a7d18b75b43958.svg', '/assets/storefront/pagne-f17c616ce378f1b1.webp', '/assets/storefront/pagne-b0a3d7253c24628c.webp', '/assets/storefront/pagne-010a02575755160a.webp', '/assets/storefront/pagne-161b087da574f1de.webp', '/assets/storefront/pagne-dfb3d0eb0226c9c0.webp', '/assets/storefront/pagne-b762e9fdcbe59ef2.webp', '/assets/storefront/pagne-9f34a973a909a93d.webp', '/assets/storefront/ananas.webp', '/assets/storefront/baobab.webp', '/assets/storefront/benin.webp', '/assets/storefront/cacao-pays.webp', '/assets/storefront/cacao.webp', '/assets/storefront/cafe.webp', '/assets/storefront/cajou.webp', '/assets/storefront/dattes.webp', '/assets/storefront/hero.webp', '/assets/storefront/hibiscus.webp', '/assets/storefront/karite.webp', '/assets/storefront/kenya.webp', '/assets/storefront/mango.webp', '/assets/storefront/mascotte.webp', '/assets/storefront/miel.webp', '/assets/storefront/moringa.webp', '/assets/storefront/panier.webp', '/assets/storefront/senegal.webp', '/assets/storefront/wax.webp'];
  for (const asset of workerAssets) {
    assert.ok(!routes.exclude.includes(asset), asset + ': must use the worker route');
    assert.ok(fs.existsSync(require('node:path').join(__dirname, '..', asset)), asset + ': missing');
  }
  for(const entry of read('index.html').matchAll(/<(?:script|link)\b[^>]+(?:src|href)="(?:\.\/)?([\w./-]+\.(?:js|css|webmanifest|svg|png))/g))
    assert.ok(routes.exclude.includes('/'+entry[1]) || workerAssets.includes('/'+entry[1]),entry[1]);
  const worker=vm.runInNewContext(read('_worker.js').replace('export default {','const worker = {')+'\nworker',{Response,URL,Set});
  for (const path of [...routes.exclude, ...workerAssets]) {
    const probe = { ASSETS: { fetch: () => 'public' } };
    assert.equal(await worker.fetch(new Request('https://example.test'+path),probe),'public',path);
  }
  for (const path of ['/docs/file', '/tests/access-boundaries.test.cjs', '/supabase/private.sql', '/af-private-check.txt','/vendor/dicebear-10.7.2/package-lock.json','/vendor/dicebear-10.7.2/afriflow-avatar.entry.js']) {
    assert.equal((await worker.fetch(new Request('https://example.test' + path))).status,404,path);
  }
});

test('Enrolled TOTP users require elevated assurance before admin work', () => {
  const src=read('supabase/functions/_shared/second-factor.ts');
  const js=src.replace(/^export /m,'').replace(/factors: readonly.*verifiedToken: string/,'factors, verifiedToken');
  const check=vm.runInNewContext(js+'\nneedsSecondFactor',{atob});
  const verified=[{factor_type:'totp',status:'verified'}];
  const claim = aal => ['fixture', Buffer.from(JSON.stringify({aal})).toString('base64url'),'fixture'].join('.');
  assert.equal(check([],claim('aal1')),false);
  assert.equal(check(verified,claim('aal1')),true);
  assert.equal(check(verified,claim('aal2')),false);
  assert.equal(check(verified,''),true);
  for (const name of ['afriflow-admin-user','afriflow-access-admin','afriflow-market-admin','dropbox-save','afriflow-certificates']) {
    const code=read('supabase/functions/'+name+'/index.ts');
    assert.ok(code.indexOf('.auth.getUser(')>0 && code.indexOf('if (needsSecondFactor(')>code.indexOf('.auth.getUser('));
  }
});
