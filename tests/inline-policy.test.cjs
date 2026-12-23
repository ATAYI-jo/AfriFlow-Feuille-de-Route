const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { refresh } = require('../tools/inline-policy.cjs');

const root = path.resolve(__dirname, '..');
const pages = ['index.html', 'verify-certificate.html', 'avatar-3d/index.html'];
const meta = html => html.match(/<meta id="af-inline-policy"[^>]+>/)?.[0];

test('The generated inline policy is current and the WASM exception is limited to the main app', () => {
  for (const file of pages) {
    const html = fs.readFileSync(path.join(root, file), 'utf8');
    assert.equal(refresh(html, file), html, file);
    const policy = meta(html);
    assert.ok(policy, file);
    assert.equal(policy.includes("'wasm-unsafe-eval'"), file === 'index.html', file);
    assert.doesNotMatch(policy, /'unsafe-inline'|'unsafe-eval'/);
    assert.match(policy, /script-src-attr 'none'; worker-src 'self' blob:; object-src 'none'; base-uri 'self'/);
  }
});

test('A changed or injected inline script cannot pass the unchanged policy check', () => {
  const page = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const changed = page.replace(/(<script\b(?![^>]*\bsrc\s*=)[^>]*>)/i, '$1\n/* changed */');
  const added = page.replace('</head>', '<script>window.__testInjection = true;</script></head>');
  for (const variant of [changed, added]) {
    assert.notEqual(variant, page);
    assert.equal(meta(variant), meta(page), 'the old policy remains in place');
    assert.notEqual(refresh(variant, 'index.html'), variant);
  }
});
