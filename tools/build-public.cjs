// Build an isolated static site in a new directory. No source tree copy.
const fs = require('node:fs');
const path = require('node:path');
const routes = require('../_routes.json');
require('./version-cached-assets.cjs').verify();
const root = path.join(__dirname,'..');
const output = path.join(root,'dist','pages');
fs.mkdirSync(path.dirname(output),{recursive:true});
fs.mkdirSync(output);
// These exact storefront and QR assets are served by the guarded Pages Worker.
const workerAssets = [
  "/vendor/dicebear-10.7.2/afriflow-avatar.js",
  "/vendor/dicebear-10.7.2/DICEBEAR-LICENSE.txt",
  "/vendor/dicebear-10.7.2/DICEBEAR-NOTICE.txt",
  "/assets/email/afriflow-logo-9c833ba7.png",
  "/assets/afrimail/symbol-e3fb1189a9bbb83c.webp",
  "/assets/afrimail/animation-2fc6edf0743d1ef6.mp4",
  "/assets/afrimail/animation-793b848d7b884804.webm",
  "/assets/afrimail/ribbon-c5a777b27504fd38.mp4",
  "/assets/afrimail/ribbon-18f925cc3f0067f7.webm",
  "/assets/afrimail/ribbon-74970f5604b5d06c.webp",
  "/assets/afrimail/ribbon-symbol-d302ad86ed2e9b07.png",
  "/assets/afrimail/guide-liaison-332ee870b3425b8f.mp4",
  "/modules/admin/shareholder-governance.js",
  "/modules/admin/shareholder-governance.css",
  "/modules/messaging/afrimail.js",
  "/modules/messaging/afrimail.css",
  "/assets/afrimeet/emoji/NOTICE.txt",
  "/assets/afrimeet/emoji/clap-29a4195264af.webp",
  "/assets/afrimeet/emoji/clap-2f6812de6dee.webp",
  "/assets/afrimeet/emoji/hand-22fa6e9a01d5.webp",
  "/assets/afrimeet/emoji/laugh-d9d401ad6a79.webp",
  "/assets/afrimeet/emoji/like-c4ddea0129b2.webp",
  "/assets/afrimeet/emoji/love-9a2c3f277d15.webp",
  "/assets/afrimeet/emoji/party-998ce271c578.webp",
  "/assets/afrimeet/emoji/wow-5904f44149db.webp",
  "/afriflow-simple-glass.js",
  "/afriflow-simple-glass.css",
  "/vendor/af-vision-0.10.18/LICENSE",
  "/vendor/af-vision-0.10.18/NOTICE.txt",
  "/vendor/af-vision-0.10.18/vision_bundle.mjs",
  "/vendor/af-vision-0.10.18/vision_wasm_internal.js",
  "/vendor/af-vision-0.10.18/vision_wasm_internal.wasm",
  "/vendor/simple-liquid-glass/web-component.esm.js",
  "/vendor/simple-liquid-glass/LICENSE",
  "/vendor/simple-liquid-glass/THIRD_PARTY_NOTICES.md",
  "/afriflow-glass-hq.js",
  "/afriflow-glass-hq.css",
  "/vendor/glass-hq/index.js",
  "/vendor/glass-hq/engine-zniq-GV3.js",
  "/vendor/glass-hq/LICENSE",
  "/afriflow-snow.js",
  "/afriflow-pull-refresh.js",
  "/afriflow-eye-history.js",
  "/market-store.css",
  "/assets/storefront/mamie-bf0da77f96923e5b.webm",
  "/assets/storefront/mamie-e1d9937d78cc6bbd.webm",
  "/assets/storefront/mamie-20bb457275ff2016.webm",
  "/assets/storefront/mamie-b2c1c09ddb298a46.webm",
  "/assets/storefront/mamie-26beb0697af3d140.webp",
  "/assets/storefront/mamie-f4851313323fb2b2.webp",
  "/assets/storefront/pagne-1d42983d05fc5fba.svg",
  "/assets/storefront/pagne-60a7d18b75b43958.svg",
  "/assets/storefront/pagne-f17c616ce378f1b1.webp",
  "/assets/storefront/pagne-b0a3d7253c24628c.webp",
  "/assets/storefront/pagne-010a02575755160a.webp",
  "/assets/storefront/pagne-161b087da574f1de.webp",
  "/assets/storefront/pagne-dfb3d0eb0226c9c0.webp",
  "/assets/storefront/pagne-b762e9fdcbe59ef2.webp",
  "/assets/storefront/pagne-9f34a973a909a93d.webp",
  "/assets/storefront/ananas.webp",
  "/assets/storefront/baobab.webp",
  "/assets/storefront/benin.webp",
  "/assets/storefront/cacao-pays.webp",
  "/assets/storefront/cacao.webp",
  "/assets/storefront/cafe.webp",
  "/assets/storefront/cajou.webp",
  "/assets/storefront/dattes.webp",
  "/assets/storefront/hero.webp",
  "/assets/storefront/hibiscus.webp",
  "/assets/storefront/karite.webp",
  "/assets/storefront/kenya.webp",
  "/assets/storefront/mango.webp",
  "/assets/storefront/mascotte.webp",
  "/assets/storefront/miel.webp",
  "/assets/storefront/moringa.webp",
  "/assets/storefront/panier.webp",
  "/assets/storefront/senegal.webp",
  "/assets/storefront/wax.webp",
  "/afriflow-holder-card.css", "/afriflow-holder-card.js", "/afriflow-card-session.js", "/afriflow-perf-rum.js", "/afriflow-intro-mobile-540.mp4"];
for (const item of [...routes.exclude,...workerAssets,'/_headers','/_redirects']) {
  if (['/','/avatar-3d/','/avatar-3d','/verify-certificate','/verifier-carte-membre'].includes(item)) continue;
  if (!/^\/[A-Za-z0-9._/-]+$/.test(item) || item.includes('..')) throw Error(item);
  const input = path.join(root,item);
  if (!fs.statSync(input).isFile() || fs.realpathSync(input) !== input) throw Error(item);
  const target = path.join(output,item);
  fs.mkdirSync(path.dirname(target),{recursive:true});
  fs.copyFileSync(input,target);
}
