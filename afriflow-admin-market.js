/* Marketplace validée 2026-12-19 — administrateurs d'abord.
   Mangue séchée seule disponible ; autres produits indisponibles, prix indicatifs.
   SasPay : aperçu seulement, aucun paiement réel, aucune clé. */
(function(){
"use strict";
if(window.__afAdminMarket)return;window.__afAdminMarket=1;
var PRODUCTS=[
 {n:"Mangue séchée — sachet 50 g",o:"Burkina Faso",p:0.53,old:0.76,ok:1,c:"#f7a102",e:"Mangue",img:"mango",cat:"Fruits séchés"},
 {n:"Noix de cajou grillée",o:"Côte d’Ivoire",p:4.90,ok:0,c:"#c98a4b",e:"Cajou",img:"cajou",cat:"Épicerie"},
 {n:"Beurre de karité pur",o:"Mali",p:6.50,ok:0,c:"#e8dcc0",e:"Karité",img:"karite",cat:"Beauté naturelle"},
 {n:"Cacao en poudre",o:"Ghana",p:5.20,ok:0,c:"#6b4226",e:"Cacao",img:"cacao",cat:"Épicerie"},
 {n:"Café arabica",o:"Éthiopie",p:8.90,ok:0,c:"#4a2c1a",e:"Café",img:"cafe",cat:"Boissons"},
 {n:"Miel d’acacia",o:"Sénégal",p:7.40,ok:0,c:"#f2b705",e:"Miel",img:"miel",cat:"Épicerie"},
 {n:"Ananas séché",o:"Bénin",p:3.80,ok:0,c:"#ffd23f",e:"Ananas",img:"ananas",cat:"Fruits séchés"},
 {n:"Moringa en poudre",o:"Togo",p:4.20,ok:0,c:"#3c9624",e:"Moringa",img:"moringa",cat:"Beauté naturelle"},
 {n:"Baobab en poudre",o:"Sénégal",p:4.60,ok:0,c:"#d9c7a7",e:"Baobab",img:"baobab",cat:"Boissons"},
 {n:"Hibiscus séché (bissap)",o:"Burkina Faso",p:2.90,ok:0,c:"#c2185b",e:"Bissap",img:"hibiscus",cat:"Boissons"},
 {n:"Pagne wax — coupon",o:"Togo",p:14.00,ok:0,c:"#ef6501",e:"Wax",img:"wax",cat:"Textile wax"},
 {n:"Panier tissé main",o:"Kenya",p:18.00,ok:0,c:"#b07d4f",e:"Panier",img:"panier",cat:"Artisanat"}];
var cart=0,won=false,shown={};
function afmAnimated(){return window.innerWidth<=700}
function admin(){return window.USER_ROLE==="admin"||document.body.classList.contains("af-admin-v2")||/administrateur/i.test((document.getElementById("editStatusIndicator")||{}).textContent||"")}
function el(h){var d=document.createElement("div");d.innerHTML=h;return d.firstElementChild}
function money(v){return v.toFixed(2).replace(".",",")+" €"}
function confetti(host){var c=document.createElement("canvas");c.className="afm-confetti";host.appendChild(c);
 var x=c.getContext("2d");c.width=host.clientWidth;c.height=host.clientHeight;
 var cols=["#308723","#68b91c","#f7a102","#ef6501","#f8c206"],ps=[];
 for(var i=0;i<140;i++)ps.push({x:Math.random()*c.width,y:-20-Math.random()*c.height*.4,w:5+Math.random()*7,h:8+Math.random()*10,vy:2+Math.random()*3,vx:-1.5+Math.random()*3,r:Math.random()*6.28,vr:-.15+Math.random()*.3,col:cols[i%5]});
 var t0=performance.now();(function f(t){x.clearRect(0,0,c.width,c.height);ps.forEach(function(p){p.x+=p.vx;p.y+=p.vy;p.r+=p.vr;x.save();x.translate(p.x,p.y);x.rotate(p.r);x.fillStyle=p.col;x.fillRect(-p.w/2,-p.h/2,p.w,p.h);x.restore()});
  if(t-t0<3200)requestAnimationFrame(f);else c.remove()})(t0)}
function open(){
 if(!admin())return;var old=document.querySelector(".afm");if(old)old.remove();
 var night=new Date().getHours()>=19||new Date().getHours()<7;
 var root=el('<section class="afm'+(night?" afm-night":"")+'" role="dialog" aria-label="Marketplace AfriFlow (aperçu administrateur)"></section>');
 var cards=PRODUCTS.map(function(p,i){
  return '<article class="afm-card'+(p.ok?"":" afm-out")+'" data-cat="'+p.cat+'" style="animation-delay:'+(i*60)+'ms"><div class="afm-img" style="background:linear-gradient(140deg,'+p.c+',#206e1f)"><img class="afm-photo" data-img="'+p.img+'" alt="'+p.n+'" loading="lazy"><span>'+p.e+'</span>'+
  (p.ok?'<b class="afm-badge afm-badge-available">Disponible</b>':(i%2===1?'<b class="afm-badge afm-badge-out">Rupture de stock</b>':'<b class="afm-badge afm-badge-out afm-badge-unlisted">Indisponible</b>'))+
  (p.img==="mango"?'<div class="afm-mango-views" role="group" aria-label="Cadrages de la mangue séchée"><button type="button" data-afm-mango-view="0" aria-pressed="true">Vue</button><button type="button" data-afm-mango-view="1" aria-pressed="false">Zoom</button><button type="button" data-afm-mango-view="2" aria-pressed="false">Détail</button></div>':"")+'</div>'+
  '<h3>'+p.n+'</h3><p class="afm-origin">'+p.o+' · Certifié AfriFlow</p><p class="afm-ship">'+(p.ok?'Expédié par AfriFlow · Retours accompagnés':'Me prévenir si le produit devient disponible')+'</p>'+
  '<p class="afm-price">'+money(p.ok&&won?p.p*.7:p.p)+(p.old?' <s>'+money(p.old)+'</s>':'')+(p.ok?"":' <small>prix indicatif</small>')+'</p>'+
  (p.ok?'<button class="afm-add" data-add="'+i+'">Ajouter au panier</button>'
       :'<button class="afm-notify" data-notify="'+i+'">Me prévenir</button>')+'</article>'});
 function pack(indices){
  return '<div class="afm-editorial-pack">'+indices.map(function(i){return cards[i]}).join("")+'</div>';
 }
 var editorial='<div class="afm-editorial-row afm-editorial-left">'+cards[0]+pack([1,2,3,4])+cards[5]+'</div>'+
  '<div class="afm-editorial-row afm-editorial-mid">'+cards[6]+pack([7,8,9,10])+cards[11]+'</div>'+
  '<h3 class="afm-editorial-repeat-label">À revoir dans l’aperçu</h3>'+
  '<div class="afm-editorial-row afm-editorial-right afm-editorial-repeat">'+cards[1]+cards[4]+pack([2,3,5,7])+'</div>';
 root.innerHTML=
 '<div class="afm-ticker">Mangue séchée 0,53 € au lieu de 0,76 € · Karité 6,50 € indicatif · Café 8,90 € indicatif · Wax 14,00 € indicatif · Du territoire africain vers le monde · Livraison, paiement et retours accompagnés</div>'+
 '<header class="afm-head"><button class="afm-close" aria-label="Fermer la Marketplace">×</button>'+
 '<div class="afm-logo">AfriFlow <span>Marketplace</span></div>'+
 '<input class="afm-search" type="search" placeholder="Rechercher un produit africain…" aria-label="Rechercher">'+
 '<button class="afm-cart">Panier <b class="afm-count">0</b></button></header>'+
 '<div class="afm-frise" aria-hidden="true"></div>'+
 '<div class="afm-hero"><img class="afm-hero-img" data-img="hero" alt="Produits africains"><div><h2>De l’Afrique vers le monde</h2><p>Aperçu administrateur : statuts de démonstration. Seule la mangue séchée est achetable.</p><button class="afm-add afm-hero-cta">Voir les produits</button> <button class="afm-notify afm-login-open">J’achète / Je vends</button></div></div>'+
 '<aside class="afm-welcome"><img class="afm-mascotte" data-img="mascotte" alt="L’ambassadrice AfriFlow vous accueille"><div><h2 class="afm-welcome-word" lang="fr">Bienvenue</h2><p>Bienvenue sur la Marketplace, où que vous soyez.</p></div><button class="afm-add afm-sell">Vendre sur AfriFlow</button></aside>'+
 '<h3 class="afm-sec">Explorez par catégorie</h3><div class="afm-cats">'+[["Tout le marché","hero"],["Fruits séchés","mango"],["Épicerie","cacao"],["Beauté naturelle","karite"],["Boissons","hibiscus"],["Artisanat","panier"],["Textile wax","wax"]].map(function(c){return '<button class="afm-cat" data-catbtn="'+c[0]+'"><img data-img="'+c[1]+'" alt=""><span>'+c[0]+'</span></button>'}).join("")+'</div>'+
 '<div class="afm-flash"><strong>Ventes flash</strong><span class="afm-countdown"></span><span class="afm-stock">Mangue séchée : stock limité (exemple d’aperçu)</span></div>'+
 '<main class="afm-grid">'+editorial+'</main>'+
 '<section class="afm-alaune"><h3>À la une · Cadeaux</h3><img data-img="cadeau" alt="Paquet cadeau vert aux rubans dorés"><p>Offrir les saveurs et savoir-faire d’Afrique.</p><small>Photo : <a href="https://www.pexels.com/photo/elegant-gift-box-with-green-and-gold-ribbons-31496295/" target="_blank" rel="noopener noreferrer">Grzegorz Lewandowski / Pexels</a></small></section>'+
 '<section class="afm-regards"><h3>Regards d’Afrique · Les richesses de nos pays</h3><div class="afm-regards-grid">'+
 [["benin","Bénin · Patrimoine culturel","https://commons.wikimedia.org/wiki/File:Voodoo_Temple_(Ouidah,_Benin).jpg"],
  ["cacao-pays","Côte d’Ivoire · Cacao","https://commons.wikimedia.org/wiki/File:Cacao_fruit_in_C%C3%B4te_d%27Ivoire_(6).JPG"],
  ["senegal","Sénégal · Île de Gorée","https://commons.wikimedia.org/wiki/File:Island_of_Gor%C3%A9e,_Senegal.jpg"],
  ["kenya","Kenya · Plantations de thé","https://commons.wikimedia.org/wiki/File:Tea_Plantations_Kenya.jpg"]].map(function(r){return '<figure><img data-img="'+r[0]+'" alt="'+r[1]+'" loading="lazy"><figcaption><a href="'+r[2]+'" target="_blank" rel="noopener noreferrer">'+r[1]+'</a></figcaption></figure>'}).join("")+
 '</div><p class="afm-credits">Photos documentaires : auteur et licence sur Wikimedia Commons.</p></section>'+
 '<section class="afm-steps"><h3>Commander, c’est simple</h3><ol><li>Choisissez ou demandez un devis</li><li>Confirmez le total</li><li>Recevez et vérifiez</li></ol></section>'+
 '<section class="afm-trust"><h3>Acheter en confiance</h3><p>Origine et producteur affichés · Paiement mobile money et carte via SasPay (aperçu, aucun paiement réel) · Retours accompagnés · Vendre sur AfriFlow bientôt.</p></section>'+
 '<div class="afm-frise" aria-hidden="true"></div><footer class="afm-foot"><strong>AfriFlow Marketplace</strong><p>Du territoire africain vers le monde · Produits africains vers le monde, origine affichée.</p><nav><a href="#" data-foot>Conditions de vente (à publier)</a> · <a href="#" data-foot>Confidentialité (à publier)</a> · <a href="#" data-foot>Livraison et retours</a> · <a href="#" data-foot>Contact</a> · <a href="#" data-foot>Vendre sur AfriFlow</a></nav><p>Aperçu administrateur — mangue séchée seule disponible, autres produits présentés à titre indicatif.</p></footer>'+
 '<button class="afm-gift" aria-label="Offre de bienvenue moins 30 pour cent"><span class="afm-gift-box"><svg viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="afmPack" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3c9624"/><stop offset="1" stop-color="#17551c"/></linearGradient><linearGradient id="afmRibbon" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd23f"/><stop offset="1" stop-color="#ef6501"/></linearGradient></defs><ellipse cx="50" cy="92" rx="34" ry="5" fill="rgba(0,0,0,.25)"/><path d="M50 26 C34 8 14 14 20 26 C25 36 42 32 50 28 C58 32 75 36 80 26 C86 14 66 8 50 26Z" fill="url(#afmRibbon)" stroke="#c24e00"/><rect x="14" y="34" width="72" height="14" rx="3" fill="url(#afmPack)" stroke="#0f3d14"/><rect x="18" y="48" width="64" height="42" rx="3" fill="url(#afmPack)" stroke="#0f3d14"/><rect x="43" y="34" width="14" height="56" fill="url(#afmRibbon)"/><path d="M18 62h64M18 76h64" stroke="rgba(255,255,255,.18)" stroke-width="3"/><circle cx="50" cy="28" r="6" fill="#f8c206" stroke="#c24e00"/></svg></span><b>−30 %</b></button>'+
 '<nav class="afm-bottom"><button>Accueil</button><button>Catégories</button><button class="afm-bottom-cart">Panier <b class="afm-count">0</b></button><button>Favoris</button><button>Compte</button></nav>';
 document.body.appendChild(root);document.body.classList.add("afm-open");
 root.querySelectorAll("[data-afm-mango-view]").forEach(function(button){
  button.addEventListener("click",function(){
   var group=button.parentElement;
   group.parentElement.dataset.mangoView=button.dataset.afmMangoView;
   group.querySelectorAll("button").forEach(function(other){
    other.setAttribute("aria-pressed",other===button?"true":"false");
   });
  });
 });
 var cd=root.querySelector(".afm-countdown");
 (function tick(){var n=new Date(),end=new Date(n);end.setHours(24,0,0,0);var s=Math.max(0,Math.floor((end-n)/1000));
  cd.textContent="se termine dans "+String(Math.floor(s/3600)).padStart(2,"0")+":"+String(Math.floor(s%3600/60)).padStart(2,"0")+":"+String(s%60).padStart(2,"0");
  if(document.body.contains(root))setTimeout(tick,1000)})();
 function setCart(){document.querySelectorAll(".afm .afm-count,.afm-bottom .afm-count").forEach(function(b){b.textContent=cart})}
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
 if(afmAnimated()&&!seen&&!shown.wheel){shown.wheel=1;setTimeout(function(){if(document.body.contains(root))wheel(root,false)},3000)}
}
function wheel(root,manual){
 if(!afmAnimated())return;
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
  p.querySelector(".afm-add").onclick=function(){cart++;document.querySelectorAll(".afm .afm-count,.afm-bottom .afm-count").forEach(function(b){b.textContent=cart});w.remove();checkout(root)};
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
 if(!t){var b=e.target.closest("#navList .nv,button");if(b&&/marketplace/i.test(b.getAttribute("aria-label")||b.textContent||""))t=b}
 if(t){e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
  try{(window.AfriAdminMarketOpen||open)()}catch(err){var d=document.createElement("div");d.textContent="Nouvelle Marketplace : ouverture impossible, rechargez avec Ctrl+F5.";d.style.cssText="position:fixed;inset:auto 12px 12px;z-index:999999;background:#7a1f1f;color:#fff;padding:14px;border-radius:14px;font:600 15px system-ui";document.body.appendChild(d);setTimeout(function(){d.remove()},6000)}}
},true);
window.AfriAdminMarketOpen=open;
})();
/* v30 — port complet maquette validée : images, salutations, coffre, grattage, rotation. */
(function(){
var GREET=[["fr","Bienvenue"],["en","Welcome"],["pt","Bem-vindo"],["es","Bienvenido"],["ar","أهلاً وسهلاً"],["sw","Karibu"],["de","Willkommen"],["it","Benvenuto"],["nl","Welkom"],["zh","欢迎"],["hi","स्वागत है"],["ja","ようこそ"],["ko","환영합니다"],["ru","Добро пожаловать"],["tr","Hoş geldiniz"],["id","Selamat datang"],["el","Καλώς ήρθατε"],["he","ברוכים הבאים"]];
var SOCIAL=["Aminata à Dakar regarde la mangue séchée (exemple)","Jean à Lyon a ajouté un sachet au panier (exemple)","Fatou à Abidjan suit le beurre de karité (exemple)","Lucas à Bruxelles consulte les paniers tissés (exemple)"];
var lastPromo="",socialI=0;
function loadImg(root){
 function apply(){if(!window.AFM_IMG)return;root.querySelectorAll("[data-img]").forEach(function(im){var v=window.AFM_IMG[im.getAttribute("data-img")];if(v){im.src=v;im.classList.add("afm-loaded")}})}
 if(window.AFM_IMG){apply();return}
 var sc=document.createElement("script");sc.src="./afriflow-admin-market-img.js?v=20261219-market-v34";sc.onload=apply;document.head.appendChild(sc);
}
function greet(root){
 var t=root.querySelector(".afm-welcome-word");if(!t)return;
 if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;
 var idx=0;
 (function step(){if(!t.isConnected)return;var e=GREET[idx],letters=Array.from(e[1]),vis=0,del=false;
  t.lang=e[0];t.dir=(e[0]==="ar"||e[0]==="he")?"rtl":"ltr";
  (function tick(){if(!t.isConnected)return;
   if(!del){vis=Math.min(vis+1,letters.length);t.textContent=letters.slice(0,vis).join("");
    if(vis===letters.length){del=true;setTimeout(tick,1800)}else setTimeout(tick,95)}
   else{vis=Math.max(vis-1,0);t.textContent=letters.slice(0,vis).join("");
    if(vis===0){idx=(idx+1)%GREET.length;setTimeout(step,380)}else setTimeout(tick,60)}})()})();
}
function fly(root,from){
 var cartBtn=root.querySelector(".afm-cart");if(!from||!cartBtn)return;
 var a=from.getBoundingClientRect(),b=cartBtn.getBoundingClientRect();
 var d=document.createElement("div");d.className="afm-fly";d.textContent="Mangue";
 d.style.left=a.left+"px";d.style.top=a.top+"px";document.body.appendChild(d);
 requestAnimationFrame(function(){d.style.transform="translate("+(b.left-a.left)+"px,"+(b.top-a.top)+"px) scale(.25)";d.style.opacity=".2"});
 setTimeout(function(){d.remove();cartBtn.classList.add("afm-bounce");setTimeout(function(){cartBtn.classList.remove("afm-bounce")},500)},750);
}
function confettiMini(host){var ev=new CustomEvent("afm-confetti");host.dispatchEvent(ev)}
function promo(root,kind){
 if(window.innerWidth>700)return;
 if(kind===lastPromo)kind=(kind==="coffre"?"scratch":"coffre");lastPromo=kind;
 if(root.querySelector(".afm-promo"))return;
 var box=document.createElement("div");box.className="afm-promo";
 if(kind==="coffre"){
  box.innerHTML='<div class="afm-promo-box"><button class="afm-x" aria-label="Fermer">×</button><div class="afm-chest" aria-hidden="true"><svg viewBox="0 0 240 190" role="img" aria-label="Coffre au trésor"><defs><linearGradient id="afmWood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a9743c"/><stop offset=".5" stop-color="#7c4f22"/><stop offset="1" stop-color="#5d3a17"/></linearGradient><linearGradient id="afmWoodLid" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c08a4a"/><stop offset="1" stop-color="#7c4f22"/></linearGradient><linearGradient id="afmIron" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a6068"/><stop offset=".5" stop-color="#2e3238"/><stop offset="1" stop-color="#454b53"/></linearGradient><linearGradient id="afmGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe27a"/><stop offset="1" stop-color="#e8a812"/></linearGradient><radialGradient id="afmGlow"><stop offset="0" stop-color="#fff3b0" stop-opacity=".95"/><stop offset="1" stop-color="#fff3b0" stop-opacity="0"/></radialGradient></defs><ellipse cx="120" cy="176" rx="96" ry="10" fill="rgba(0,0,0,.28)"/><g class="afm-chest-glow"><ellipse cx="120" cy="78" rx="92" ry="52" fill="url(#afmGlow)"/></g><g class="afm-coins"><circle cx="82" cy="72" r="11" fill="url(#afmGold)" stroke="#b97e0a"/><circle cx="112" cy="62" r="13" fill="url(#afmGold)" stroke="#b97e0a"/><circle cx="144" cy="70" r="11" fill="url(#afmGold)" stroke="#b97e0a"/><circle cx="166" cy="80" r="9" fill="url(#afmGold)" stroke="#b97e0a"/><circle cx="62" cy="82" r="9" fill="url(#afmGold)" stroke="#b97e0a"/><text x="112" y="68" text-anchor="middle" font-size="13" font-weight="900" fill="#8a5c05">€</text></g><rect x="28" y="86" width="184" height="82" rx="10" fill="url(#afmWood)"/><path d="M28 108h184M28 132h184M28 154h184" stroke="rgba(40,20,5,.45)" stroke-width="3"/><path d="M44 96q30 6 62 0M130 120q34 6 66 0M48 144q40 6 78 0" stroke="rgba(255,220,170,.35)" fill="none" stroke-width="2"/><rect x="28" y="86" width="184" height="14" fill="url(#afmIron)"/><rect x="28" y="154" width="184" height="14" fill="url(#afmIron)"/><rect x="52" y="86" width="16" height="82" fill="url(#afmIron)"/><rect x="172" y="86" width="16" height="82" fill="url(#afmIron)"/><g fill="#cfd6de"><circle cx="60" cy="98" r="3.2"/><circle cx="60" cy="156" r="3.2"/><circle cx="180" cy="98" r="3.2"/><circle cx="180" cy="156" r="3.2"/><circle cx="38" cy="93" r="3"/><circle cx="202" cy="93" r="3"/><circle cx="38" cy="161" r="3"/><circle cx="202" cy="161" r="3"/></g><g class="afm-lid"><path d="M28 88 Q28 30 120 26 Q212 30 212 88 Z" fill="url(#afmWoodLid)"/><path d="M34 66 Q120 44 206 66M44 46 Q120 30 196 46" stroke="rgba(40,20,5,.4)" fill="none" stroke-width="3"/><path d="M52 88 Q54 40 74 30 L88 34 Q70 46 68 88Z" fill="url(#afmIron)"/><path d="M188 88 Q186 40 166 30 L152 34 Q170 46 172 88Z" fill="url(#afmIron)"/><rect x="28" y="78" width="184" height="12" fill="url(#afmIron)"/><g fill="#cfd6de"><circle cx="60" cy="84" r="3"/><circle cx="180" cy="84" r="3"/><circle cx="38" cy="84" r="3"/><circle cx="202" cy="84" r="3"/></g></g><g class="afm-lock"><rect x="102" y="82" width="36" height="42" rx="7" fill="url(#afmGold)" stroke="#9a6a08" stroke-width="2.5"/><circle cx="120" cy="100" r="7" fill="#5d3a17"/><path d="M116 104h8l3 13h-14z" fill="#5d3a17"/></g></svg></div><h3>Coffre surprise</h3><p class="afm-promo-txt">Le coffre tremble…</p><div class="afm-promo-win" hidden><p><strong>Livraison offerte</strong> (gain d’exemple de l’aperçu)</p><img data-img="mango" alt="Mangue séchée"><button class="afm-add afm-glow">Ajouter la mangue au panier</button></div></div>';
 }else{
  box.innerHTML='<div class="afm-promo-box"><button class="afm-x" aria-label="Fermer">×</button><h3>Carte à gratter</h3><p>Grattez avec le doigt ou la souris (exemple).</p><div class="afm-scratch"><div class="afm-scratch-win">−15 %<small>gain d’exemple</small></div><canvas width="300" height="150"></canvas></div><button class="afm-notify afm-promo-no">Non merci</button></div>';
 }
 root.appendChild(box);loadImg(box);
 box.querySelector(".afm-x").onclick=function(){box.remove();setTimeout(function(){if(document.body.contains(root))promo(root,kind==="coffre"?"scratch":"coffre")},25000)};
 if(kind==="coffre"){
  setTimeout(function(){var c=box.querySelector(".afm-chest");if(c)c.classList.add("afm-chest-open");
   box.querySelector(".afm-promo-txt").textContent="Félicitations !";
   var w=box.querySelector(".afm-promo-win");w.hidden=false;loadImg(box);
   w.querySelector(".afm-add").onclick=function(){box.remove();var b=root.querySelector("[data-add]");if(b)b.click()};
  },1800);
 }else{
  var cv=box.querySelector("canvas"),x=cv.getContext("2d");
  x.fillStyle="#9db8a6";x.fillRect(0,0,300,150);x.fillStyle="#173326";x.font="bold 22px system-ui";x.fillText("GRATTER ICI",78,82);
  x.globalCompositeOperation="destination-out";var down=false,cleared=0;
  function pos(e){var r=cv.getBoundingClientRect(),t=e.touches?e.touches[0]:e;return[(t.clientX-r.left)*300/r.width,(t.clientY-r.top)*150/r.height]}
  cv.addEventListener("pointerdown",function(e){down=true;var p=pos(e);x.beginPath();x.arc(p[0],p[1],26,0,7);x.fill();cleared++});
  cv.addEventListener("pointermove",function(e){if(!down)return;var p=pos(e);x.beginPath();x.arc(p[0],p[1],26,0,7);x.fill();if(++cleared>26)cv.style.opacity="0"});
  cv.addEventListener("pointerup",function(){down=false});
  box.querySelector(".afm-promo-no").onclick=function(){box.remove()};
 }
}
function login(root){
 if(root.querySelector(".afm-login"))return;
 var m=document.createElement("div");m.className="afm-login";
 m.innerHTML='<div class="afm-pay-box"><button class="afm-x" aria-label="Fermer">×</button><h3>Bienvenue sur AfriFlow</h3><p class="afm-warn">Aperçu administrateur : aucune connexion réelle ici.</p><div class="afm-login-tabs"><button class="afm-add">J’achète</button><button class="afm-notify">Je vends</button></div><label>E-mail<input type="email" placeholder="vous@exemple.com"></label><label>Mot de passe<input type="password" placeholder="••••••••"></label><button class="afm-add">Se connecter (aperçu)</button><p><a href="#" data-foot>Mot de passe oublié ?</a></p></div>';
 root.appendChild(m);m.querySelector(".afm-x").onclick=function(){m.remove()};
 m.querySelectorAll(".afm-login-tabs button").forEach(function(b){b.onclick=function(){
  m.querySelectorAll(".afm-login-tabs button").forEach(function(o){o.className="afm-notify"});b.className="afm-add"}});
}
var origOpen=window.AfriAdminMarketOpen;
window.AfriAdminMarketOpen=function(){origOpen();
 var root=document.querySelector(".afm");if(!root||root.dataset.v30)return;root.dataset.v30="1";
 loadImg(root);greet(root);root.addEventListener("afm-entry-promo",function(e){promo(root,e.detail||"coffre")});
 var lastY=0,head=root.querySelector(".afm-head");
 root.addEventListener("scroll",function(){var y=root.scrollTop;
  head.classList.toggle("afm-head-hide",y>220&&y>lastY);lastY=y},{passive:true});
 root.addEventListener("click",function(e){
  var cat=e.target.closest("[data-catbtn]");
  if(cat){var c=cat.getAttribute("data-catbtn");
   root.querySelectorAll(".afm-card").forEach(function(card){card.style.display=(c==="Tout le marché"||card.getAttribute("data-cat")===c)?"":"none"});
   root.querySelectorAll("[data-catbtn]").forEach(function(b){b.classList.toggle("afm-cat-on",b===cat)})}
  if(e.target.closest(".afm-hero-cta")){var g=root.querySelector(".afm-grid");if(g)g.scrollIntoView({behavior:"smooth"})}
  if(e.target.closest(".afm-login-open,.afm-sell"))login(root);
  var add=e.target.closest("[data-add]");if(add)fly(root,add);
  if(e.target.closest("[data-foot]"))e.preventDefault();
 });
 /* Notifications sociales exemples, fermables, rotation lente, jamais harceler. */
 setTimeout(function social(){if(window.innerWidth>700||!document.body.contains(root))return;
  var n=document.createElement("div");n.className="afm-social";
  n.innerHTML='<span>'+SOCIAL[socialI++%SOCIAL.length]+'</span><button aria-label="Fermer">×</button>';
  root.appendChild(n);n.querySelector("button").onclick=function(){n.remove()};
  setTimeout(function(){n.remove()},6500);setTimeout(social,45000)},14000);
 /* Relais promo après la roue, une vedette à la fois, chance de répétition infime. */
 setTimeout(function(){if(window.innerWidth<=700&&document.body.contains(root)&&!root.querySelector(".afm-wheel-wrap"))promo(root,"coffre")},35000);
};
})();

