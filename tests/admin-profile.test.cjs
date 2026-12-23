const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const read = p => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const js = read("afriflow-admin-profile.js");
const css = read("afriflow-admin-profile.css");
const index = read("index.html");

// The exact versioned assets must remain published, but neither may be
// requested before the verified-role loader explicitly activates them.
function assertProfileAssets() {
  const base = new URL("https://example.test/");
  const routes = JSON.parse(read("_routes.json"));
  const slots=[...index.matchAll(/<link\b[^>]*\sid="afAdminProfileAssets"[^>]*>/g)];
  assert.equal(slots.length,1);
  const slot=slots[0][0];
  assert.doesNotMatch(slot,/\s(?:href|src)=/);
  const files=[
    ["afriflow-admin-profile.js","data-profile-src"],
    ["afriflow-admin-profile.css","data-profile-href"]
  ];
  for (const [file,attr] of files) {
    const matches=[...slot.matchAll(new RegExp("\\s"+attr+'="([^"]+)"',"g"))];
    assert.equal(matches.length,1,file);
    const url=new URL(matches[0][1],base);
    assert.equal(url.origin,base.origin);
    assert.equal(url.pathname,"/"+file);
    assert.match(url.searchParams.get("v"),/^[A-Za-z0-9][A-Za-z0-9._-]*$/);
    assert.ok(fs.statSync(path.join(__dirname,"..",file)).isFile());
    assert.ok(routes.exclude.includes("/"+file));
    assert.doesNotMatch(index,new RegExp('<(?:link|script)\\b[^>]*\\s(?:href|src)="[^"]*'+file.replaceAll(".","\\.")+'"'));
  }
  const main=read("afriflow-profile.js");
  assert.match(main,/afriflow:verified-role/);
  assert.match(main,/if\(!allowed\(\)\|\|loaded\)return/);
}

