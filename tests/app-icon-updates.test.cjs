const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {createHash} = require('node:crypto');
const hash = (file) => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const manifest = JSON.parse(fs.readFileSync('manifest.webmanifest','utf8'));
const html = fs.readFileSync('index.html','utf8');
const routes = JSON.parse(fs.readFileSync('_routes.json','utf8'));
const worker = fs.readFileSync('_worker.js','utf8');
test('Application identity survives icon updates; the icon URLs track the exact image bytes', () => {
  assert.equal(manifest.id, './');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.start_url, './');
  assert.equal(fs.readFileSync('tools/app-icons-source.sha256','utf8').trim(),hash('logo.png'),'Regenerate icons after changing logo.png');
  for (const {src,sizes} of manifest.icons) {
    const match = /^\.\/(icons\/[\w.-]+\.png)\?v=([a-f0-9]{16})$/.exec(src);
    assert.ok(match,src);
    assert.equal(match[2],hash(match[1]).slice(0,16));
    const bytes=fs.readFileSync(match[1]);
    const [w,h]=sizes.split('x').map(Number);
    assert.equal(bytes.readUInt32BE(16),w); assert.equal(bytes.readUInt32BE(20),h);
    assert.ok(routes.exclude.includes('/'+match[1]));
    assert.ok(worker.includes('"/'+match[1]+'"'));
  }
  for (const file of ['icons/icon-192-v3.png','icons/apple-touch-icon-v3.png']) {
    assert.ok(html.includes(`href="./${file}?v=${hash(file).slice(0,16)}"`));
  }
});
test('Windows packages retain update support and never recreate existing release versions', () => {
  const pkg=JSON.parse(fs.readFileSync('desktop/package.json','utf8'));
  const lock=JSON.parse(fs.readFileSync('desktop/package-lock.json','utf8'));
  assert.equal(pkg.version,lock.version);
  assert.equal(pkg.version,lock.packages[''].version);
  assert.equal(pkg.build.appId,'africa.afriflow.desktop');
  assert.equal(pkg.build.nsis.deleteAppDataOnUninstall,false);
  assert.ok(pkg.dependencies['electron-updater']);
  const main=fs.readFileSync('desktop/main.js','utf8');
  assert.match(main,/autoUpdater\.autoDownload = true/);
  assert.match(main,/autoUpdater\.autoInstallOnAppQuit = true/);
  const workflow=fs.readFileSync('.github/workflows/build-apps.yml','utf8').split('  release-windows:')[1];
  assert.match(workflow,/needs: \[windows\]/);
  assert.match(workflow,/github\.ref == 'refs\/heads\/main'/);
  assert.match(workflow,/node --test tests\/\*\.test\.cjs/);
  assert.match(workflow,/openssl dgst -sha512/);
  assert.match(workflow,/refusing to overwrite/);
});
