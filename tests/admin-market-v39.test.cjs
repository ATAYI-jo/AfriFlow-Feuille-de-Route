const fs=require("fs"),assert=require("assert");
const js=fs.readFileSync("afriflow-admin-market.js","utf8");
const css=fs.readFileSync("afriflow-admin-market.css","utf8");
const html=fs.readFileSync("index.html","utf8");
let n=0;function ok(c,m){assert(c,m);n++}
ok(js.includes("afm-topnav"),"topnav js");
["Tout le marché","Catégories","Producteurs vérifiés","Dropshipping","Vendre sur AfriFlow","Demander un devis","À propos","Aide","Favoris","Compte","Panier"].forEach(s=>ok(js.includes(s),"nav "+s));
ok(js.includes('querySelectorAll("body>.afm-bottom,.afm .afm-bottom")'),"desktop removes bottom");
ok(css.includes("@media(min-width:701px)")&&css.includes("body>.afm-bottom,.afm .afm-bottom{display:none!important}"),"css desktop no bottom");
ok(css.includes("@media(max-width:700px)")&&css.includes(".afm-topnav,.afm-topnav-info{display:none!important}"),"css mobile no topnav");
ok(css.includes(".afm-topnav{position:sticky;top:0"),"topnav sticky top");
ok(html.includes("market-v39"),"cache v39");
console.log("admin-market-v39",n+"/"+n,"OK");