test("Profil administrateur : garde admin stricte, aucun effet non-admin", () => {
  assert.match(js, /window\.USER_ROLE === "admin"/);
  assert.match(js, /classList\.add\("af-admin-v2"\)/);
  assert.match(js, /classList\.remove\("af-admin-v2"/);
  // Tous les styles sont scopés sous body.af-admin-v2
  const unscoped = css.split("\n").filter(l =>
    /^[.#\[]/.test(l.trim()) && !l.includes("af-admin-v2") && !l.trim().startsWith("@"));
  assert.deepEqual(unscoped, []);
});

test("Aucun chiffre d'exemple, registre réel uniquement", () => {
  assert.doesNotMatch(js, /\b120 parts\b|(?<![\d,])2,4 %|Aperçu pour validation|Avec\/Sans/);
  assert.doesNotMatch(js, /\b(?:parts|amount|totalParts|totalAmount)\s*:\s*[1-9]\d*/);
  assert.match(js, /syncRegistry/);
  assert.match(js, /action:\s*"registry"/);
  assert.match(js, /En cours de formalisation/);
});

test("Branchement réversible dans index.html", () => {
  assert.match(index, /afriflow-admin-profile\.css/);
  assert.match(index, /afriflow-admin-profile\.js/);
});

test("Aucun émoji, icônes uniques, ordre du profil", () => {
  assert.doesNotMatch(js, /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
  assert.match(js, /afv-emoji/); // émojis hérités masqués pour l'admin
  assert.match(css, /\.afv-emoji\{display:none/);
  // Refonte fidèle à l'aperçu : carte format carte, layout 232px, rubriques
  assert.match(js, /afv2-cardzone/);
  assert.match(js, /afv2-layout/);
  assert.match(js, /data-afv-sub/);
  assert.match(css, /grid-template-columns:232px/);
  assert.match(css, /max-width:700px/);
  assert.match(css, /aspect-ratio:1\.586/);
  // La feuille admin est chargée en dernier pour ne pas être écrasée
  assert.ok(index.lastIndexOf("afriflow-admin-profile.css") > index.lastIndexOf("afriflow-glass-restore.css"));
  assertProfileAssets();
  // Entrées sans data-id reconnues par libellé, pas d'icône plus répétée
  assert.match(js, /labelIcon/);
  assert.doesNotMatch(js, /ICONS\[id\] \|\| "M12 5v14/);
});

test("Motifs pagne subtils, vrai nom, bouton lisible", () => {
  assert.match(js, /motifHTML/);
  assert.match(css, /\.afv-motif\{/);
  assert.match(css, /\.afv-frise\{/);
  assert.match(js, /select\("first_name,last_name"\)/);
  assert.match(js, /displayName\(\)/);
  assert.match(css, /cardactions button\.primary\{[^}]*color:#fff!important/);
  assertProfileAssets();
});

test("Mini-carte menu : même recto paysage en verre que le profil", () => {
  const mini = js.slice(js.indexOf("function miniCardHTML()"), js.indexOf("var SUBS"));
  const front = js.slice(js.indexOf("function cardFrontHTML()"), js.indexOf("var backInfo"));
  assert.match(mini, /return '<div class="afv2-face afv2-front">' \+ cardFrontHTML\(\) \+ '<\/div>'/);
  assert.match(js, /'<div class="afv2-face afv2-front">' \+ cardFrontHTML\(\)/);
  assert.match(js, /class="afv-mini-match">' \+ miniCardHTML\(\)/);
  assert.doesNotMatch(js, /cardFront\(true\)/);
  assert.match(css, /\.afv-mini-match\{[^}]*aspect-ratio:1\.586/);
  assert.match(css, /\.afv2-card\{[^}]*aspect-ratio:1\.586/);
  assert.match(css, /\.afv2-face\{[^}]*backdrop-filter:blur/);
  assert.match(front, /Administrateur/);
  assert.match(front, /esc\(displayName\(\)\)/);
  assert.match(front, /memberPhotoHTML\(\)/);
  assert.match(front, /esc\(poste \? poste\.poste/);
  assert.doesNotMatch(front, /backFieldsHTML\(|loginId|adminNumber|registry\./);
  assertProfileAssets();
});

test("Bordure pagne tout autour, légèrement en fond (v9)", () => {
  assert.match(css, /\.afv-frise\{inset:0!important/);
  assert.match(css, /top left\/100% max\(4px,1\.15cqw\) no-repeat/);
  assert.match(css, /bottom left\/100% max\(4px,1\.15cqw\) no-repeat/);
  assert.match(css, /top left\/max\(4px,1\.15cqw\) 100% no-repeat/);
  assert.match(css, /top right\/max\(4px,1\.15cqw\) 100% no-repeat/);
  assertProfileAssets();
});

test("Bordure pagne opacité très faible (v10)", () => {
  assert.match(css, /\.afv-frise\{opacity:\.16/);
  assertProfileAssets();
});

test("Carte sans parts ni capital, poste depuis le RGA Dropbox (v11)", () => {
  const card = js.slice(js.indexOf("function miniCardHTML"), js.indexOf("function tilesHTML"));
  assert.doesNotMatch(card, /Capital souscrit|Montant souscrit|Administrateur approuvé/);
  assert.match(card, /Poste/);
  assert.match(js, /LIVE\.postes = d\.postes/);
  assert.doesNotMatch(js, /var POSTES\b/);
  assert.match(js, /function memberPoste/);
  // Les parts restent dans le profil, hors carte
  assert.match(js, /Mes parts/);
  assertProfileAssets();
});

test("Aucun texte coupé sur la carte, nom verso contenu (v12)", () => {
  assert.match(css, /afv2-mc-backfields \.afv2-mc-value\{white-space:normal;overflow-wrap:anywhere/);
  assertProfileAssets();
});

test("Blanc intérieur suit les coins arrondis (v13)", () => {
  assert.match(css, /\.afv2-face\{border-radius:clamp\(20px,5\.2cqw,36px\);\s*clip-path:inset\(0 round clamp/);
  assert.match(css, /\.afv-mini-card3\{border-radius:7cqw;clip-path:inset\(0 round 7cqw\)\}/);
  assertProfileAssets();
});

test("Aucun chevauchement détail poste / slogan (v14)", () => {
  assert.match(css, /\.afv2-mc-foot\{flex:none/);
  assert.match(css, /\.afv2-mc-body\{padding:2cqw 5cqw 0;gap:4cqw;overflow:hidden\}/);
  assert.match(css, /\.afv2-mc-name\.long\{font-size:4\.9cqw\}/);
  assert.match(css, /\.afv2-mc-poste small\{font-size:2\.45cqw/);
  assert.match(css, /\.afv3-foot\{flex:none/);
  assert.match(css, /\.afv3-body\{padding:2\.4cqw 5\.5cqw 0;gap:4cqw;overflow:hidden\}/);
  assertProfileAssets();
});

test("Photo professionnelle carte uniquement, avatar intact (v16)", () => {
  assert.match(js, /Charger votre photo professionnelle/);
  assert.match(js, /data-afv-photo/);
  assert.match(js, /afriflow_admin_card_photo_v1/);
  assert.doesNotMatch(js, /avatar_kind|avatar_value|pf_photo/);
  assert.doesNotMatch(js, /#sideAvatar img"\)[^}]*\.src\s*=/);
  assert.match(js, /stopPropagation/);
  assert.match(css, /\.afv-photo-btn\{[^}]*linear-gradient\(160deg,#eef0ef,#dde1df\)/);
  assert.match(css, /\.afv-photo-label\{/);
  assertProfileAssets();
});

test("Avatar menu visible + rogner photo pro (v17)", () => {
  assert.match(js, /function ensureSideAvatar/);
  assert.match(js, /af-profile-open/);
  assert.match(js, /afv-avatar-fallback/);
  assert.match(css, /#sideAvatar\{display:grid!important/);
  assert.match(js, /Rogner votre photo professionnelle/);
  assert.match(js, /function openCropper/);
  assert.match(js, /data-afv-crop="ok"/);
  assert.match(js, /pointerdown/);
  assert.doesNotMatch(js, /avatar_kind|avatar_value|pf_photo/);
  assertProfileAssets();
});

test("Photo fondue + verso différent du recto (v18)", () => {
  assert.match(css, /mask-image:radial-gradient\(ellipse 88% 88%/);
  assert.match(css, /\.afv-photo-btn\{background:transparent!important;border:0!important/);
  assert.match(js, /function backFieldsHTML/);
  assert.match(js, /afriflow_member_ids/);
  assert.match(js, /Membre depuis/);
  const back = js.slice(js.indexOf("afv2-face afv2-back"), js.indexOf("function tilesHTML"));
  assert.doesNotMatch(back, /Titulaire|Poste/);
  assert.match(back, /ne constitue pas un titre de propriété/);
  assert.match(back, /incessible/);
  assertProfileAssets();
});

test("Aucun cadre ne se touche, gouttières régulières (v19)", () => {
  assert.match(css, /\.afv2-panel\{display:flex;flex-direction:column;gap:18px/);
  assert.match(css, /\.afv2-panel\[hidden\]\{display:none!important\}/);
  assert.match(css, /\.afv2-tiles\{gap:16px\}/);
  assert.match(css, /\.afv2-shell\{display:flex;flex-direction:column;gap:20px\}/);
  assertProfileAssets();
});

test("Photo carte : recadrage local, persistance et synchronisation explicite", () => {
  const apply = js.slice(js.indexOf("function applyCardPhoto("), js.indexOf("function photoBtnHTML("));
  assert.match(apply, /function applyCardPhoto\(dataUrl, cutout, explicitNoCut, fromEditor\)/);
  assert.match(apply, /customPhoto = dataUrl/);
  assert.match(apply, /localStorage\.setItem\(PHOTO_KEY, dataUrl\)/);
  assert.match(apply, /identitySig = "";\s*\n\s*refreshIdentity\(\)/);
  assert.match(apply, /if \(fromEditor\) localCropPending = true/);
  assert.match(apply, /im\.src = activeCardPhoto\(\)/);
  assert.match(apply, /return saved/);
  // A local edit must immediately win over the synced crop, without uploading.
  assert.match(js, /return hasSharedCrop\(\) && !localCropPending \? sharedCrop\.image : customPhoto/);
  assert.doesNotMatch(apply, /writeSharedCrop\(|\.upsert\(|\.fetch\(/);
  assert.match(js, /if \(!box\.isConnected \|\| !isAdmin\(\) \|\| editorOwner !== cropSourceKey\(\)\) return/);
  assert.match(js, /applyCardPhoto\(url, !!cut \|\| retainCut, !wantCut, true\)/);
  assert.match(js, /if \(saved\) storeCropSource\(/);
  assert.match(js, /catch \(err\) \{[^}]*n'a pas pu être appliquée/);
  assert.match(js, /if \(action === "save" \|\| action === "remove"\) writeSharedCrop\(/);
  assertProfileAssets();
});

test("Registre vivant Dropbox : fonction serveur admin, aucun secret client", () => {
  const fn = read("supabase/functions/afriflow-dropbox-admin/index.ts");
  assert.match(fn, /action==="registry"/);
  assert.match(fn, /Règlement Général des Associés/);
  assert.match(fn, /Afriflow_Etat_Financier\.xlsx/);
  assert.match(fn, /afriflow_admins/); // garde admin serveur
  assert.doesNotMatch(js, /DROPBOX_(APP_SECRET|REFRESH_TOKEN)/);
});

test("v22 : photo sans aucun cadre, libellé sans pastille", () => {
  assert.match(css, /v22-photo-sans-cadre/);
  assert.match(css, /\.afv2-mc-photo,body\.af-admin-v2 \.afv3-photo,[\s\S]*?background:transparent!important[\s\S]*?border:0!important;border-radius:0!important;box-shadow:none!important/);
  assert.match(css, /mask-image:radial-gradient\(ellipse 72% 70%/);
  assert.match(css, /\.afv-photo-label\{[\s\S]*?background:transparent!important/);
  assertProfileAssets();
});

test("v23 : remove BG local, jamais d'envoi tiers, repli fondu", () => {
  assert.match(js, /function cutoutPerson/);
  assert.match(js, /@mediapipe\/selfie_segmentation@0\.1\.1675465747/);
  assert.match(js, /blendLightBackground/);
  assert.match(js, /Détourer le personnage/);
  assert.match(js, /Fond clair fondu dans la carte/);
  assert.match(css, /v27-recherche-documents/);
  assertProfileAssets();
});

test("v25 : bords invisibles, ancienne photo detouree automatiquement", () => {
  assert.match(js, /function softenCutout/);
  assert.match(js, /smoothstep\(0\.44, 0\.80/);
  assert.match(js, /function upgradeStoredPhoto/);
  assert.match(js, /customPhotoCutKnown/);
  assert.match(js, /upgradeStoredPhoto\(\);/);
  assert.match(css, /v27-recherche-documents/);
  assert.match(css, /ellipse 60% 58%/);
  assert.match(css, /\.afv-photo-cut img\{[\s\S]*?filter:none!important/);
  assertProfileAssets();
});

test("v28 carré blanc : fondu fond clair garanti, échec ne bloque plus", () => {
  assert.match(js, /blendLightBackground/);
  assert.match(js, /PHOTO_BLEND_KEY/);
  assert.match(js, /data-afv-retry/);
  assert.match(js, /Réessayer le détourage/);
  assert.match(css, /mix-blend-mode:multiply/);
  assert.match(index, /wasm-unsafe-eval/);
  assert.doesNotMatch(js, /setItem\(PHOTO_CUT_KEY, customPhotoCut \? "1" : "0"\)/);
});
