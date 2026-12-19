const fs = require("fs");
const assert = require("assert");
const viewer = fs.readFileSync("afriflow-doc-viewer.js", "utf8");
const css = fs.readFileSync("afriflow-doc-viewer.css", "utf8");
const index = fs.readFileSync("index.html", "utf8");
const cert = fs.readFileSync("supabase/functions/afriflow-certificates/index.ts", "utf8");

// Admin d'abord, aperçu intégré, téléchargement séparé
assert(viewer.includes('window.USER_ROLE === "admin"'));
assert(viewer.includes('closest("#pfProfileView")'));
assert(viewer.includes('disposition: "inline"'));
assert(viewer.includes('"Télécharger"') && viewer.includes('"Fermer ✕"'));
assert(viewer.includes("data-afdv-view") && viewer.includes('"Voir"'));
assert(!viewer.includes("window.open")); // plus de nouvel onglet / repli téléchargement
// Serveur : inline seulement si demandé, attachment par défaut
assert(cert.includes('body.disposition==="inline"?"inline":"attachment"'));
assert(cert.includes('"Content-Type":"application/pdf"'));
// Branchement + responsive
assert(index.includes("afriflow-doc-viewer.js?v=20261219-doc-viewer-v26"));
assert(css.includes("@media(max-width:640px)"));
console.log("doc-viewer: OK");
