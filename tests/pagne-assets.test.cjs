const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
test('Pagne images are individually cacheable and referenced by content hash', () => {
  const css = read('afriflow-admin-market.css');
  assert.doesNotMatch(css, /data:image\/webp;base64,/);
  const links = [...css.matchAll(/url\(["']?\.\/(assets\/storefront\/pagne-([a-f0-9]{16})\.(?:webp|svg))/g)];
  assert.equal(links.length, 9);
  assert.equal(new Set(links.map(m => m[1])).size, 9);
  for (const [, file, digest] of links) {
    const data = fs.readFileSync(path.join(root, file));
    if(file.endsWith('.webp')) {
      assert.equal(data.subarray(0,4).toString(), 'RIFF');
      assert.equal(data.subarray(8,12).toString(), 'WEBP');
    } else {
      assert.match(data.toString(), /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="[0-9]+" height="[0-9]+" viewBox="[0-9 ]+" overflow="hidden"><image (?:x="0" y="0" )?width="[0-9]+" height="[0-9]+" href="data:image\/webp;base64,[A-Za-z0-9+/=]+"\/><\/svg>$/);
    }
    assert.equal(crypto.createHash('sha256').update(data).digest('hex').slice(0,16), digest);
    assert.ok(read('_worker.js').includes('"/'+file+'"'));
    assert.ok(read('tools/build-public.cjs').includes('"/'+file+'"'));
    assert.ok(read('_headers').includes('/'+file+'\n  Cache-Control: public, max-age=31536000, immutable'));
  }
});
