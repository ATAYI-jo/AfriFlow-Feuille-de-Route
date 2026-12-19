const fs=require("fs"),assert=require("assert");
const css=fs.readFileSync("afriflow-admin-market.css","utf8");
const js=fs.readFileSync("afriflow-admin-market.js","utf8");
const html=fs.readFileSync("index.html","utf8");
let n=0;function ok(c,m){assert(c,m);n++}
ok(css.includes("@media(min-width:1024px)")&&css.includes("grid-template-columns:repeat(6,1fr)!important"),"desktop 6 colonnes");
ok(js.includes("afm-topnav")&&js.includes("Producteurs vérifiés")&&js.includes("Dropshipping"),"topnav v39 conservée");
ok(css.includes("body>.afm-bottom,.afm .afm-bottom{display:none!important}"),"desktop rien en bas");
ok(html.includes("market-v40"),"cache v40");
console.log("admin-market-v40",n+"/"+n,"OK");
