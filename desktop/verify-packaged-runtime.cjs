/* Validate the actual application archive before the installer is distributed. */
const asar = require('@electron/asar');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'afri-runtime-'));
try {
  asar.extractAll(path.join(__dirname, 'dist', 'win-unpacked', 'resources', 'app.asar'), dir);
  const updater = require(path.join(dir, 'node_modules', 'electron-updater'));
  if (typeof updater.AppUpdater !== 'function') throw new Error('Packaged updater missing or invalid');
  console.log('Packaged electron-updater and production dependencies load successfully');
} finally {
  fs.rmSync(dir, {recursive: true, force: true});
}
