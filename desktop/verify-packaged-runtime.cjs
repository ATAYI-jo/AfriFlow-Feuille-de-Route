/* Validate the actual application archive before the installer is distributed. */
const asar = require('@electron/asar');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'afri-runtime-'));
try {
  asar.extractAll(path.join(__dirname, 'dist', 'win-unpacked', 'resources', 'app.asar'), dir);
  for (const name of ['share-indicator-badge.html','share-indicator-badge.js','share-indicator-badge-preload.js','share-indicator.js','share-indicator.html','share-indicator.css','assets/afrimeet-share.svg','share-picker.html','share-picker.js','share-picker.css','share-picker-preload.js','assets/montserrat-400.woff','assets/montserrat-700.woff','assets/icon.ico']) {
    if (!fs.existsSync(path.join(dir,name))) throw new Error('Packaged picker asset missing: '+name);
  }
  const updater = require(path.join(dir, 'node_modules', 'electron-updater'));
  if (typeof updater.AppUpdater !== 'function') throw new Error('Packaged updater missing or invalid');
  console.log('Packaged electron-updater and production dependencies load successfully');
} finally {
  fs.rmSync(dir, {recursive: true, force: true});
}
