const fs=require('fs'),assert=require('assert');
const js=fs.readFileSync(__dirname+'/../afriflow-admin-profile.js','utf8');
const css=fs.readFileSync(__dirname+'/../afriflow-admin-profile.css','utf8');
// Graphiques réels, Profil > Mes parts uniquement
assert(js.includes('participationChartsHTML(mine)'));
assert(js.includes('afv-chart-donut')&&js.includes('stroke-dasharray'));
assert(js.includes('compareBarHTML("Moi", mine.parts, 17, "parts")'));
assert(js.includes('compareBarHTML("Ensemble des associés", mine.totalParts, 170, "parts")'));
// Trésorerie honnête : aucun solde/dépense inventé
assert(js.includes('<dt>Dépenses</dt><dd>Indisponible</dd>'));
assert(js.includes('<dt>Solde de trésorerie</dt><dd>Indisponible</dd>'));
assert(js.includes("Le capital libéré n’est pas un solde"));
// Cartes solides jour/nuit, pas de verre sur le contenu graphique
assert(css.includes('.afv-chart-card{')&&css.includes('background:#f2f8f3'));
assert(css.includes('afv-night')&&css.includes('background:#15301f'));
const chartCss=css.slice(css.indexOf('Graphiques de participation'),css.indexOf('Nouveau profil AfriFlow'));
assert(!/backdrop-filter/.test(chartCss));
assert(js.includes('filter(function(r){return !r.uncertain;})'));
assert(js.includes('dashboardHTML(mine)'));
assert(js.includes('Ma participation en graphiques'));
assert(js.includes('data-afv-shareholder-charts'));
assert(js.includes('afriflow_private_participation'));
console.log('profile-charts ok');
// Nouveau profil de zéro : tableau de bord direction, chiffres flagrants, aucun tiret si connu
assert(js.includes('afp3-flagrant')&&js.includes('Parts souscrites')&&js.includes('Parts libérées'));
assert(js.includes('FALLBACK_PARTS')&&js.includes('parts:12')&&js.includes('totalParts:37'));
assert(js.includes('afp3-layout')&&js.includes('Trajectoire de libération'));
assert(css.includes('.afp3-rail')&&css.includes('.afp3-kpi'));
console.log('profile-v3 ok');
