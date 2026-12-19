const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const read = p => fs.readFileSync(require('node:path').join(__dirname,'..',p),'utf8');

test('Pages headers, private routes and Dropbox origin stay restricted', () => {
  for (const key of ["frame-ancestors 'none'", "object-src 'none'", "Strict-Transport-Security:", "X-Content-Type-Options: nosniff"])
    assert.ok(read('_headers').includes(key));
  for (const dir of ['supabase','tests','android','desktop','docs'])
    assert.ok(read('_redirects').includes('/'+dir+'/* / 302'));
  for (const fn of ['dropbox-save','dropbox-view']) {
    const source = read('supabase/functions/'+fn+'/index.ts');
    assert.match(source, /"Access-Control-Allow-Origin": "https:\/\/afriflow\.pages\.dev"/);
    assert.ok(source.includes('status:403'));
  }
});

test('CDN dependency URLs have an explicit integrity pin', () => {
  const window = {};
  vm.runInNewContext(read('af-integrity.js'),{window});
  assert.throws(() => window.afIntegrity('unknown'));
  for (const p of ['index.html','modules/assistant/chat-ui.js','afriflow-core.js','afriflow-workspace.js',
     'modules/documents/document-viewer.js','modules/documents/word-editor.js','modules/assistant/math-rendering.js','modules/collaboration/visio.js']) {
    for (const url of read(p).match(/https:\/\/cdn\.jsdelivr\.net\/npm\/[^"'\s]+/g)||[]) {
      if (url.endsWith('/')) continue;
      assert.match(window.afIntegrity(url),/^sha384-[a-zA-Z0-9+/]{64}$/);
    }
  }
  assert.ok(read('index.html').includes('crossorigin="anonymous" integrity="sha384-'));
});