/* v31 — remplacement total pour l'admin : l'ancienne Marketplace ne s'affiche plus.
   Données produits en base intactes, seul l'ancien affichage est remplacé. */
(function(){
 function admin(){return window.USER_ROLE==="admin"||document.body.classList.contains("af-admin-v2")||/administrateur/i.test((document.getElementById("editStatusIndicator")||{}).textContent||"")}
 function openNew(){try{window.AfriAdminMarketOpen()}catch(e){}}
 function hideOld(){var v=document.getElementById("market-view");if(v&&admin()){v.style.display="none";v.setAttribute("aria-hidden","true")}}
 /* Intercepter show("market") quel que soit le chemin d'entrée. */
 function wrapShow(){if(typeof window.show!=="function"||window.show.__afm31)return;
  var orig=window.show;var wrapped=function(id,opt){if(id==="market"&&admin()){hideOld();openNew();return}return orig.apply(this,arguments)};
  wrapped.__afm31=1;window.show=wrapped}
 /* Intercepter l'ouverture de l'ancienne Marketplace elle-même. */
 function wrapOld(){if(!window.AfriMarket||typeof window.AfriMarket.open!=="function"||window.AfriMarket.open.__afm31)return;
  var orig=window.AfriMarket.open;var wrapped=function(){if(admin()){hideOld();openNew();return}return orig.apply(this,arguments)};
  wrapped.__afm31=1;window.AfriMarket.open=wrapped}
 wrapShow();wrapOld();
 var tries=0;var iv=setInterval(function(){wrapShow();wrapOld();if(++tries>40)clearInterval(iv)},500);
 /* Si l'ancienne vue est déjà affichée quand l'admin arrive, la remplacer. */
 var replaced=false;
 function check(){if(replaced||!admin())return;var v=document.getElementById("market-view");
  if(v&&v.offsetParent!==null&&v.textContent.trim().length>20){replaced=true;hideOld();openNew()}}
 if(window.MutationObserver){new MutationObserver(check).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:["style","class"]})}
 setTimeout(check,1500);
})();

