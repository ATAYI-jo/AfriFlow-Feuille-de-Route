// Build an isolated static site in a new directory. No source tree copy.
const fs = require('node:fs');
const path = require('node:path');
const routes = require('../_routes.json');
require('./version-cached-assets.cjs').verify();
const root = path.join(__dirname,'..');
const output = path.join(root,'dist','pages');
fs.mkdirSync(path.dirname(output),{recursive:true});
fs.mkdirSync(output);
// Explicit assets served by the guarded Pages Worker (route limit reached).
const workerAssets = ["/afriflow-holder-card.css", "/afriflow-holder-card.js", "/afriflow-card-session.js", "/afriflow-perf-rum.js", "/afriflow-intro-mobile-540.mp4"];
for (const item of [...routes.exclude,...workerAssets,'/_headers','/_redirects']) {
  if (['/','/avatar-3d/','/avatar-3d','/verify-certificate','/verifier-carte-membre'].includes(item)) continue;
  if (!/^\/[A-Za-z0-9._/-]+$/.test(item) || item.includes('..')) throw Error(item);
  const input = path.join(root,item);
  if (!fs.statSync(input).isFile() || fs.realpathSync(input) !== input) throw Error(item);
  const target = path.join(output,item);
  fs.mkdirSync(path.dirname(target),{recursive:true});
  fs.copyFileSync(input,target);
}
