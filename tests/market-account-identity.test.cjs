const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.join(__dirname,'..');
const market=fs.readFileSync(path.join(root,'market.js'),'utf8');
const css=fs.readFileSync(path.join(root,'afriflow-admin-market.css'),'utf8');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
for(const needle of ['accountCardHtml','data-account-name','data-account-email','accountRoleLabel','afm-account-avatar','data-account-orders','Mon panier ("+cartCount()','Mes favoris ("+state.favorites.length','Paiement à la livraison · aucun moyen de paiement enregistré','accountCountryHtml','data-account-country-logo','AfriMarketCountryLogo.mount(host,deviceCountryCode()','deviceCountry','Europe/Paris":"FR','afriflow_profiles','afriflow_member_directory'])assert.ok(market.includes(needle),needle);
assert.ok(!market.includes('Tu es connecté à ton compte AfriFlow.'),'generic signed-in text removed');
for(const bad of ['Utiliser ma localisation','data-account-locate','navigator.geolocation','Localisation de l’appareil','Pays de l’appareil'])assert.ok(!market.includes(bad),bad+' removed');
assert.ok(!/Nationalité/.test(market.slice(market.indexOf('function accountCardHtml'),market.indexOf('function mobileStorePanel'))),'no nationality deduction');
assert.ok(market.includes("esc('AfriFlow '+name)"),'AfriFlow + pays');
for(const needle of ['accountIdentityEmail','AfriProfessionalIdentity?.email()','AfriProfessionalIdentity?.reservation?.()?.address','professional_email,identity_email','data-account-email'])assert.ok(market.includes(needle),needle);
assert.ok(css.includes('.afm-account-country-logo{flex:0 0 auto;width:48px;height:48px'),'silhouette légèrement agrandie');
assert.ok(css.includes('.afm-account-country-logo svg path{stroke-width:2.1}'),'silhouette trait affiné');
for(const needle of ['.afm-account-country{display:flex;flex-direction:column;align-items:center;justify-content:center','.afm-account-rich','.afm-account-actions{display:grid;grid-template-columns:1fr 1fr','.afm-account-avatar{'])assert.ok(css.includes(needle),needle);
for(const f of ['market.js','afriflow-admin-market.css']){
 const v=crypto.createHash('sha256').update(fs.readFileSync(path.join(root,f))).digest('hex').slice(0,16);
 assert.ok(html.includes('./'+f+'?v='+v),f+' cache version');
}
console.log('market-account-identity: ok');