/* v32 — Ajouter un produit avec photo, depuis la nouvelle Marketplace admin.
   Enregistrement via la fonction existante afriflow-market-admin (upload_original),
   repli local honnête si le serveur refuse. */
(function(){
 function esc(t){return String(t||"").replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
 function money(v){return Number(v||0).toFixed(2).replace(".",",")+" €"}
 function cardHTML(pr){
  return '<article class="afm-card'+(pr.ok?"":" afm-out")+'" data-cat="'+esc(pr.cat)+'"><div class="afm-img" style="background:linear-gradient(140deg,#68b91c,#206e1f)">'+
  (pr.photo?'<img class="afm-photo afm-loaded" src="'+pr.photo+'" alt="'+esc(pr.n)+'">':'<span>'+esc(pr.n)+'</span>')+
  (pr.ok?'<b class="afm-badge">Nouveau</b>':'<b class="afm-badge afm-badge-out">Rupture de stock</b>')+'</div>'+
  '<h3>'+esc(pr.n)+'</h3><p class="afm-origin">'+esc(pr.o||"")+' · Certifié AfriFlow</p>'+
  '<p class="afm-price">'+money(pr.p)+(pr.ok?"":' <small>prix indicatif</small>')+'</p>'+
  (pr.desc?'<p class="afm-desc">'+esc(pr.desc)+'</p>':"")+
  (pr.ok?'<button class="afm-add" data-add="local">Ajouter au panier</button>':'<button class="afm-notify" data-notify="local">Me prévenir</button>')+'</article>'}
 function localProducts(){try{return JSON.parse(localStorage.getItem("afm_local_products")||"[]")}catch(e){return[]}}
 function saveLocal(pr){var a=localProducts();a.unshift(pr);try{localStorage.setItem("afm_local_products",JSON.stringify(a.slice(0,24)))}catch(e){}}
 function inject(root){
  if(root.dataset.v32)return;root.dataset.v32="1";
  var grid=root.querySelector(".afm-grid");
  localProducts().slice().reverse().forEach(function(pr){if(grid)grid.insertAdjacentHTML("afterbegin",cardHTML(pr))});
  var head=root.querySelector(".afm-head");
  var btn=document.createElement("button");btn.className="afm-add-product";btn.type="button";btn.textContent="+ Ajouter un produit";
  if(head)head.appendChild(btn);
  btn.onclick=function(){form(root)};
 }
 function form(root){
  if(root.querySelector(".afm-addform"))return;
  var m=document.createElement("div");m.className="afm-addform";
  m.innerHTML='<div class="afm-pay-box afm-addbox"><button class="afm-x" aria-label="Fermer">×</button>'+
  '<h3>Ajouter un produit</h3><p class="afm-warn">Photo, nom, prix : le produit apparaît tout de suite dans la grille.</p>'+
  '<label>Photo du produit<input type="file" class="afm-f-photo" accept="image/png,image/jpeg,image/webp"></label>'+
  '<div class="afm-f-preview" hidden><img alt="Aperçu de la photo du produit"><label>Zoom<input type="range" class="afm-f-zoom" min="100" max="220" value="100"></label><label>Position verticale<input type="range" class="afm-f-pos" min="0" max="100" value="50"></label></div>'+
  '<label>Nom du produit<input class="afm-f-name" placeholder="Ex. Mangue séchée — sachet 100 g"></label>'+
  '<label>Catégorie<select class="afm-f-cat"><option>Fruits séchés</option><option>Épicerie</option><option>Beauté naturelle</option><option>Boissons</option><option>Artisanat</option><option>Textile wax</option><option>Autre</option></select></label>'+
  '<label>Prix (€)<input class="afm-f-price" type="number" min="0" step="0.01" placeholder="0,53"></label>'+
  '<label>Origine<input class="afm-f-origin" placeholder="Ex. Burkina Faso"></label>'+
  '<label>Stock<select class="afm-f-stock"><option value="1">Disponible</option><option value="0">Rupture de stock</option></select></label>'+
  '<label>Description<textarea class="afm-f-desc" rows="3" placeholder="Origine, producteur, goût, usage…"></textarea></label>'+
  '<button class="afm-add afm-f-go" type="button">Publier le produit</button><p class="afm-f-msg" role="status"></p></div>';
  root.appendChild(m);
  m.querySelector(".afm-x").onclick=function(){m.remove()};
  var photoData="",file=null;
  var input=m.querySelector(".afm-f-photo"),prev=m.querySelector(".afm-f-preview"),img=prev.querySelector("img");
  function applyCrop(){img.style.transform="scale("+m.querySelector(".afm-f-zoom").value/100+")";img.style.objectPosition="50% "+m.querySelector(".afm-f-pos").value+"%"}
  m.querySelector(".afm-f-zoom").oninput=applyCrop;m.querySelector(".afm-f-pos").oninput=applyCrop;
  input.onchange=function(){file=input.files&&input.files[0];if(!file)return;
   var r=new FileReader();r.onload=function(){photoData=String(r.result);img.src=photoData;prev.hidden=false;applyCrop()};r.readAsDataURL(file)};
  function cropped(cb){if(!photoData)return cb("");
   var im=new Image();im.onload=function(){var c=document.createElement("canvas");c.width=c.height=640;var x=c.getContext("2d");
    var z=m.querySelector(".afm-f-zoom").value/100,pos=m.querySelector(".afm-f-pos").value/100;
    var side=Math.min(im.width,im.height)/z,sx=(im.width-side)/2,sy=(im.height-side)*pos;
    x.drawImage(im,sx,sy,side,side,0,0,640,640);cb(c.toDataURL("image/jpeg",.85))};im.src=photoData}
  m.querySelector(".afm-f-go").onclick=function(){
   var msg=m.querySelector(".afm-f-msg");
   var pr={n:m.querySelector(".afm-f-name").value.trim(),cat:m.querySelector(".afm-f-cat").value,
    p:parseFloat(m.querySelector(".afm-f-price").value)||0,o:m.querySelector(".afm-f-origin").value.trim(),
    ok:m.querySelector(".afm-f-stock").value==="1",desc:m.querySelector(".afm-f-desc").value.trim(),photo:""};
   if(!pr.n){msg.textContent="Donnez un nom au produit.";return}
   if(!file){msg.textContent="Choisissez une photo du produit.";return}
   msg.textContent="Enregistrement…";
   cropped(function(data){pr.photo=data;
    function done(text){var grid=root.querySelector(".afm-grid");if(grid)grid.insertAdjacentHTML("afterbegin",cardHTML(pr));
     msg.textContent=text;setTimeout(function(){m.remove();root.scrollTo({top:0,behavior:"smooth"})},1400)}
    var sb=window.__sb;
    if(sb&&sb.functions){sb.functions.invoke("afriflow-market-admin",{body:{action:"upload_original",
      product:{listingType:"product",name:pr.n,category:pr.cat,price:String(pr.p),currency:"EUR",originCountry:pr.o,description:pr.desc},
      data:data.split(",")[1],mime:"image/jpeg"}}).then(function(r){
       if(r.error||(r.data&&r.data.error))throw new Error((r.data&&r.data.error)||r.error.message);
       done("Produit enregistré sur AfriFlow et visible dans la grille.")}).catch(function(e){
       saveLocal(pr);done("Serveur indisponible ("+(e.message||e)+") : produit gardé sur cet appareil et visible dans la grille.")})}
    else{saveLocal(pr);done("Produit gardé sur cet appareil et visible dans la grille.")}
   })};
 }
 var orig=window.AfriAdminMarketOpen;
 window.AfriAdminMarketOpen=function(){orig();var root=document.querySelector(".afm");if(root)inject(root)};
})();

/* v33 — animations visibles dès l'ouverture admin + bouton Rejouer.
   Cause avant : roue mémorisée, promos à 35 s, bandeau statique. */
(function(){
 var seq=0;
 function entry(root,force){
  if(window.innerWidth>700)return;
  if(!root||root.querySelector(".afm-wheel-wrap,.afm-promo"))return;
  var seen=false;try{seen=localStorage.getItem("afm_wheel_seen")==="1"}catch(e){}
  seq++;
  if(force||!seen){
   /* Roue : première visite, ou rejeu admin explicite. */
   var gift=root.querySelector(".afm-gift");if(gift)setTimeout(function(){if(document.body.contains(root))gift.click()},force?350:1200);
  }else{
   /* Roue déjà vue : coffre/grattage en rotation, visible vite, une vedette. */
   var kind=seq%2?"coffre":"scratch";
   setTimeout(function(){
    if(!document.body.contains(root)||root.querySelector(".afm-wheel-wrap,.afm-promo"))return;
    root.dispatchEvent(new CustomEvent("afm-entry-promo",{detail:kind}));
   },1600);
  }
 }
 var orig=window.AfriAdminMarketOpen;
 window.AfriAdminMarketOpen=function(){orig();
  var root=document.querySelector(".afm");if(!root||root.dataset.v33)return;root.dataset.v33="1";
  /* Bandeau défilant : dupliquer le texte pour boucle continue. */
  var tick=root.querySelector(".afm-ticker");
  if(window.innerWidth<=700&&tick&&!tick.querySelector(".afm-ticker-track")){
   var txt=tick.textContent;tick.innerHTML='<span class="afm-ticker-track">'+txt+' &nbsp;·&nbsp; '+txt+' &nbsp;·&nbsp; </span>';}
  /* Bouton admin discret pour tester, sans harceler les futurs clients. */
  var head=root.querySelector(".afm-head");
  if(window.innerWidth<=700&&head&&!head.querySelector(".afm-replay")){
   var b=document.createElement("button");b.className="afm-replay";b.type="button";
   b.textContent="Rejouer les animations";head.appendChild(b);
   b.onclick=function(){try{localStorage.removeItem("afm_wheel_seen")}catch(e){}
    root.querySelectorAll(".afm-wheel-wrap,.afm-promo").forEach(function(x){x.remove()});
    entry(root,true)};}
  entry(root,false);
 };
})();

/* v34 — barre basse 5 entrées icônes modernes, actif pilule claire. */
(function(){
 var ICONS={
  "Accueil":'<svg viewBox="0 0 24 24"><path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/></svg>',
  "Catégories":'<svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></svg>',
  "Panier":'<svg viewBox="0 0 24 24"><path d="M3 4h2l2.4 12.2A2 2 0 0 0 9.4 18h8.9a2 2 0 0 0 2-1.6L22 8H6"/><circle cx="10" cy="21" r="1"/><circle cx="19" cy="21" r="1"/></svg>',
  "Favoris":'<svg viewBox="0 0 24 24"><path d="M12 20.5S3 15 3 8.8A4.8 4.8 0 0 1 12 6a4.8 4.8 0 0 1 9 2.8C21 15 12 20.5 12 20.5z"/></svg>',
  "Compte":'<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 5-6 8-6s6.5 2 8 6"/></svg>'};
 var orig=window.AfriAdminMarketOpen;
 window.AfriAdminMarketOpen=function(){orig();
  var root=document.querySelector(".afm");if(!root||root.dataset.v34)return;root.dataset.v34="1";
  var bar=root.querySelector(".afm-bottom");if(!bar)return;
  bar.querySelectorAll("button").forEach(function(b,i){
   var label=(b.textContent||"").replace(/\d+/g,"").trim();
   var count=b.querySelector(".afm-count");
   b.innerHTML=(ICONS[label]||"")+"<span>"+label+(count?' <b class="afm-count">'+count.textContent+"</b>":"")+"</span>";
   if(i===0)b.classList.add("afm-bottom-active");
   b.onclick=function(){bar.querySelectorAll("button").forEach(function(o){o.classList.remove("afm-bottom-active")});
    b.classList.add("afm-bottom-active");
    if(label==="Accueil")root.scrollTo({top:0,behavior:"smooth"});
    if(label==="Catégories"){var c=root.querySelector(".afm-cats");if(c)c.scrollIntoView({behavior:"smooth"})}
    if(label==="Panier"){var cart=root.querySelector(".afm-cart");if(cart)cart.click()}};
  });
 };
})();

/* v37 — PC naturel, autre univers (Ayikoe 2026-12-19) :
   desktop/tablette >700px : aucune offre surgissante, aucun coffre/roue/grattage,
   pas de cadeau flottant, pas de notifications sociales, marketplace naturelle.
   Mobile <=700px : animations/offres conservées comme validé. */
(function(){
 var orig=window.AfriAdminMarketOpen;
 window.AfriAdminMarketOpen=function(){orig();
  var root=document.querySelector(".afm");if(!root)return;
  if(window.innerWidth>700){
   root.classList.add("afm-calm");
   root.querySelectorAll(".afm-wheel-wrap,.afm-promo,.afm-social,.afm-gift,.afm-replay").forEach(function(x){x.remove()});
  }else{root.classList.remove("afm-calm")}
 };
})();

/* v38 — barre basse en portail body : hors du conteneur défilant .afm,
   donc fixe au viewport, aucun déplacement au défilement ni aux promos.
   Retirée à la fermeture, compteur panier synchronisé, clavier : effacée sur place. */
(function(){
 var orig=window.AfriAdminMarketOpen;
 window.AfriAdminMarketOpen=function(){orig();
  var root=document.querySelector(".afm");if(!root)return;
  document.querySelectorAll("body>.afm-bottom").forEach(function(x){x.remove()});
  var bar=root.querySelector(".afm-bottom");if(!bar)return;
  if(root.classList.contains("afm-night"))bar.classList.add("afm-night");
  bar.setAttribute("aria-label","Navigation Marketplace");
  document.body.appendChild(bar);
  function cleanup(){bar.remove();document.removeEventListener("focusin",onFocus,true);document.removeEventListener("focusout",onBlur,true)}
  function onFocus(e){if(root.contains(e.target)&&/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))bar.classList.add("afm-bottom-kb")}
  function onBlur(e){if(root.contains(e.target))bar.classList.remove("afm-bottom-kb")}
  document.addEventListener("focusin",onFocus,true);
  document.addEventListener("focusout",onBlur,true);
  var close=root.querySelector(".afm-close");
  if(close)close.addEventListener("click",cleanup);
  if(window.MutationObserver){var mo=new MutationObserver(function(){
   if(!document.body.contains(root)){cleanup();mo.disconnect()}});
   mo.observe(document.body,{childList:true});}
 };
})();

