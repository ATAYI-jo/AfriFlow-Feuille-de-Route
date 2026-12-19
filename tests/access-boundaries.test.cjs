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
  for(const entry of read('index.html').matchAll(/<(?:script|link)\b[^>]+(?:src|href)="(?:\.\/)?([\w./-]+\.(?:js|css|webmanifest|svg|png))/g))
    assert.ok(routes.exclude.includes('/'+entry[1]),entry[1]);
  const worker=vm.runInNewContext(read('_worker.js').replace('export default {','const worker = {')+'\nworker',{Response,URL,Set});
  for (const path of routes.exclude) {
    const probe = { ASSETS: { fetch: () => 'public' } };
    assert.equal(await worker.fetch(new Request('https://example.test'+path),probe),'public',path);
  }
  assert.equal((await worker.fetch(new Request('https://example.test/docs/file'))).status,404);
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
