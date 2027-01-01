/* AfriMail in-app client. Lark user tokens and mailbox mappings remain server-side.
 * Never cache mail bodies, credentials, or attachment data in local/session storage. */
(function(){
"use strict";
var current=null,serial=0;
// Only exact approved HTTPS origins may ask the server about a personal mailbox.
// The server still authorizes each individual mapping; all others keep internal mail.
var LARK_ALLOWED=["https://afriflow.pages.dev","https://afrimail-pilot.afriflow.pages.dev"].includes(location.origin);
var INTRO_IMAGE="/assets/afrimail/ribbon-74970f5604b5d06c.webp",introBlob=null,introFetch=null,introOptInOwner="";
function systemReducedIntro(){return !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;}
function reducedIntro(){return systemReducedIntro()&&introOptInOwner!==owner();}
function preloadIntro(){if(reducedIntro()||!eligible())return Promise.resolve(null);if(introBlob)return Promise.resolve(introBlob);if(!introFetch)introFetch=fetch(INTRO_IMAGE,{cache:"force-cache",credentials:"same-origin"}).then(function(r){if(!r.ok||!r.headers.get("content-type")?.includes("image/webp"))throw Error("intro");return r.blob();}).then(function(b){introBlob=b;return b;}).catch(function(){return null;}).finally(function(){introFetch=null;});return introFetch;}
var folders=[["INBOX","Réception","inbox"],["DRAFT","Brouillons","draft"],["SENT","Envoyés","send"],["FLAGGED","Favoris","star"],["SCHEDULED","Programmés","clock"],["ARCHIVED","Archives","archive"],["SPAM","Indésirables","shield"],["TRASH","Corbeille","trash"],["INTERNAL_URGENT","Urgents","draft"]];
function internalFolder(folder){return folder==="INTERNAL_URGENT";}
function unifiedFolder(folder){return folder==="INBOX"||folder==="SENT";}
function internalAvailable(folder){return unifiedFolder(folder)||internalFolder(folder);}
function sourceKey(r){return r.origin+":"+r.id;}
function mailTime(r){var t=Date.parse(r.date);return Number.isFinite(t)?t:-Infinity;}
function sortRows(rows){return rows.sort(function(a,b){return mailTime(b)-mailTime(a)||sourceKey(a).localeCompare(sourceKey(b));});}


var icons={menu:"M3 6h18M3 12h18M3 18h18",star:"m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-2.9-5.6 2.9 1.1-6.2L3 9.6l6.2-.9L12 3Z",clock:"M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 4v5l3 2",shield:"m12 3 8 3v6c0 4-4 7-8 9-4-2-8-5-8-9V6l8-3Zm0 5v5m0 3h.01",folder:"M3 5h7l2 3h9v12H3V5Z",sun:"M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm0-5v2m0 14v2M3 12h2m14 0h2M5.5 5.5l1.5 1.5m10 10 1.5 1.5M18.5 5.5 17 7M7 17l-1.5 1.5",moon:"M20.2 15.15A8.8 8.8 0 0 1 8.85 3.8 8.9 8.9 0 1 0 20.2 15.15Z",inbox:"M4 4h16l2 10v6H2v-6L4 4ZM2 14h6l2 3h4l2-3h6",draft:"M6 3h9l5 5v13H6V3Zm9 0v5h5M9 12h8M9 16h8",send:"m3 3 19 9-19 9 4-9-4-9Zm4 9h15",archive:"M3 4h18v5H3zM5 9v12h14V9M9 13h6",trash:"M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7",search:"M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm5 12 5 5",refresh:"M20 6v5h-5M20 11a8 8 0 1 0-1 6",filter:"M3 4h18l-7 8v7l-4 2v-9L3 4Z",compose:"M12 5v14M5 12h14",back:"m14 5-7 7 7 7",reply:"m10 5-7 7 7 7M3 12h10a7 7 0 0 1 7 7",forward:"m14 5 7 7-7 7M21 12H11a7 7 0 0 0-7 7",close:"m6 6 12 12M18 6 6 18",history:"M3 12a9 9 0 1 0 3-7M3 4v8h8m1-5v5l3 2"};
function owner(){return String(window.loggedUserEmail||"").trim().toLowerCase()+"|"+String(window.USER_ROLE||"");}
function institutional(){return String(window.loggedUserEmail||"").trim().toLowerCase()==="afriflow.info@gmail.com";}
function eligible(){return !!window.loggedUserEmail&&(window.USER_ROLE==="admin"||(["reader","editor"].includes(window.USER_ROLE)&&window.afriMarketSession?.access_mode==="shareholder_approved"));}
function valid(s){return current===s&&s.generation===serial&&s.owner===owner()&&eligible()&&s.root.isConnected;}
function q(s,selector){return s.root.querySelector(selector);}
function node(tag,text){var n=document.createElement(tag);if(text!=null)n.textContent=String(text);return n;}
function button(text,fn,classes){var b=node("button",text);b.type="button";if(classes)b.className=classes;b.addEventListener("click",fn);return b;}
function icon(name){var n=document.createElementNS("http://www.w3.org/2000/svg","svg");n.setAttribute("viewBox","0 0 24 24");n.setAttribute("aria-hidden","true");n.classList.add("af-mail-icon");var p=document.createElementNS(n.namespaceURI,"path");p.setAttribute("d",icons[name]||"");n.append(p);return n;}
function iconButton(label,name,fn,classes){var b=button(label,fn,classes);b.prepend(icon(name));return b;}
function syncTheme(s){if(!valid(s))return;var mode=window.AfriAppearance?.get?.()||document.documentElement.dataset.theme||"light";q(s,".af-native-mail").classList.toggle("mail-dark",mode==="dark");q(s,".af-native-mail").dataset.theme=mode;document.body.classList.toggle("af-afrimail-dark",mode==="dark");q(s,".af-mail-theme-control").querySelectorAll("[data-mail-theme]").forEach(function(b){b.setAttribute("aria-pressed",String(b.dataset.mailTheme===mode));});}
function text(s,selector,value){var e=q(s,selector);if(e)e.textContent=String(value??"");}
function date(value){try{var v=Number(value)||value;var d=new Date(v);return Number.isNaN(+d)?"":new Intl.DateTimeFormat("fr-FR",{dateStyle:"short",timeStyle:"short"}).format(d);}catch(_){return "";}}
function dateShort(value){try{var d=new Date(Number(value)||value);if(Number.isNaN(+d))return "";var now=new Date();return new Intl.DateTimeFormat("fr-FR",d.toDateString()===now.toDateString()?{hour:"2-digit",minute:"2-digit"}:{day:"numeric",month:"short"}).format(d);}catch(_){return ""}}
function sender(m){var v=String(m?.from||"Expéditeur non indiqué");return v.includes("@")?v.split("@")[0].replace(/[._-]+/g," "):v;}
function safeError(code){return ({quota_exhausted:"Le quota mensuel de messagerie est atteint. Réessayez le mois prochain.",reconnect_required:"Votre session de messagerie a expiré. Reliez à nouveau votre boîte.",unauthorized:"Vous n’avez pas accès à cette boîte.",mapping_mismatch:"Le compte Lark choisi n’est pas celui enregistré pour AfriFlow.",not_connected:"Reliez d’abord votre boîte professionnelle.",disabled:"AfriMail n’est pas encore activé pour votre compte.",rate_limit:"Patientez un instant avant de réessayer.",attachment_unavailable:"Cette pièce jointe ne peut pas être téléchargée pour l’instant.",unsupported_action:"Cette action n’est pas encore disponible.",invalid_recipients:"Vérifiez les adresses des destinataires.",authentication_required:"Reconnectez-vous à AfriFlow.",mfa_required:"Confirmez votre authentification à deux facteurs.",draft_not_found:"Brouillon introuvable.",send_already_attempted:"Cet envoi a déjà été tenté. Consultez vos messages envoyés."})[code]||"Service momentanément indisponible. Réessayez.";
}
async function request(action,payload){
 if(!LARK_ALLOWED)throw Error("disabled");if(institutional())throw Error("unauthorized");
 var sb=window.__sb;if(!sb||!sb.functions)throw Error("disabled");
 var r=await sb.functions.invoke("afrimail",{body:Object.assign({action:action},payload||{})});
 if(r.error){
   var code="";
   try{var data=await r.error.context?.clone?.().json();code=String(data?.code||data?.error||"");}catch(_){}
   throw Error(code||"unavailable");
 }
 if(r.data&&typeof r.data==="object"&&r.data.error)throw Error(String(r.data.code||r.data.error));
 return r.data;
}
function notice(s,message){if(valid(s))text(s,"[data-mail-notice]",message);}

function showStatus(s,info){
 if(!valid(s))return;var status=String(info?.status||"unavailable");
 s.status=status;var hasLark=LARK_ALLOWED&&["connected","needs_connection","reconnect_required"].includes(status);
 if(!hasLark&&!internalAvailable(s.folder))s.folder="INBOX";
 s.hasLark=hasLark;s.folderSeq++;s.providerFolderRows=[];s.folderDiscoveryError=false;renderFolders(s);
 q(s,".af-native-mail").classList.toggle("mail-connected",status==="connected");s.mailbox=String(info?.email||info?.mailbox_email||"");
 var connected=status==="connected";
 q(s,"[data-mail-work]").hidden=false;
 q(s,"[data-mail-start]").hidden=connected||!hasLark;
 q(s,"[data-mail-compose]").hidden=false;
 q(s,"[data-mail-refresh]").hidden=!connected;
 q(s,"[data-mail-disconnect]").hidden=!connected;
 text(s,"[data-mail-account]",connected?s.mailbox:"AfriMail");
 if(!connected){
   var help=status==="needs_connection"?"Reliez votre propre adresse professionnelle Lark pour utiliser AfriMail ici, sans installer d’application.":status==="reconnect_required"?"Votre session Lark a expiré. Reliez à nouveau votre propre boîte.":"Votre boîte professionnelle n’est pas encore activée dans AfriMail. Votre messagerie interne reste disponible.";
   text(s,"[data-mail-help]",help);
   q(s,"[data-mail-connect]").hidden=!["needs_connection","reconnect_required"].includes(status);
   q(s,"[data-mail-auth-link]").hidden=true;
   loadFolder(s,s.folder);
 }else{
   q(s,"[data-mail-auth-link]").hidden=true;
   loadFolder(s,s.folder||"INBOX");loadProviderFolders(s);
 }
 if(s.linkGuide){if(connected)guidePhase(s,"success");else if(s.status==="needs_connection"||s.status==="reconnect_required")guidePhase(s,s.guideReturnCheck?"returned":"retry");else closeLinkGuide(s,false);}s.guideReturnCheck=false;
}
async function refreshStatus(s){
 if(!valid(s))return;
 if(institutional()){showStatus(s,{status:"internal_only"});notice(s,"Compte institutionnel AfriFlow : vos messages internes restent accessibles. Pour les dossiers de la boîte professionnelle personnelle (Indésirables, Corbeille, Archives…), ouvrez AfriMail depuis votre compte nominatif.");return;}
 if(!LARK_ALLOWED){showStatus(s,{status:"internal_only"});notice(s,"Boîte professionnelle indisponible sur cette adresse. Vos messages internes restent accessibles.");return;}notice(s,"Vérification de la boîte professionnelle…");
 try{var info=await request("status");if(valid(s)){showStatus(s,info);notice(s,info?.status==="unavailable"?"Aucune boîte professionnelle n’est actuellement accessible depuis ce compte. Vos messages internes restent accessibles.":"");}}
 catch(e){if(valid(s)){showStatus(s,{status:"unavailable"});notice(s,safeError(e.message)+" Vos messages internes restent accessibles.");}}
}
// Local, neutral tutorial. It never accepts identity data, requests tokens or submits a form.
var linkGuideChapters=[
 ["Activer votre accès Lark","Si votre compte n’est pas encore actif, ouvrez l’invitation envoyée à votre adresse personnelle. Ne créez pas une nouvelle organisation."],
 ["Choisir la connexion par compte","Sur Lark, sélectionnez « Connexion avec compte » pour rester dans le navigateur."],
 ["Saisir votre adresse","Utilisez l’adresse personnelle qui a reçu votre invitation. Si Lark demande un numéro, utilisez celui associé à votre compte."],
 ["Vérifier votre identité","Saisissez le code envoyé par Lark sur votre appareil. Indiquez votre propre nom si demandé. Ne communiquez jamais ce code à AfriFlow."],
 ["Autoriser AfriMail","Vérifiez que le compte et l’organisation AfriFlow sont corrects, puis choisissez « Autoriser » uniquement si vous acceptez."],
 ["Revenir dans AfriMail","Revenez ici et cliquez sur « Vérifier la connexion ». L’activation est confirmée par Lark, pas par ce guide."]
];
// The floating guide observes ONLY AfriFlow controls and our verified server
// status. The external Lark screens are a neutral video, never inspected.
function clearGuideHighlight(s){
 s.root.querySelectorAll(".af-link-guide-highlight").forEach(function(e){e.classList.remove("af-link-guide-highlight");});
}
function closeLinkGuide(s,restore){
 var d=s?.linkGuide;if(!d)return;s.linkGuide=null;s.guideLeft=false;s.guideExternal=false;clearGuideHighlight(s);
 var v=d.querySelector("video");v?.pause();
 if(v&&document.pictureInPictureElement===v)document.exitPictureInPicture?.().catch(function(){});
 else if(v?.webkitPresentationMode==="picture-in-picture")try{v.webkitSetPresentationMode("inline");}catch(_){}
 d.remove();
 if(restore&&valid(s)&&!q(s,"[data-mail-connect]").hidden)q(s,"[data-mail-connect]").focus({preventScroll:true});
}
function guidePhase(s,phase){
 if(!valid(s)||!s.linkGuide)return;var d=s.linkGuide;d.setPhase(phase);clearGuideHighlight(s);
 var selector=({link:"[data-mail-auth-link]",checking:"[data-mail-check]",returned:"[data-mail-check]",retry:"[data-mail-connect]"})[phase];
 var target=selector&&q(s,selector);
 if(target&&!target.hidden){target.classList.add("af-link-guide-highlight");d.keepClear(target);}
}
function openLinkGuide(s,phase){
 if(!valid(s))return;
 if(s.linkGuide){guidePhase(s,phase||"preparing");return;}
 var d=node("aside");d.className="af-mail-link-guide";d.setAttribute("aria-label","Guide flottant AfriMail");s.linkGuide=d;
 d.innerHTML='<header class="af-link-guide-head"><button type="button" class="af-link-guide-move" data-guide-move aria-label="Déplacer le guide" title="Déplacer le guide">⠿</button><strong>Guide AfriMail</strong><button type="button" data-guide-min aria-expanded="true" aria-label="Réduire le guide">−</button><button type="button" data-guide-close aria-label="Fermer le guide">×</button></header><div class="af-link-guide-body"><div data-guide-progress class="af-link-guide-progress" role="status" aria-live="polite"></div><video data-guide-video muted playsinline preload="metadata" aria-label="Démonstration illustrée et sans données personnelles"><source src="/assets/afrimail/guide-liaison-332ee870b3425b8f.mp4" type="video/mp4"></video><h3 data-guide-title></h3><p data-guide-instruction></p><div class="af-link-guide-nav"><button type="button" data-guide-prev aria-label="Étape vidéo précédente">‹</button><button type="button" data-guide-play aria-label="Lire la vidéo">▶</button><button type="button" data-guide-next aria-label="Étape vidéo suivante">›</button><button type="button" data-guide-pip hidden aria-label="Ouvrir en image dans l’image" title="Vidéo par-dessus d’autres applications si le navigateur le permet">PiP</button></div><p data-guide-note class="af-link-guide-note">Démonstration de Lark. Aucune saisie ici.</p></div>';
 var v=d.querySelector("video"),progress=d.querySelector("[data-guide-progress]"),title=d.querySelector("[data-guide-title]"),instruction=d.querySelector("[data-guide-instruction]"),prev=d.querySelector("[data-guide-prev]"),next=d.querySelector("[data-guide-next]"),play=d.querySelector("[data-guide-play]"),pip=d.querySelector("[data-guide-pip]"),body=d.querySelector(".af-link-guide-body"),step=0,mode="",manualVideo=false,pendingSeek=null,drag=null;
 var phases={
  preparing:["1/4 · Préparation","Préparation du lien","Votre boîte va être reliée à Lark.",0],
  link:["2/4 · Ouvrir Lark","Continuez vers Lark","Appuyez sur le lien entouré. La vidéo explique les étapes suivantes.",0],
  external:["3/4 · Autorisation Lark","Suivez la démonstration","Lark est une page séparée. Avancez avec ‹ et › ou lancez la vidéo.",1],
  returned:["4/4 · Retour AfriMail","Vérifiez la connexion","Appuyez sur le bouton entouré. Nous vérifierons votre boîte.",5],
  checking:["4/4 · Vérification","Vérification en cours","Attendez la confirmation de Lark.",5],
  retry:["4/4 · À terminer","La boîte n’est pas encore reliée","Vérifiez votre invitation ou appuyez à nouveau sur Relier ma boîte.",5],
  success:["✓ · Terminé","Boîte reliée","Votre boîte professionnelle est maintenant confirmée.",5]
 };
 function renderChapter(n,force){
   n=Math.max(0,Math.min(linkGuideChapters.length-1,n));if(n===step&&!force)return;step=n;
   if(mode==="external"||manualVideo){title.textContent=linkGuideChapters[step][0];instruction.textContent=linkGuideChapters[step][1];}
   prev.disabled=step===0;next.disabled=step===linkGuideChapters.length-1;
 }
 function seek(n){renderChapter(n,true);v.pause();pendingSeek=step*7+.1;if(v.readyState){try{v.currentTime=pendingSeek;pendingSeek=null;}catch(_){}}}
 function supportPip(){return !!(document.pictureInPictureEnabled&&v.requestPictureInPicture||v.webkitSupportsPresentationMode?.("picture-in-picture"));}
 function playVideo(){v.play().catch(function(){});}
 d.setPhase=function(m){
   if(mode===m)return;mode=m;manualVideo=false;d.dataset.guidePhase=m;var x=phases[m];if(!x)return;
   progress.textContent=x[0];title.textContent=x[1];instruction.textContent=x[2];seek(x[3]);
   if(m==="success"){v.hidden=true;d.querySelector(".af-link-guide-nav").hidden=true;}
   else{v.hidden=false;d.querySelector(".af-link-guide-nav").hidden=false;}
   if(m==="external"&&!systemReducedIntro()&&!navigator.connection?.saveData)playVideo();
 };
 // Keep the guide out of the way of the actual highlighted action.
 d.keepClear=function(target){
   if(!target||!d.isConnected)return;
   var r=target.getBoundingClientRect(),g=d.getBoundingClientRect(),gap=10;
   function overlaps(x,y,w,h){return x<r.right+gap&&x+w>r.left-gap&&y<r.bottom+gap&&y+h>r.top-gap;}
   if(!overlaps(g.left,g.top,g.width,g.height))return;
   var right=Math.max(8,innerWidth-g.width-8),bottom=Math.max(8,innerHeight-g.height-8);
   var candidates=[[right,8],[8,8],[right,bottom],[8,bottom]];
   var pos=candidates.find(function(p){return !overlaps(p[0],p[1],g.width,g.height);});
   if(!pos){
     var above=Math.max(0,r.top-gap-8),below=Math.max(0,innerHeight-r.bottom-gap-8);
     var available=Math.max(above,below);
     // Keep the content scrollable instead of covering the current target.
     if(available<64){body.hidden=true;d.querySelector("[data-guide-min]").setAttribute("aria-expanded","false");d.querySelector("[data-guide-min]").textContent="+";pos=[right,8];}
     else{d.style.maxHeight=available+"px";pos=[right,above>=below?8:r.bottom+gap];}
   }
   d.style.left=pos[0]+"px";d.style.top=pos[1]+"px";d.style.right="auto";
 };
 v.addEventListener("loadedmetadata",function(){if(pendingSeek!=null){try{v.currentTime=pendingSeek;pendingSeek=null;}catch(_){}}pip.hidden=!supportPip();if(!pip.hidden)d.querySelector("[data-guide-note]").textContent="PiP : vidéo flottante externe (si disponible).";});
 v.addEventListener("timeupdate",function(){if(!v.paused)renderChapter(Math.floor(v.currentTime/7));});
 v.addEventListener("seeked",function(){renderChapter(Math.floor(v.currentTime/7));});
 v.addEventListener("play",function(){play.textContent="Ⅱ";play.setAttribute("aria-label","Mettre la vidéo en pause");});
 v.addEventListener("pause",function(){play.textContent="▶";play.setAttribute("aria-label","Lire la vidéo");});
 play.onclick=function(){if(v.paused){manualVideo=true;renderChapter(step,true);playVideo();}else v.pause();};
 prev.onclick=function(){if(mode!=="success"){manualVideo=true;seek(step-1);}};
 next.onclick=function(){if(mode!=="success"){manualVideo=true;seek(step+1);}};
 pip.onclick=async function(){
   try{
    if(document.pictureInPictureElement===v){await document.exitPictureInPicture();return;}
    if(v.webkitPresentationMode==="picture-in-picture"){v.webkitSetPresentationMode("inline");return;}
    if(document.pictureInPictureEnabled&&v.requestPictureInPicture){await v.requestPictureInPicture();}
    else if(v.webkitSupportsPresentationMode?.("picture-in-picture"))v.webkitSetPresentationMode("picture-in-picture");
    else throw Error("unavailable");
    if(v.paused)playVideo();
   }catch(_){d.querySelector("[data-guide-note]").textContent="La fenêtre externe dépend du navigateur. Le cadre AfriFlow reste disponible.";}
 };
 d.querySelector("[data-guide-close]").onclick=function(){closeLinkGuide(s,false);};
 d.querySelector("[data-guide-min]").onclick=function(){body.hidden=!body.hidden;this.textContent=body.hidden?"+":"−";this.setAttribute("aria-expanded",String(!body.hidden));if(body.hidden&&document.pictureInPictureElement!==v&&v.webkitPresentationMode!=="picture-in-picture")v.pause();};
 var mover=d.querySelector("[data-guide-move]");
 mover.addEventListener("pointerdown",function(e){var r=d.getBoundingClientRect();drag={x:e.clientX-r.left,y:e.clientY-r.top};mover.setPointerCapture?.(e.pointerId);});
 mover.addEventListener("pointermove",function(e){if(!drag)return;var r=d.getBoundingClientRect();d.style.left=Math.max(8,Math.min(innerWidth-r.width-8,e.clientX-drag.x))+"px";d.style.top=Math.max(8,Math.min(innerHeight-r.height-8,e.clientY-drag.y))+"px";d.style.right="auto";});
 mover.addEventListener("pointerup",function(){drag=null;});mover.addEventListener("pointercancel",function(){drag=null;});
 mover.addEventListener("keydown",function(e){var delta={ArrowLeft:[-24,0],ArrowRight:[24,0],ArrowUp:[0,-24],ArrowDown:[0,24]}[e.key];if(!delta)return;e.preventDefault();var r=d.getBoundingClientRect();d.style.left=Math.max(8,Math.min(innerWidth-r.width-8,r.left+delta[0]))+"px";d.style.top=Math.max(8,Math.min(innerHeight-r.height-8,r.top+delta[1]))+"px";d.style.right="auto";});
 document.body.append(d);pip.hidden=!supportPip();if(!pip.hidden)d.querySelector("[data-guide-note]").textContent="PiP : vidéo flottante externe (si disponible).";guidePhase(s,phase||"preparing");
}
async function connect(s){
 if(!valid(s))return;
 var b=q(s,"[data-mail-connect]");if(b.disabled)return;openLinkGuide(s,"preparing");b.disabled=true;notice(s,"Préparation de la connexion Lark…");
 try{
   var data=await request("connect");
   if(!valid(s))return;
   var u=new URL(String(data?.authorization_url||""));
   if(u.protocol!=="https:"||u.hostname!=="accounts.larksuite.com"||u.pathname!=="/open-apis/authen/v1/authorize"||u.username||u.password||u.port)throw Error("unavailable");
   var a=q(s,"[data-mail-auth-link]");a.href=u.href;a.hidden=false;a.focus();guidePhase(s,"link");notice(s,"Continuez dans le navigateur Lark, puis revenez ici pour vérifier la connexion. Aucun mot de passe n’est demandé dans AfriFlow.");
 }catch(e){notice(s,safeError(e.message));guidePhase(s,"retry");}finally{if(valid(s))b.disabled=false;}
}
async function disconnect(s){
 if(!valid(s)||!confirm("Délier votre boîte professionnelle d’AfriFlow ? Vos courriers restent dans Lark."))return;
 try{await request("disconnect");if(valid(s)){s.items=[];s.selected=null;showStatus(s,{status:"needs_connection"});notice(s,"Boîte déliée.");}}
 catch(e){notice(s,safeError(e.message));}
}
function closeFolderDrawer(s,restoreFocus){
 var d=q(s,"[data-mail-folder-drawer]"),toggle=q(s,"[data-mail-folder-toggle]");if(!d||!d.open)return;
 d.close();toggle.setAttribute("aria-expanded","false");q(s,"[data-mail-folder-home]").append(q(s,"[data-mail-folders]"));if(restoreFocus&&valid(s))toggle.focus({preventScroll:true});
}
function initializeFolderDrawer(s){
 var d=q(s,"[data-mail-folder-drawer]"),toggle=q(s,"[data-mail-folder-toggle]");toggle.prepend(icon("menu"));q(s,"[data-mail-folder-close]").prepend(icon("close"));
 if(typeof d.showModal!=="function"){q(s,".af-native-mail").classList.add("folder-drawer-fallback");return;}
 toggle.onclick=function(){if(!valid(s)||d.open)return;q(s,"[data-mail-folder-drawer-body]").append(q(s,"[data-mail-folders]"));d.showModal();toggle.setAttribute("aria-expanded","true");(d.querySelector('[aria-pressed="true"]')||q(s,"[data-mail-folder-close]")).focus();};
 q(s,"[data-mail-folder-close]").onclick=function(){closeFolderDrawer(s,true);};
 d.addEventListener("cancel",function(e){e.preventDefault();closeFolderDrawer(s,true);});d.addEventListener("click",function(e){if(e.target===d)closeFolderDrawer(s,true);});
 // The native dialog owns focus and restores the original nav on any close.
 d.addEventListener("close",function(){if(d.open)return;toggle.setAttribute("aria-expanded","false");var nav=q(s,"[data-mail-folders]"),home=q(s,"[data-mail-folder-home]");if(nav&&home&&nav.parentNode!==home)home.append(nav);});
}
function setActiveFolder(s){q(s,"[data-mail-folder-select]").value=s.folder;q(s,"[data-mail-folders]").querySelectorAll("button").forEach(function(b){var selected=b.dataset.folder===s.folder;b.setAttribute("aria-pressed",String(selected));});var label=s.folders.find(function(f){return f[0]===s.folder;})?.[1]||"Réception";text(s,"[data-mail-folder-title]",label);text(s,"[data-mail-folder-current]",label);}
function clearDetails(s){if(!valid(s))return;s.selected=null;var panel=q(s,"[data-mail-reading]");panel.replaceChildren(node("p","Choisissez un courrier pour le lire."));q(s,".af-mail-work").classList.remove("reading-open");}
/* In-app recipient directory: same RLS-backed selector as internal mail.
 * Addresses are held only in this view's closure, never rendered in cards.
 * No contact scopes, Lark lookups, new grants or network avatar requests. */
function directoryText(value){
 var v=String(value||"").trim();return v&&!v.includes("@")?v.slice(0,160):"";
}
function directoryName(m){return directoryText(m.display_name)||directoryText([m.first_name,m.last_name].filter(Boolean).join(" "))||directoryText(m.name)||"Membre AfriFlow";}
function directorySearch(value){return String(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("fr").trim();}
function portraitElement(name,src,cls){
 var avatar=node("span",String(name||"Membre").trim().split(/\s+/).slice(0,2).map(function(v){return v.slice(0,1).toUpperCase();}).join("")||"AF");avatar.className=cls;avatar.setAttribute("aria-hidden","true");
 if(window.AfriAvatar?window.AfriAvatar.isTrustedSource(src):(typeof src==="string"&&src.length<=3000000&&/^data:image\/(?:png|jpe?g|webp);base64,[A-Za-z0-9+/]+={0,2}$/i.test(src))){
   var img=node("img");img.alt="";img.loading="lazy";img.decoding="async";img.referrerPolicy="no-referrer";img.addEventListener("error",function(){img.remove();},{once:true});img.src=src;avatar.append(img);
 }
 return avatar;
}
function directoryAvatar(m){return portraitElement(m.name,m.photo,"af-mail-directory-avatar");}
function senderAddress(m){var x=String(m?.origin==="internal"?m?.sender_address||"":m?.from||"").trim().toLowerCase();return x.length<=254&&/^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(x)?x:"";}
function senderPortrait(s,m,cls){return portraitElement(sender(m),s.portraits.get(senderAddress(m)),cls);}
async function loadSenderPortraits(s){
 if(!valid(s)||s.portraitsLoading||typeof window.AFRI?.listMemberAvatars!=="function")return;
 var ids=Array.from(new Set(s.items.map(senderAddress).filter(a=>a&&!s.portraits.has(a)))).slice(0,100);if(!ids.length)return;
 s.portraitsLoading=true;var loaded=false;try{var rows=await window.AFRI.listMemberAvatars(ids);if(!valid(s))return;ids.forEach(a=>s.portraits.set(a,""));for(var m of rows||[]){var a=String(m.email||"").toLowerCase();if(ids.includes(a))s.portraits.set(a,window.AfriAvatar?.source(m.avatar_kind,m.avatar_value)||"");}loaded=true;displayRows(s);if(s.selected){var old=q(s,".af-mail-reading-card .af-mail-avatar");if(old)old.replaceWith(senderPortrait(s,s.selected,"af-mail-avatar"));}}catch(e){}finally{if(valid(s)){s.portraitsLoading=false;if(loaded)loadSenderPortraits(s);}}
}
function directoryMembers(data,account){
 var seen=new Set(),result=[];
 (Array.isArray(data)?data:[]).slice(0,500).forEach(function(m){
   if(!m)return;var address=String(m.email||"").trim().toLowerCase();
   if(!address||address===account||seen.has(address)||!validRecipients([address]))return;
   var photo=window.AfriAvatar?window.AfriAvatar.source(m.avatar_kind,m.avatar_value):(m.avatar_kind==="photo"&&typeof m.avatar_value==="string"&&m.avatar_value.length<=3000000&&/^data:image\/(?:png|jpe?g|webp);base64,[A-Za-z0-9+/]+={0,2}$/i.test(m.avatar_value)?m.avatar_value:"");
   var professional=String(m.professional_email||"").toLowerCase();if(!/^[a-z0-9]+([.-][a-z0-9]+)*@afriflow[.]cc[.]cd$/.test(professional))professional="";
   seen.add(address);result.push({address:address,name:directoryName(m),photo:photo,professionalEmail:professional});
 });
 return result;
}
function directoryVisible(s){
 var d=s.directory,query=d.all?"":directorySearch(q(s,"[data-mail-search]").value);
 return d.members.filter(function(m){return !query||directorySearch(m.name+" "+(m.professionalEmail||"")).includes(query);});
}
function closeDirectory(s,restoreFocus){
 var d=s?.directory;if(!d)return;
 d.panel.hidden=true;d.multi=false;d.selected.clear();d.all=false;
 var search=q(s,"[data-mail-search]");search.setAttribute("aria-expanded","false");
 if(restoreFocus){d.suppressFocus=true;search.focus({preventScroll:true});d.suppressFocus=false;}
}
function directoryCompose(s,addresses){
 if(!valid(s)||!s.directory||!addresses.length)return;
 if(typeof window.AfriOpenInternalCompose!=="function"){notice(s,"Messagerie interne momentanément indisponible.");return;}
 // Route through the existing composer; it reloads and intersects recipients.
 // Never invoke either a Lark API or a message insert from the directory.
 closeDirectory(s,false);window.AfriOpenInternalCompose(addresses);
}
function directoryDraw(s){
 if(!valid(s)||!s.directory||s.directory.panel.hidden)return;
 var d=s.directory,list=d.list,activeIndex=list.contains(document.activeElement)?document.activeElement.dataset.directoryIndex:null;
 var previousScroll=list.scrollTop;list.replaceChildren();
 d.multiToggle.setAttribute("aria-pressed",String(d.multi));
 d.allToggle.setAttribute("aria-pressed",String(d.all||!q(s,"[data-mail-search]").value.trim()));
 d.bulk.hidden=!d.multi;d.selectedCount.textContent=d.selected.size+" sélectionné"+(d.selected.size>1?"s":"");d.write.disabled=!d.selected.size;
 var rows=directoryVisible(s);
 d.allToggle.disabled=d.loading||!!d.error;d.multiToggle.disabled=d.loading||!!d.error||!d.members.length;
 d.selectAll.disabled=!rows.length;
 d.selectAll.textContent=rows.every(function(m){return d.selected.has(m.address);})?"Tout désélectionner":"Tout sélectionner";
 if(d.loading||d.error){d.message.textContent=d.loading?"Chargement des membres…":"Annuaire momentanément indisponible. Réessayez en rouvrant la recherche.";return;}
 d.message.textContent=rows.length?(rows.length+" membre"+(rows.length>1?"s":"")):"Aucun membre correspondant.";
 rows.forEach(function(m,index){
   var card=button("",function(){
     if(!valid(s)||d.panel.hidden)return;
     if(!d.multi){directoryCompose(s,[m.address]);return;}
     if(d.selected.has(m.address))d.selected.delete(m.address);else d.selected.add(m.address);
     directoryDraw(s);
   },"af-mail-directory-card");
   card.dataset.directoryIndex=String(index);
   card.setAttribute("aria-label",(d.multi?"Sélectionner ":"Écrire à ")+m.name);
   if(d.multi)card.setAttribute("aria-pressed",String(d.selected.has(m.address)));
   var identity=node("span");identity.className="af-mail-directory-identity";identity.append(node("strong",m.name));
   identity.append(node("small",m.professionalEmail||"Membre AfriFlow"));
   var action=node("span",d.multi?(d.selected.has(m.address)?"✓":"○"):"›");action.className="af-mail-directory-action";action.setAttribute("aria-hidden","true");
   card.append(directoryAvatar(m),identity,action);list.append(card);
 });
 list.scrollTop=previousScroll;
 if(activeIndex!==null){var active=list.children[Number(activeIndex)];if(active)active.focus({preventScroll:true});}
}
async function openDirectory(s){
 if(!valid(s)||!s.directory||s.directory.suppressFocus)return;
 var d=s.directory;if(!d.panel.hidden){directoryDraw(s);return;}
 d.panel.hidden=false;var search=q(s,"[data-mail-search]");search.setAttribute("aria-expanded","true");
 if(d.loading){directoryDraw(s);return;}
 // A fresh server-authorized roster is required each time the panel is reopened.
 d.loaded=false;d.members=[];d.selected.clear();d.loading=true;d.error=false;directoryDraw(s);
 try{
   var data=await window.AFRI.listMembers("mail-annuaire");
   if(!valid(s)||s.directory!==d)return;
   d.members=directoryMembers(data,String(window.loggedUserEmail||"").trim().toLowerCase());d.loaded=true;
 }catch(e){if(valid(s)&&s.directory===d)d.error=true;}
 finally{if(valid(s)&&s.directory===d){d.loading=false;directoryDraw(s);}}
}
function initializeDirectory(s){
 var search=q(s,"[data-mail-search]"),panel=node("section");
 panel.id="afMailDirectory";panel.className="af-mail-directory";panel.hidden=true;panel.setAttribute("aria-label","Annuaire des membres");
 search.setAttribute("aria-controls",panel.id);search.setAttribute("aria-expanded","false");
 search.placeholder="Courriers ou membres…";search.setAttribute("aria-label","Rechercher un courrier ou un membre AfriFlow");
 var title=node("h3","Annuaire AfriFlow"),head=node("div");head.className="af-mail-directory-head";head.append(title,iconButton("Fermer","close",function(){closeDirectory(s,true);}));
 var controls=node("div");controls.className="af-mail-directory-controls";
 var allToggle=button("Tous les membres",function(){if(valid(s)){s.directory.all=!s.directory.all;directoryDraw(s);}});
 var multiToggle=button("Sélection multiple",function(){if(valid(s)){s.directory.multi=!s.directory.multi;s.directory.selected.clear();directoryDraw(s);}});
 controls.append(allToggle,multiToggle);
 var message=node("p");message.className="af-mail-directory-message";message.setAttribute("role","status");message.setAttribute("aria-live","polite");
 var list=node("div");list.className="af-mail-directory-list";
 var bulk=node("div");bulk.className="af-mail-directory-bulk";bulk.hidden=true;
 var selectAll=button("Tout sélectionner",function(){
   if(!valid(s)||!s.directory.multi)return;
   var rows=directoryVisible(s),d=s.directory,clear=rows.every(function(m){return d.selected.has(m.address);});
   rows.forEach(function(m){if(clear)d.selected.delete(m.address);else d.selected.add(m.address);});directoryDraw(s);
 });
 var selectedCount=node("small");
 var write=button("Écrire",function(){if(valid(s)&&s.directory.multi)directoryCompose(s,Array.from(s.directory.selected));},"p");
 bulk.append(selectAll,selectedCount,write);panel.append(head,controls,message,list,bulk);
 q(s,"[data-mail-items]").before(panel);
 s.directory={panel:panel,list:list,message:message,allToggle:allToggle,multiToggle:multiToggle,bulk:bulk,selectAll:selectAll,selectedCount:selectedCount,write:write,members:[],selected:new Set(),multi:false,all:false,loading:false,loaded:false,error:false,suppressFocus:false};
 search.addEventListener("focus",function(){openDirectory(s);});
 search.addEventListener("click",function(){openDirectory(s);});
 search.addEventListener("input",function(){s.directory.all=false;openDirectory(s);});
 // Preserve focus and keyboard control without interfering with mail filtering.
 q(s,".af-native-mail").addEventListener("keydown",function(e){
   if(e.key==="Escape"&&!panel.hidden){e.preventDefault();e.stopPropagation();closeDirectory(s,true);}
 });
}
function displayRows(s){
 if(!valid(s))return;
 var list=q(s,"[data-mail-items]");list.replaceChildren();
 var query=q(s,"[data-mail-search]").value.trim().toLocaleLowerCase("fr");
 var items=s.items.filter(function(r){return (!s.unreadOnly||r.unread===true)&&(!query||[r.subject,r.from,r.preview].map(String).join(" ").toLocaleLowerCase("fr").includes(query));});
 if(!items.length){list.append(node("p",query||s.unreadOnly?"Aucun résultat dans les courriers chargés.":s.sources?.some(x=>x.loading)?"Chargement des courriers…":s.sources?.some(x=>x.error)?"Aucun courrier disponible pour le moment.":"Aucun courrier dans ce dossier."));}
 items.forEach(function(r){
   var b=button("",function(){openMessage(s,r);},"af-native-mail-row");b.setAttribute("aria-pressed",String(!!s.selected&&sourceKey(s.selected)===sourceKey(r)));if(r.unread)b.classList.add("unread");
   var left=node("span"),who=node("strong",sender(r)),sub=node("span",r.subject||"(Sans objet)"),preview=node("small",r.preview||"");left.append(who,sub,preview);
   var right=node("span",dateShort(r.date));right.className="af-native-mail-date";
   if(r.has_attachments)right.append(node("small","Pièce jointe"));
   b.append(left,right,senderPortrait(s,r,"af-mail-list-avatar"));list.append(b);
 });
 var more=q(s,"[data-mail-more]"),pending=s.sources?.some(x=>x.loading),retry=s.sources?.some(x=>x.error),next=s.sources?.some(x=>x.next);
 more.hidden=!retry&&!next;more.disabled=!!pending;more.textContent=retry?(next?"Courriers suivants / Réessayer":"Réessayer la source indisponible"):"Courriers suivants";
 var state=q(s,"[data-mail-list-status]");if(state){var notes=(s.sources||[]).filter(x=>x.loading||x.error).map(x=>x.label+" : "+(x.loading?"chargement…":safeError(x.error)));state.textContent=notes.join(" · ");state.hidden=!notes.length;}
}
function folderSources(s,folder){
 var sources=[];function add(origin,folder,label){sources.push({origin:origin,folder:folder,label:label,items:[],next:null,error:null,loading:false,started:false});}
 if(folder==="INBOX"){add("internal","INTERNAL_IN","Messages internes");add("internal","INTERNAL_URGENT","Urgents internes");}
 if(folder==="SENT")add("internal","INTERNAL_OUT","Messages internes envoyés");
 if(internalFolder(folder))add("internal",folder,"Urgents internes");
 if(s.status==="connected"&&!internalFolder(folder))add("lark",folder,"Boîte professionnelle");
 return sources;
}
function rebuildRows(s){var map=new Map();(s.sources||[]).forEach(function(source){source.items.forEach(function(r){map.set(sourceKey(r),r);});});s.items=sortRows(Array.from(map.values()));displayRows(s);loadSenderPortraits(s);}
async function loadFolder(s,folder,more){
 if(!valid(s)||!s.folders.some(function(f){return f[0]===folder;}))return;
 if(more&&(s.folder!==folder||s.sources?.some(x=>x.loading)))return;
 if(!more){closeFolderDrawer(s,true);closeDirectory(s,false);}
 q(s,"[data-mail-start]").hidden=s.status==="connected"||!s.hasLark;
 var seq=++s.listSeq;s.folder=folder;
 if(!more){s.items=[];s.sources=folderSources(s,folder);s.readSeq++;clearDetails(s);q(s,"[data-mail-search]").value="";s.unreadOnly=false;q(s,"[data-mail-unread]").setAttribute("aria-pressed","false");}
 setActiveFolder(s);
 q(s,"[data-mail-compose]").hidden=false;q(s,"[data-mail-refresh]").hidden=false;
 if(!s.sources.length){rebuildRows(s);q(s,"[data-mail-items]").replaceChildren(node("p","Boîte professionnelle non reliée."));return;}
 var jobs=s.sources.filter(x=>!x.started||x.next||x.error);jobs.forEach(x=>{x.loading=true;x.error=null;});rebuildRows(s);
 await Promise.all(jobs.map(async function(source){
   var token=source.next;
   try{
     var data=source.origin==="internal"?await window.AfriInternalHistory.list(source.folder):await request("list",{folder:source.folder,page_token:token||undefined});
     if(!valid(s)||seq!==s.listSeq)return;
     // Origin is assigned from the trusted route, never from the returned record.
     var rows=(Array.isArray(data?.items)?data.items:[]).filter(r=>typeof r?.id==="string"&&r.id.length>0&&r.id.length<512).map(r=>Object.assign({},r,{origin:source.origin}));
     var known=new Map(source.items.map(r=>[r.id,r]));rows.forEach(r=>known.set(r.id,r));source.items=Array.from(known.values());
     var next=source.origin==="lark"&&typeof data?.next_page_token==="string"?data.next_page_token:null;
     source.next=next&&next!==token?next:null;source.started=true;
   }catch(e){if(valid(s)&&seq===s.listSeq)source.error=String(e?.message||"unavailable");}
   finally{if(valid(s)&&seq===s.listSeq){source.loading=false;rebuildRows(s);}}
 }));
}
async function verifiedMessageAddresses(m){
 const map=new Map();
 if(m.origin!=="internal"||typeof window.AFRI?.listProfessionalAddresses!=="function")return map;
 const addresses=[senderAddress(m),...(Array.isArray(m.to)?m.to:[])];
 try{for(const r of await window.AFRI.listProfessionalAddresses(addresses)){
   const address=String(r.email||"").toLowerCase(),professional=String(r.professional_email||"");
   if(addresses.some(a=>String(a||"").toLowerCase()===address)&&/^[a-z0-9]+([.-][a-z0-9]+)*@afriflow[.]cc[.]cd$/.test(professional))map.set(address,professional);
 }}catch{}
 return map;
}
async function openMessage(s,row){
 if(!valid(s)||(row.origin!=="internal"&&s.status!=="connected"))return;closeDirectory(s,false);var seq=++s.readSeq;
 s.selected=row;displayRows(s);
 var panel=q(s,"[data-mail-reading]");panel.replaceChildren(node("p","Chargement du courrier…"));q(s,".af-mail-work").classList.add("reading-open");
 try{
   var m=row.origin==="internal"?await window.AfriInternalHistory.read(row.id):await request("read",{id:row.id,draft:!!row.draft});
   if(!valid(s)||seq!==s.readSeq)return;
   if(!m||typeof m.id!=="string"||m.id!==row.id)throw Error("unavailable");
   m=Object.assign({},m,{origin:row.origin});
   const identities=await verifiedMessageAddresses(m);
   if(!valid(s)||seq!==s.readSeq)return;
   const displayAddress=a=>identities.get(String(a||"").toLowerCase())||a;
   panel.replaceChildren();
   panel.append(iconButton("Retour aux courriers","back",function(){q(s,".af-mail-work").classList.remove("reading-open");},"af-mail-mobile-back"));
   var h=node("h2",m.subject||"(Sans objet)");panel.append(h);
   var card=node("article");card.className="af-mail-reading-card";panel.append(card);
   var meta=node("div");meta.className="af-native-mail-meta";
   var avatar=senderPortrait(s,m,"af-mail-avatar");
   var info=node("div");info.className="af-mail-sender";info.append(node("strong",sender(m)),node("small",identities.get(senderAddress(m))||m.from||""),node("small","À : "+(Array.isArray(m.to)?m.to.map(displayAddress).join(", "):m.to||"")));
   var dt=node("time",date(m.date));dt.className="af-mail-time";meta.append(avatar,info,dt);card.append(meta);
   var body=node("div",m.body_text||"Ce courrier ne contient pas de texte affichable.");body.className="af-native-mail-text";card.append(body);
   if(Array.isArray(m.attachments)&&m.attachments.length){var attachments=node("div");attachments.className="af-native-mail-attachments";attachments.append(node("h3","Pièces jointes"));m.attachments.forEach(function(a){var b=button(String(a.name||"Pièce jointe")+(m.origin==="internal"?" · Télécharger":" · Téléchargement indisponible"),function(){if(m.origin==="internal")window.AfriInternalHistory.download(m.id,a.id).catch(function(e){notice(s,"Pièce jointe indisponible.");});});b.disabled=m.origin!=="internal";attachments.append(b);});card.append(attachments);}
   if(m.attachment_unavailable){var unavailable=node("small","Certaines pièces jointes de ce message ne sont plus disponibles.");unavailable.className="af-mail-origin";card.append(unavailable);}
   var actions=node("div");actions.className="af-mail-reading-actions";card.append(actions);
   if(m.origin==="internal"){actions.hidden=true;
     // Only after the selected message body was mounted, never when listing/counting.
     if(row.unread&&row.id.startsWith("in:")&&window.AfriInternalHistory.markRead)window.AfriInternalHistory.markRead(row.id).then(function(){if(valid(s)&&seq===s.readSeq){row.unread=false;displayRows(s)}}).catch(function(){});
   }
   else if(m.draft)actions.append(button("Envoyer ce brouillon",function(){sendDraft(s,m.id);},"p"));
   else{actions.append(iconButton("Répondre","reply",function(){compose(s,{to:[m.from],subject:/^re:/i.test(m.subject||"")?m.subject:"Re: "+String(m.subject||""),reply_to_id:m.id});}));actions.append(iconButton("Transférer","forward",function(){compose(s,{subject:/^tr:/i.test(m.subject||"")?m.subject:"Tr: "+String(m.subject||""),body:"\n\n---------- Message transféré ----------\nDe : "+String(m.from||"")+"\nDate : "+date(m.date)+"\nObjet : "+String(m.subject||"")+"\n\n"+String(m.body_text||"")});}));}

 }catch(e){if(valid(s)&&seq===s.readSeq){panel.replaceChildren(button("← Retour aux courriers",function(){q(s,".af-mail-work").classList.remove("reading-open");},"af-mail-mobile-back"),node("p",safeError(e.message)));}}
}
async function downloadAttachment(s,id,a){
 if(!valid(s)||typeof a?.id!=="string")return;
 try{
   var data=await request("attachment",{id:id,attachment_id:a.id});
   if(!valid(s))return;
   if(!(data instanceof Blob))throw Error("attachment_unavailable");
   var url=URL.createObjectURL(data),link=node("a");link.href=url;link.download=String(a.name||"piece-jointe").replace(/[\\/:*?"<>|\u0000-\u001f]/g,"_").slice(0,200);document.body.append(link);link.click();link.remove();setTimeout(function(){URL.revokeObjectURL(url);},1000);
 }catch(e){notice(s,safeError(e.message));}
}
function recipients(v){return String(v||"").split(/[;,]/).map(function(x){return x.trim();}).filter(Boolean);}
function validRecipients(list){return list.length<=50&&list.every(function(e){return /^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/.test(e)&&e.length<=254;});}
// One entry point: only the authorized directory can select members. An explicitly
// typed external address cannot be combined with selected member recipients.
function chooseRecipients(s){
 if(!valid(s))return;
 closeDirectory(s,false);closeComposer(s);
 var d=node("dialog");d.className="af-native-mail-compose af-mail-recipient-dialog";d.setAttribute("aria-labelledby","afMailRecipientTitle");
 d.innerHTML='<header class="af-mail-composer-head"><h2 id="afMailRecipientTitle">Nouveau message</h2><button type="button" data-r-close aria-label="Fermer">×</button></header><div class="af-mail-recipient-content"><label class="af-mail-recipient-field">Rechercher un destinataire<input data-r-search type="search" placeholder="Nom du membre" autocomplete="off"></label><p data-r-directory-status role="status">Chargement de l’annuaire…</p><div data-r-list class="af-mail-recipient-list" aria-label="Destinataires de l’annuaire"></div><p data-r-count class="af-mail-recipient-count" aria-live="polite">0 sélectionné</p><label class="af-mail-recipient-field">Ou adresse e-mail externe<input data-r-external type="text" inputmode="email" autocomplete="off" placeholder="prenom.nom@exemple.com"></label><p data-r-account-help class="af-mail-recipient-help"></p><p data-r-error role="alert"></p></div><div class="af-mail-compose-actions"><button type="button" class="p" data-r-continue disabled>Continuer</button></div>';
 s.composer=d;document.body.append(d);d.showModal();
 var search=d.querySelector("[data-r-search]"),external=d.querySelector("[data-r-external]"),list=d.querySelector("[data-r-list]"),status=d.querySelector("[data-r-directory-status]"),count=d.querySelector("[data-r-count]"),error=d.querySelector("[data-r-error]"),next=d.querySelector("[data-r-continue]");
 var selected=new Set(),members=[],loaded=false;
 function live(){return valid(s)&&s.composer===d&&d.isConnected;}
 function render(){
   if(!live())return;list.replaceChildren();var query=directorySearch(search.value);
   members.filter(m=>!query||directorySearch(m.name+" "+(m.professionalEmail||"")).includes(query)).forEach(function(m){
     var card=button("",function(){if(!live())return;if(selected.has(m.address))selected.delete(m.address);else selected.add(m.address);error.textContent="";render();},"af-mail-recipient-member");
     card.setAttribute("aria-pressed",String(selected.has(m.address)));card.setAttribute("aria-label","Sélectionner "+m.name);
     card.append(directoryAvatar(m),node("strong",m.name+(m.professionalEmail?" · "+m.professionalEmail:"")),node("span",selected.has(m.address)?"✓":"○"));list.append(card);
   });count.textContent=selected.size+" sélectionné"+(selected.size>1?"s":"");
   next.disabled=!loaded||(!selected.size&&!external.value.trim());
 }
 function help(){var linked=s.status==="connected";external.disabled=!linked;d.querySelector("[data-r-account-help]").textContent=linked?"Pour plusieurs adresses, séparez-les par une virgule. Sélectionnez les membres dans l’annuaire.":"Les destinataires externes nécessitent une boîte professionnelle reliée. Vous pouvez écrire aux membres de l’annuaire.";}
 function failure(message){if(live())error.textContent=message;}
 d.querySelector("[data-r-close]").onclick=function(){closeComposer(s);};d.addEventListener("cancel",function(e){e.preventDefault();closeComposer(s);});
 search.oninput=render;external.oninput=function(){error.textContent="";render();};help();
 next.onclick=function(){
   if(!live()||!loaded)return;var addresses=Array.from(selected),outside=recipients(external.value);
   if(addresses.length&&outside.length){failure("Choisissez des membres ou des adresses externes, pas les deux dans le même message.");return;}
   if(addresses.length){if(typeof window.AfriOpenInternalCompose!=="function"){failure("Rédaction momentanément indisponible.");return;}closeComposer(s);window.AfriOpenInternalCompose(addresses);return;}
   if(s.status!=="connected"){failure("Reliez votre boîte professionnelle pour écrire à une adresse externe.");return;}
   if(!outside.length||!validRecipients(outside)){failure("Vérifiez les adresses des destinataires.");return;}
   var memberAddresses=new Set(members.map(m=>m.address));if(outside.some(a=>memberAddresses.has(a.toLowerCase()))){failure("Pour écrire à un membre, sélectionnez-le dans l’annuaire.");return;}
   closeComposer(s);compose(s,{to:outside,recipientRoute:"external"});
 };
 // Always reload at selection time: no permission or identity cached across accounts.
 Promise.resolve().then(()=>{if(!live())return [];return window.AFRI.listMembers("mail-annuaire");}).then(function(data){
   if(!live())return;members=directoryMembers(data,String(window.loggedUserEmail||"").trim().toLowerCase());loaded=true;status.textContent=members.length?"Choisissez un ou plusieurs membres.":"Aucun membre trouvé.";render();
 }).catch(function(){if(live()){status.textContent="Annuaire momentanément indisponible. Fermez puis réessayez.";next.disabled=true;}});
}
function compose(s,initial){
 if(!valid(s)||s.status!=="connected")return;initial=initial||{};
 closeComposer(s);
 var d=node("dialog");d.className="af-native-mail-compose";d.setAttribute("aria-labelledby","afNativeMailComposeTitle");
 // Only static strings are inserted as markup; all email fields are assigned as values/text.
 d.innerHTML='<header class="af-mail-composer-head"><h2 id="afNativeMailComposeTitle">Nouveau message</h2><button type="button" data-c-close aria-label="Fermer">×</button></header><form><label>De<input data-c-from readonly></label><label>À<input data-c-to placeholder="prenom.nom@exemple.com" required></label><label>Cc<input data-c-cc placeholder="Facultatif"></label><label>Objet<input data-c-subject maxlength="200"></label><label class="af-mail-compose-body"><span class="af-mail-sr">Message</span><textarea data-c-body rows="10" placeholder="Écrivez votre message…"></textarea></label><p data-c-status role="status"></p><div class="af-mail-compose-actions"><button type="submit" class="p">Envoyer</button><button type="button" data-c-draft>Enregistrer le brouillon</button><span>Texte simple</span></div></form>';
 s.composer=d;document.body.append(d);
 d.querySelector("[data-c-from]").value=s.mailbox;d.querySelector("[data-c-to]").value=(initial.to||[]).join(", ");d.querySelector("[data-c-subject]").value=initial.subject||"";d.querySelector("[data-c-body]").value=initial.body||"";
 d.querySelector("[data-c-close]").onclick=function(){closeComposer(s);};
 d.addEventListener("cancel",function(e){e.preventDefault();closeComposer(s);});
 var busy=false,draftId=null,sendRequest=null;
 async function saveThenSend(send){
   if(busy||!valid(s)||s.composer!==d)return;
   var to=recipients(d.querySelector("[data-c-to]").value),cc=recipients(d.querySelector("[data-c-cc]").value),subject=d.querySelector("[data-c-subject]").value.trim(),bodyText=d.querySelector("[data-c-body]").value;
   if(!to.length||!validRecipients(to)||!validRecipients(cc)){d.querySelector("[data-c-status]").textContent="Vérifiez les adresses des destinataires.";return;}
   if(send&&!confirm("Envoyer ce courrier à "+to.join(", ")+" ?"))return;
   busy=true;d.querySelectorAll("button").forEach(function(b){b.disabled=true;});d.querySelector("[data-c-status]").textContent="Enregistrement dans votre boîte professionnelle…";
   try{
     if(initial.recipientRoute==="external"){
       if(s.status!=="connected")throw Error("not_connected");
       var fresh=await window.AFRI.listMembers("mail-annuaire");
       if(!valid(s)||s.composer!==d)return;
       var members=new Set(directoryMembers(fresh,String(window.loggedUserEmail||"").trim().toLowerCase()).map(m=>m.address));
       if(to.concat(cc).some(a=>members.has(a.toLowerCase()))){d.querySelector("[data-c-status]").textContent="Pour écrire à un membre, sélectionnez-le dans l’annuaire depuis Nouveau message.";return;}
     }
     if(!draftId){var draft=await request("draft",{to:to,cc:cc,subject:subject,body_text:bodyText,reply_to_id:initial.reply_to_id});if(!draft?.draft_id)throw Error("unavailable");draftId=String(draft.draft_id);}
     if(!valid(s)||s.composer!==d)return;
     if(!send){closeComposer(s);notice(s,"Brouillon enregistré dans Lark.");return;}
     sendRequest=sendRequest||crypto.randomUUID();
     var result=await request("send",{draft_id:draftId,confirm:true,request_id:sendRequest});
     if(!valid(s)||s.composer!==d)return;
     closeComposer(s);notice(s,result?.status==="sent"?"Courrier accepté par Lark. Livraison non confirmée.":result?.status==="pending"?"Envoi pris en charge ; vérifiez son état dans Envoyés.":"Envoi non confirmé : consultez vos messages envoyés avant de réessayer.");
   }catch(e){if(valid(s)&&s.composer===d){d.querySelector("[data-c-status]").textContent=(draftId?"Brouillon conservé. ":"")+safeError(e.message);if(sendRequest){d.querySelector("[data-c-status]").textContent+=" Envoi non confirmé : vérifiez Envoyés, ne renvoyez pas automatiquement.";d.querySelector("[type=submit]").disabled=true;}}}
   finally{busy=false;if(valid(s)&&s.composer===d){d.querySelectorAll("button").forEach(function(b){b.disabled=false;});if(sendRequest)d.querySelector("[type=submit]").disabled=true;}}
 }
 d.querySelector("form").addEventListener("submit",function(e){e.preventDefault();saveThenSend(true);});
 d.querySelector("[data-c-draft]").onclick=function(){saveThenSend(false);};d.showModal();
}
async function sendDraft(s,id){
 if(!valid(s)||s.sending||!confirm("Envoyer ce brouillon de votre boîte professionnelle ?"))return;s.sending=true;
 try{var r=await request("send",{draft_id:id,confirm:true,request_id:crypto.randomUUID()});notice(s,r?.status==="sent"?"Courrier accepté par Lark. Livraison non confirmée.":"Envoi pris en charge ou non confirmé. Vérifiez Envoyés avant de réessayer.");if(valid(s))loadFolder(s,"DRAFT");}
 catch(e){notice(s,"Envoi non confirmé. Vérifiez Envoyés avant de réessayer.");}finally{s.sending=false;}
}
function closeComposer(s){if(s?.composer){var d=s.composer;s.composer=null;if(d.open)d.close();d.remove();}}
function removeIntro(s){if(s?.root)q(s,".af-native-mail")?.classList.remove("intro-playing","intro-motion-optin","intro-exiting");if(s?.intro){s.intro.remove();s.intro=null;}if(s?.introURL){URL.revokeObjectURL(s.introURL);s.introURL=null;}if(s?.introTimer){clearTimeout(s.introTimer);s.introTimer=null;}if(s?.introExitTimer){clearTimeout(s.introExitTimer);s.introExitTimer=null;}}
function playIntro(s){
 if(!valid(s)||reducedIntro())return;
 removeIntro(s);var mail=q(s,".af-native-mail"),wrap=node("div"),mark=node("div"),fallback=node("img"),image=node("img"),title=node("span","AfriMail"),started=performance.now();wrap.className="af-mail-intro intro-fallback";wrap.setAttribute("aria-hidden","true");mark.className="af-mail-intro-mark";
 fallback.alt="";fallback.className="af-mail-intro-fallback";fallback.src="/assets/afrimail/ribbon-symbol-d302ad86ed2e9b07.png";fallback.loading="eager";fallback.width=128;fallback.height=128;
 image.alt="";image.className="af-mail-intro-media";image.width=320;image.height=320;title.className="af-mail-intro-title";mark.append(fallback,image,title);wrap.append(mark);mail.classList.add("intro-playing");if(systemReducedIntro())mail.classList.add("intro-motion-optin");mail.append(wrap);s.intro=wrap;
 function finish(){if(s.intro===wrap)removeIntro(s);}s.introExitTimer=setTimeout(function(){if(valid(s)&&s.intro===wrap)mail.classList.add("intro-exiting");},2780);s.introTimer=setTimeout(finish,3300);
 // CSS movement is immediate and independent of WebP/autoplay/network. Only swap
 // to the original frames when available early enough, with a fixed deadline.
 image.addEventListener("error",function(){wrap.classList.remove("intro-ready");},{once:true});image.addEventListener("load",function(){if(!valid(s)||s.intro!==wrap||performance.now()-started>650)return;wrap.classList.add("intro-ready");},{once:true});
 preloadIntro().then(function(b){if(!valid(s)||s.intro!==wrap||reducedIntro()||!b||performance.now()-started>400)return;s.introURL=URL.createObjectURL(b);image.src=s.introURL;});
}
function close(){document.body.classList.remove("af-afrimail-open","af-afrimail-dark");var s=current;current=null;serial++;if(s){closeLinkGuide(s,false);closeFolderDrawer(s,false);removeIntro(s);closeComposer(s);s.root.replaceChildren();s.items=[];s.selected=null;}}
/* Provider-owned folders only. Canonical system views are official Lark constants;
 * arbitrary returned IDs are accepted only from discovery for the current session.
 * Names are rendered as text and never used as resource IDs or HTML. */
function providerFolders(rows){
 var known=new Set(folders.map(f=>f[0]).concat(["ARCHIVE"])),byId=new Map();
 (Array.isArray(rows)?rows:[]).slice(0,500).forEach(function(r){
  var id=typeof r?.id==="string"?r.id:"",name=typeof r?.name==="string"?r.name.trim():"",type=r?.folder_type;
  if(!/^[A-Za-z0-9_+=.:-]{1,253}$/.test(id)||id==="."||id===".."||known.has(id.toUpperCase())||/^INTERNAL_/i.test(id)||!name||name.length>250||/[\u0000-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069]/.test(name)||![1,2].includes(type)||byId.has(id))return;
  byId.set(id,{id:id,name:name,parent:typeof r.parent_folder_id==="string"?r.parent_folder_id:null,type:type});
 });
 var result=[],visited=new Set();
 function add(item,depth){if(visited.has(item.id))return;visited.add(item.id);result.push([item.id,item.name,"folder",Math.min(depth,3)]);Array.from(byId.values()).filter(r=>r.parent===item.id&&!visited.has(r.id)).forEach(r=>add(r,depth+1));}
 Array.from(byId.values()).filter(r=>!byId.has(r.parent)||r.parent===r.id).forEach(r=>add(r,0));
 Array.from(byId.values()).forEach(r=>add(r,0)); // malformed cycles cannot hide folders or recurse forever
 return result;
}
async function loadProviderFolders(s){
 if(!valid(s)||s.status!=="connected")return;
 var seq=++s.folderSeq;s.folderDiscoveryError=false;
 try{var data=await request("folders");if(!valid(s)||seq!==s.folderSeq||s.status!=="connected")return;s.providerFolderRows=providerFolders(data?.items);}
 catch(e){if(!valid(s)||seq!==s.folderSeq||s.status!=="connected")return;s.folderDiscoveryError=true;}
 if(valid(s)&&seq===s.folderSeq&&s.status==="connected")renderFolders(s,true);
}
function renderFolders(s,loadFallback){
 s.folders=folders.filter(function(f){return s.hasLark||internalAvailable(f[0]);});
 if(s.status==="connected")s.folders=s.folders.concat(s.providerFolderRows||[]);
 var active=s.folders.some(f=>f[0]===s.folder);
 if(!active)s.folder="INBOX";
 var nav=q(s,"[data-mail-folders]"),select=q(s,"[data-mail-folder-select]");nav.replaceChildren();select.replaceChildren();
 s.folders.forEach(function(f){var b=iconButton("",f[2],function(){loadFolder(s,f[0]);});var label=node("span",f[1]);label.className="af-mail-folder-label";b.append(label);b.title=f[1];b.dataset.folder=f[0];b.setAttribute("aria-pressed","false");if(f[3])b.dataset.folderDepth=String(f[3]);nav.append(b);var opt=node("option",(f[3]?"　".repeat(f[3]):"")+f[1]);opt.value=f[0];select.append(opt);});
 var state=q(s,"[data-mail-folder-status]");if(state){state.hidden=!s.folderDiscoveryError;state.textContent=s.folderDiscoveryError?"Dossiers personnalisés indisponibles. Actualisez pour réessayer.":"";}
 setActiveFolder(s);if(!active&&loadFallback&&s.status==="connected")loadFolder(s,s.folder);
}
function open(root,options){
 if(!root||!eligible())return false;
 close();document.body.classList.add("af-afrimail-open");var s={root:root,owner:owner(),generation:serial,folder:"INBOX",hasLark:false,folders:[],providerFolderRows:[],folderSeq:0,folderDiscoveryError:false,portraits:new Map(),portraitsLoading:false,items:[],sources:[],selected:null,listSeq:0,readSeq:0,status:"loading",mailbox:"",composer:null,unreadOnly:false};current=s;
 root.innerHTML='<section class="af-native-mail"><header class="af-native-mail-head"><div class="af-mail-title"><div class="af-mail-brand"><img src="/assets/afrimail/ribbon-symbol-d302ad86ed2e9b07.png" alt="" width="40" height="40" aria-hidden="true"><h1>AfriMail</h1></div><p data-mail-account>Messagerie professionnelle</p></div><div class="af-mail-top-actions"><div class="af-mail-theme-control" role="group" aria-label="Thème AfriMail"><button type="button" data-mail-theme="light" aria-label="Clair" title="Thème clair" aria-pressed="false"></button><button type="button" data-mail-theme="dark" aria-label="Sombre" title="Thème sombre" aria-pressed="false"></button></div><button type="button" data-mail-animation hidden>Animation</button><button type="button" data-mail-disconnect hidden>Délier</button></div></header><p data-mail-notice role="status" aria-live="polite"></p><section data-mail-start class="af-native-mail-start"><h2>Votre boîte professionnelle</h2><p data-mail-help>Vérification de la boîte…</p><button type="button" class="p" data-mail-connect hidden>Relier ma boîte</button><a data-mail-auth-link target="_blank" rel="noopener noreferrer" hidden>Continuer vers Lark</a><button type="button" data-mail-check>Vérifier la connexion</button></section><div data-mail-work class="af-mail-work" hidden><aside class="af-mail-sidebar"><button type="button" class="af-mail-folder-toggle" data-mail-folder-toggle aria-expanded="false" aria-controls="afMailFolderDrawer"><span>Dossiers</span><strong data-mail-folder-current>Réception</strong></button><div class="af-mail-side-search"><input data-mail-search type="search" placeholder="Rechercher…" aria-label="Rechercher sur cette page"></div><button type="button" data-mail-compose class="p af-mail-new" hidden>Nouveau message</button><div data-mail-folder-home><nav data-mail-folders class="af-native-mail-folders" aria-label="Dossiers de messagerie"></nav></div><dialog class="af-mail-folder-drawer" id="afMailFolderDrawer" data-mail-folder-drawer aria-labelledby="afMailFolderDrawerTitle"><div class="af-mail-folder-drawer-panel"><header><h2 id="afMailFolderDrawerTitle">Dossiers</h2><button type="button" data-mail-folder-close aria-label="Fermer les dossiers"></button></header><div data-mail-folder-drawer-body></div></div></dialog><p data-mail-folder-status role="status" hidden></p><label class="af-mail-folder-mobile"><span>Dossier</span><select data-mail-folder-select aria-label="Dossier"></select></label><p class="af-mail-sidebar-note">Messagerie AfriFlow</p></aside><section class="af-native-mail-list"><div class="af-mail-list-head"><h2 data-mail-folder-title>Réception</h2><div class="af-mail-list-tools"><button type="button" data-mail-refresh title="Actualiser" aria-label="Actualiser" hidden></button><button type="button" data-mail-unread title="Filtrer les non lus sur cette page" aria-label="Filtrer les non lus sur cette page" aria-pressed="false"></button></div></div><p data-mail-list-status role="status" aria-live="polite" hidden></p><div data-mail-items></div><button type="button" data-mail-more hidden>Courriers suivants</button></section><section data-mail-reading class="af-native-mail-reading" aria-label="Courrier sélectionné"><p>Choisissez un courrier pour le lire.</p></section></div></section>';
 renderFolders(s);initializeFolderDrawer(s);
 q(s,"[data-mail-theme=light]").append(icon("sun"));q(s,"[data-mail-theme=dark]").append(icon("moon"));q(s,".af-mail-theme-control").querySelectorAll("[data-mail-theme]").forEach(function(b){b.onclick=function(){window.AfriAppearance?.set?.(b.dataset.mailTheme);syncTheme(s);};});syncTheme(s);
 q(s,"[data-mail-folder-select]").onchange=function(e){loadFolder(s,e.target.value);};q(s,".af-mail-side-search").prepend(icon("search"));q(s,"[data-mail-compose]").prepend(icon("compose"));q(s,"[data-mail-refresh]").append(icon("refresh"));q(s,"[data-mail-unread]").append(icon("filter"));
 q(s,"[data-mail-unread]").onclick=function(){s.unreadOnly=!s.unreadOnly;this.setAttribute("aria-pressed",String(s.unreadOnly));displayRows(s);};
 q(s,"[data-mail-compose]").onclick=function(){chooseRecipients(s);};q(s,"[data-mail-refresh]").onclick=function(){loadFolder(s,s.folder);if(s.status==="connected")loadProviderFolders(s);};q(s,"[data-mail-connect]").onclick=function(){connect(s);};q(s,"[data-mail-auth-link]").onclick=function(){if(!valid(s))return;s.guideExternal=true;s.guideLeft=false;openLinkGuide(s,"external");};q(s,"[data-mail-check]").onclick=function(){if(s.linkGuide)guidePhase(s,"checking");refreshStatus(s);};q(s,"[data-mail-disconnect]").onclick=function(){disconnect(s);};q(s,"[data-mail-more]").onclick=function(){loadFolder(s,s.folder,true);};q(s,"[data-mail-search]").oninput=function(){displayRows(s);};initializeDirectory(s);
 var motionButton=q(s,"[data-mail-animation]");function motionPreference(){motionButton.hidden=!systemReducedIntro();motionButton.textContent=reducedIntro()?"Animer":"Sans animation";motionButton.setAttribute("aria-label",reducedIntro()?"Activer l’animation AfriMail pour cette session":"Désactiver l’animation AfriMail");}motionPreference();motionButton.onclick=function(){if(!valid(s))return;introOptInOwner=reducedIntro()?owner():"";motionPreference();if(!reducedIntro())playIntro(s);};
 if(options?.callback)openLinkGuide(s,"checking");refreshStatus(s);if(options?.intro)playIntro(s);return true;
}
window.AfriMail={open:open,close:close};
function guideDeparture(){if(current&&valid(current)&&current.guideExternal)current.guideLeft=true;}
function guideReturn(){var s=current;if(!s||!valid(s)||!s.guideExternal||!s.guideLeft||document.hidden)return;s.guideExternal=false;s.guideLeft=false;if(s.linkGuide){s.guideReturnCheck=true;guidePhase(s,"checking");refreshStatus(s);}}
window.addEventListener("resize",function(){var s=current;if(s&&valid(s)&&s.linkGuide){var t=s.root.querySelector(".af-link-guide-highlight");if(t)s.linkGuide.keepClear(t);}});
window.addEventListener("blur",guideDeparture);window.addEventListener("focus",guideReturn);
document.addEventListener("visibilitychange",function(){if(document.hidden)guideDeparture();else guideReturn();});
// Cache only the public artwork bytes, never a mailbox. A fresh URL restarts every manual click.
function warmIntro(){if(eligible()&&!reducedIntro()&&!navigator.connection?.saveData)preloadIntro();}
function warmOnNav(e){if(e.target.closest?.('[data-id="afrimail"]'))warmIntro();}
document.addEventListener("pointerover",warmOnNav);document.addEventListener("pointerdown",warmOnNav);document.addEventListener("focusin",warmOnNav);
window.addEventListener("afriflow:verified-role",function(){if(window.requestIdleCallback)requestIdleCallback(warmIntro,{timeout:3500});else setTimeout(warmIntro,1200);});
window.addEventListener("afriflow:appearance",function(){if(current)syncTheme(current);});
window.addEventListener("afrimail:internal-sent",function(){if(current&&valid(current))loadFolder(current,"SENT");});
window.addEventListener("afriflow:verified-role",function(){if(current&&(!eligible()||current.owner!==owner()))close();});
window.dispatchEvent(new CustomEvent("afriflow:navigation-ready"));
})();