/* v39 — PC/web : tout en haut, rien en bas (Ayikoe 2026-12-20).
   Comme Alibaba/AliExpress web : navigation complète en haut
   (Tout le marché, Catégories, Producteurs vérifiés, Dropshipping,
   Vendre, Devis, À propos, Aide, Favoris, Compte, Panier),
   aucune barre horizontale en bas sur desktop.
   Mobile <=700px : barre basse pilule fixe + cadeau flottant conservés. */
(function(){
 var orig=window.AfriAdminMarketOpen;
 window.AfriAdminMarketOpen=function(){orig();
  var root=document.querySelector(".afm");if(!root)return;
  function info(txt){var n=root.querySelector(".afm-topnav-info");
   if(!n){n=document.createElement("div");n.className="afm-topnav-info";
    var nav=root.querySelector(".afm-topnav");if(nav)nav.after(n)}
   n.textContent=txt;n.hidden=false;
   clearTimeout(n._t);n._t=setTimeout(function(){n.hidden=true},6000)}
  function go(sel){var t=root.querySelector(sel);if(t)t.scrollIntoView({behavior:"smooth"})}
  function buildTop(){
   if(root.querySelector(".afm-topnav"))return;
   var nav=document.createElement("nav");nav.className="afm-topnav";
   nav.setAttribute("aria-label","Navigation Marketplace");
   nav.innerHTML=
    '<div class="afm-topnav-main">'+
    '<button data-top="all" class="afm-topnav-active">Tout le marché</button>'+
    '<button data-top="cats">Catégories</button>'+
    '<button data-top="verified">Producteurs vérifiés</button>'+
    '<button data-top="drop">Dropshipping</button>'+
    '<button data-top="sell">Vendre sur AfriFlow</button>'+
    '<button data-top="quote">Demander un devis</button>'+
    '<button data-top="about">À propos</button>'+
    '<button data-top="help">Aide</button>'+
    '<span class="afm-topnav-spacer"></span>'+
    '<button data-top="fav">Favoris</button>'+
    '<button data-top="account">Compte</button>'+
    '<button data-top="cart">Panier <b class="afm-count">0</b></button></div>'+
    '<div class="afm-topnav-sub"><span>Produits africains vers le monde</span>'+
    '<span>Origine et producteur affichés</span><span>Paiement accompagné</span>'+
    '<span>Livraison et retours accompagnés</span></div>';
   var head=root.querySelector(".afm-head");
   if(head)head.after(nav);else root.prepend(nav);
   nav.addEventListener("click",function(e){
    var b=e.target.closest("[data-top]");if(!b)return;
    nav.querySelectorAll("[data-top]").forEach(function(o){o.classList.remove("afm-topnav-active")});
    b.classList.add("afm-topnav-active");
    var k=b.getAttribute("data-top");
    if(k==="all")root.scrollTo({top:0,behavior:"smooth"});
    if(k==="cats")go(".afm-cats");
    if(k==="verified"){go(".afm-trust");info("Producteurs vérifiés : origine et producteur affichés sur chaque produit. Vérification complète en cours de mise en place.")}
    if(k==="drop")info("Dropshipping AfriFlow : bientôt. Les vendeurs validés pourront expédier directement aux clients, avec approbation AfriFlow.");
    if(k==="sell"){var s=root.querySelector(".afm-sell");if(s)s.click();else go(".afm-welcome")}
    if(k==="quote")info("Demander un devis : choisissez un produit ou contactez AfriFlow, le total est confirmé avant paiement.");
    if(k==="about")go(".afm-foot");
    if(k==="help")go(".afm-steps");
    if(k==="fav")info("Favoris : vos produits favoris apparaîtront ici.");
    if(k==="account"){var l=root.querySelector(".afm-login-open");if(l)l.click()}
    if(k==="cart"){var c=root.querySelector(".afm-cart");if(c)c.click()}
   });
  }
  function apply(){
   if(window.innerWidth>700){
    document.querySelectorAll("body>.afm-bottom,.afm .afm-bottom").forEach(function(x){x.remove()});
    buildTop();
   }else{
    var nav=root.querySelector(".afm-topnav");if(nav)nav.remove();
    var inf=root.querySelector(".afm-topnav-info");if(inf)inf.remove();
   }
  }
  apply();
  function onResize(){if(!document.body.contains(root)){window.removeEventListener("resize",onResize);return}apply()}
  window.addEventListener("resize",onResize);
 };
})();
