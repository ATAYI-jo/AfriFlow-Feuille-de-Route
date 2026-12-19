/* Marketplace validée 2026-12-19 — administrateurs d'abord.
   Mangue séchée seule disponible ; autres produits rupture honnête, prix indicatifs.
   SasPay : aperçu seulement, aucun paiement réel, aucune clé. */
(function(){
"use strict";
if(window.__afAdminMarket)return;window.__afAdminMarket=1;
var PRODUCTS=[
 {n:"Mangue séchée — sachet 50 g",o:"Burkina Faso",p:0.53,old:0.76,ok:1,c:"#f7a102",e:"Mangue"},
 {n:"Noix de cajou grillée",o:"Côte d’Ivoire",p:4.90,ok:0,c:"#c98a4b",e:"Cajou"},
 {n:"Beurre de karité pur",o:"Mali",p:6.50,ok:0,c:"#e8dcc0",e:"Karité"},
 {n:"Cacao en poudre",o:"Ghana",p:5.20,ok:0,c:"#6b4226",e:"Cacao"},
 {n:"Café arabica",o:"Éthiopie",p:8.90,ok:0,c:"#4a2c1a",e:"Café"},
 {n:"Miel d’acacia",o:"Sénégal",p:7.40,ok:0,c:"#f2b705",e:"Miel"},
 {n:"Ananas séché",o:"Bénin",p:3.80,ok:0,c:"#ffd23f",e:"Ananas"},
 {n:"Moringa en poudre",o:"Togo",p:4.20,ok:0,c:"#3c9624",e:"Moringa"},
 {n:"Baobab en poudre",o:"Sénégal",p:4.60,ok:0,c:"#d9c7a7",e:"Baobab"},
 {n:"Hibiscus séché (bissap)",o:"Burkina Faso",p:2.90,ok:0,c:"#c2185b",e:"Bissap"},
 {n:"Pagne wax — coupon",o:"Togo",p:14.00,ok:0,c:"#ef6501",e:"Wax"},
 {n:"Panier tissé main",o:"Kenya",p:18.00,ok:0,c:"#b07d4f",e:"Panier"}];
var cart=0,won=false,shown={};
function admin(){return window.USER_ROLE==="admin"}
function el(h){var d=document.createElement("div");d.innerHTML=h;return d.firstElementChild}
function money(v){return v.toFixed(2).replace(".",",")+" €"}
function confetti(host){var c=document.createElement("canvas");c.className="afm-confetti";host.appendChild(c);
 var x=c.getContext("2d");c.width=host.clientWidth;c.height=host.clientHeight;
 var cols=["#308723","#68b91c","#f7a102","#ef6501","#f8c206"],ps=[];
 for(var i=0;i<140;i++)ps.push({x:Math.random()*c.width,y:-20-Math.random()*c.height*.4,w:5+Math.random()*7,h:8+Math.random()*10,vy:2+Math.random()*3,vx:-1.5+Math.random()*3,r:Math.random()*6.28,vr:-.15+Math.random()*.3,col:cols[i%5]});
 var t0=performance.now();(function f(t){x.clearRect(0,0,c.width,c.height);ps.forEach(function(p){p.x+=p.vx;p.y+=p.vy;p.r+=p.vr;x.save();x.translate(p.x,p.y);x.rotate(p.r);x.fillStyle=p.col;x.fillRect(-p.w/2,-p.h/2,p.w,p.h);x.restore()});
  if(t-t0<3200)requestAnimationFrame(f);else c.remove()})(t0)}
function open(){
 if(!admin()||document.querySelector(".afm"))return;
 var night=new Date().getHours()>=19||new Date().getHours()<7;
 var root=el('<section class="afm'+(night?" afm-night":"")+'" role="dialog" aria-label="Marketplace AfriFlow (aperçu administrateur)"></section>');
 var cards=PRODUCTS.map(function(p,i){
  return '<article class="afm-card'+(p.ok?"":" afm-out")+'"><div class="afm-img" style="background:linear-gradient(140deg,'+p.c+',#206e1f)"><span>'+p.e+'</span>'+
  (p.ok?'<b class="afm-badge">−30 %</b>':'<b class="afm-badge afm-badge-out">Rupture de stock</b>')+'</div>'+
  '<h3>'+p.n+'</h3><p class="afm-origin">'+p.o+' · Certifié AfriFlow</p>'+
  '<p class="afm-price">'+money(p.ok&&won?p.p*.7:p.p)+(p.old?' <s>'+money(p.old)+'</s>':'')+(p.ok?"":' <small>prix indicatif</small>')+'</p>'+
  (p.ok?'<button class="afm-add" data-add="'+i+'">Ajouter au panier</button>'
       :'<button class="afm-notify" data-notify="'+i+'">Me prévenir</button>')+'</article>'}).join("");
 root.innerHTML=
 '<div class="afm-ticker">Mangue séchée 0,53 € au lieu de 0,76 € · Du territoire africain vers le monde · Livraison, paiement et retours accompagnés</div>'+
 '<header class="afm-head"><button class="afm-close" aria-label="Fermer la Marketplace">×</button>'+
 '<div class="afm-logo">AfriFlow <span>Marketplace</span></div>'+
 '<input class="afm-search" type="search" placeholder="Rechercher un produit africain…" aria-label="Rechercher">'+
 '<button class="afm-cart">Panier <b class="afm-count">0</b></button></header>'+
 '<div class="afm-frise" aria-hidden="true"></div>'+
 '<div class="afm-hero"><h2>De l’Afrique vers le monde</h2><p>Bienvenue · Akwaba · Karibu · Welcome — aperçu administrateur, catalogue en cours d’ouverture. Seule la mangue séchée est disponible aujourd’hui.</p></div>'+
 '<div class="afm-cats">'+["Fruits séchés","Épicerie","Beauté naturelle","Boissons","Artisanat","Textile wax"].map(function(c){return '<button class="afm-cat">'+c+'</button>'}).join("")+'</div>'+
 '<div class="afm-flash"><strong>Ventes flash</strong><span class="afm-countdown"></span><span class="afm-stock">Mangue séchée : stock limité (exemple d’aperçu)</span></div>'+
 '<main class="afm-grid">'+cards+'</main>'+
 '<section class="afm-trust"><h3>Acheter en confiance</h3><p>Origine et producteur affichés · Paiement mobile money et carte via SasPay (aperçu, aucun paiement réel) · Retours accompagnés · Vendre sur AfriFlow bientôt.</p></section>'+
 '<footer class="afm-foot">AfriFlow — Du territoire africain vers le monde · Aperçu administrateur</footer>'+
 '<button class="afm-gift" aria-label="Offre de bienvenue moins 30 pour cent"><span class="afm-gift-box"></span><b>−30 %</b></button>'+
 '<nav class="afm-bottom"><button>Accueil</button><button>Catégories</button><button class="afm-bottom-cart">Panier <b class="afm-count">0</b></button><button>Favoris</button><button>Compte</button></nav>';
 document.body.appendChild(root);document.body.classList.add("afm-open");
 var cd=root.querySelector(".afm-countdown");
 (function tick(){var n=new Date(),end=new Date(n);end.setHours(24,0,0,0);var s=Math.max(0,Math.floor((end-n)/1000));
  cd.textContent="se termine dans "+String(Math.floor(s/3600)).padStart(2,"0")+":"+String(Math.floor(s%3600/60)).padStart(2,"0")+":"+String(s%60).padStart(2,"0");
  if(document.body.contains(root))setTimeout(tick,1000)})();
 function setCart(){root.querySelectorAll(".afm-count").forEach(function(b){b.textContent=cart})}
 root.querySelector(".afm-close").onclick=function(){root.remove();document.body.classList.remove("afm-open")};
 root.querySelector(".afm-search").addEventListener("input",function(e){var q=e.target.value.toLowerCase();
  root.querySelectorAll(".afm-card").forEach(function(c){c.style.display=c.textContent.toLowerCase().indexOf(q)>-1?"":"none"})});
 root.addEventListener("click",function(e){
  var a=e.target.closest("[data-add]"),n=e.target.closest("[data-notify]");
  if(a){cart++;setCart();a.textContent="Ajouté au panier";setTimeout(function(){a.textContent="Ajouter au panier"},1600)}
  if(n){n.textContent="On vous préviendra";n.disabled=true}
  if(e.target.closest(".afm-cart,.afm-bottom-cart"))checkout(root);
  if(e.target.closest(".afm-gift"))wheel(root,true);
 });
 /* Roue de bienvenue : nouveaux clients, une seule fois, jamais harceler. */
 var seen=false;try{seen=localStorage.getItem("afm_wheel_seen")==="1"}catch(_){}
 if(!seen&&!shown.wheel){shown.wheel=1;setTimeout(function(){if(document.body.contains(root))wheel(root,false)},3000)}
}
function wheel(root,manual){
 if(root.querySelector(".afm-wheel-wrap"))return;
 var w=el('<div class="afm-wheel-wrap"><div class="afm-wheel-box"><button class="afm-x" aria-label="Fermer">×</button>'+
 '<div class="afm-wheel" aria-hidden="true"></div><h3 class="afm-wheel-title">Offre de bienvenue</h3>'+
 '<p class="afm-wheel-txt">La roue tourne pour vous…</p><div class="afm-wheel-product" hidden></div></div></div>');
 root.appendChild(w);
 try{localStorage.setItem("afm_wheel_seen","1")}catch(_){}
 w.querySelector(".afm-x").onclick=function(){w.remove()};
 var disc=w.querySelector(".afm-wheel");disc.classList.add("afm-spinning");
 setTimeout(function(){won=true;confetti(w);
  w.querySelector(".afm-wheel-title").textContent="Félicitations ! Vous avez gagné −30 %";
  w.querySelector(".afm-wheel-txt").textContent="Gain d’exemple de l’aperçu administrateur, sur la mangue séchée.";
  var p=w.querySelector(".afm-wheel-product");p.hidden=false;
  p.innerHTML='<div class="afm-img" style="background:linear-gradient(140deg,#f7a102,#206e1f)"><span>Mangue</span></div>'+
   '<p><strong>Mangue séchée — sachet 50 g</strong><br>'+money(0.53*.7)+' <s>'+money(0.76)+'</s></p>'+
   '<button class="afm-add afm-glow">Ajouter au panier</button> <button class="afm-notify">Non merci</button>';
  p.querySelector(".afm-add").onclick=function(){cart++;root.querySelectorAll(".afm-count").forEach(function(b){b.textContent=cart});w.remove();checkout(root)};
  p.querySelector(".afm-notify").onclick=function(){w.remove()};
 },2600);
}
function checkout(root){
 if(root.querySelector(".afm-pay"))return;
 var total=cart*(won?0.53*.7:0.53),fcfa=Math.round(total*655.957);
 var m=el('<div class="afm-pay"><div class="afm-pay-box"><button class="afm-x" aria-label="Fermer">×</button>'+
 '<h3>Paiement SasPay — aperçu</h3><p class="afm-warn">Aperçu administrateur : aucun paiement réel, aucune clé branchée.</p>'+
 '<p>'+cart+' sachet(s) de mangue séchée'+(won?" · −30 % appliqué":"")+'<br><strong>'+money(total)+'</strong> ≈ '+fcfa.toLocaleString("fr-FR")+' FCFA</p>'+
 '<label>Pays<select class="afm-country"><option>Bénin — MTN MoMo / Moov</option><option>Côte d’Ivoire — Orange Money / Wave</option><option>Sénégal — Wave / Orange Money</option><option>Togo — T-Money / Moov</option><option>Burkina Faso — Orange Money / Moov</option><option>Cameroun — MTN MoMo / Orange Money</option><option>France / international — carte Visa / Mastercard</option></select></label>'+
 '<label>Numéro mobile money<input inputmode="tel" placeholder="+229 …"></label>'+
 '<p class="afm-fees">Frais indicatifs SasPay : mobile money ≈ 1,75 % + 100 FCFA · carte ≈ 5 %.</p>'+
 '<button class="afm-add afm-pay-go">Simuler le paiement</button><p class="afm-pay-done" hidden></p></div></div>');
 root.appendChild(m);
 m.querySelector(".afm-x").onclick=function(){m.remove()};
 m.querySelector(".afm-pay-go").onclick=function(){var d=m.querySelector(".afm-pay-done");d.hidden=false;
  d.textContent="Paiement simulé confirmé — reçu d’exemple, aucun argent n’a bougé.";confetti(m)};
}
document.addEventListener("click",function(e){
 if(!admin())return;
 var t=e.target.closest('[data-id="market"],[data-fdr-view="market"],a[href*="market"]');
 if(t){e.preventDefault();e.stopPropagation();open()}
},true);
window.AfriAdminMarketOpen=open;
})();
