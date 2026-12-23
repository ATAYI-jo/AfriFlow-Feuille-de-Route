const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');

function versionedMarketAssets(html) {
  const base = new URL('https://example.test/');
  const routes = JSON.parse(fs.readFileSync(path.join(root, '_routes.json'), 'utf8'));
  const scripts = [...html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["']/gi)]
    .map(([, src]) => new URL(src, base));
  const styles = [...html.matchAll(/<link\b[^>]*\brel=["']stylesheet["'][^>]*\bhref=["']([^"']+)["']/gi)]
    .map(([, href]) => new URL(href, base));
  const deferred = [...html.matchAll(/<div\b[^>]*\bid="afAdminMarketAssets"[^>]*\bdata-market-src="([^"]+)"/gi)]
    .map(([, src]) => new URL(src, base));
  assert.equal(scripts.filter(url => url.pathname === '/afriflow-admin-market.js').length, 0, 'admin script must not be loaded eagerly');
  for (const [file, entries] of [
    ['afriflow-admin-market.js', deferred],
    ['afriflow-admin-market.css', styles]
  ]) {
    const matches = entries.filter(url => url.origin === base.origin && url.pathname === '/' + file);
    assert.equal(matches.length, 1, file + ': missing or duplicated');
    const versions = matches[0].searchParams.getAll('v');
    assert.equal(versions.length, 1, file + ': expected one cache version');
    assert.match(versions[0], /^[A-Za-z0-9][A-Za-z0-9._-]*$/);
    assert.ok(routes.exclude.includes('/' + file), file + ': not published');
    assert.ok(fs.statSync(path.join(root, file)).isFile(), file);
  }
  return true;
}
module.exports = { versionedMarketAssets };
