const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const read = p => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const js = read("afriflow-admin-profile.js");
const css = read("afriflow-admin-profile.css");
const index = read("index.html");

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
  assert.match(js, /12 parts/);
  assert.match(js, /32,4 %/);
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
  // Participation après les onglets, pas avant
  assert.match(js, /tabs\.insertAdjacentHTML\("afterend"/);
  // Entrées sans data-id reconnues par libellé, pas d'icône plus répétée
  assert.match(js, /labelIcon/);
  assert.doesNotMatch(js, /ICONS\[id\] \|\| "M12 5v14/);
});
