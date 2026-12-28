/* AfriMail in-app client. Lark user tokens and mailbox mappings remain server-side.
 * Never cache mail bodies, credentials, or attachment data in local/session storage. */
(function(){
"use strict";
var current=null,serial=0;
// Only exact approved HTTPS origins may ask the server about a personal mailbox.
// The server still authorizes each individual mapping; all others keep internal mail.
var LARK_ALLOWED=["https://afriflow.pages.dev","https://afrimail-pilot.afriflow.pages.dev"].includes(location.origin);
var INTRO_IMAGE="/assets/afrimail/ribbon-74970f5604b5d06c.webp",introBlob=null,introFetch=null;
function reducedIntro(){return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;}
function preloadIntro(){if(reducedIntro()||!eligible())return Promise.resolve(null);if(introBlob)return Promise.resolve(introBlob);if(!introFetch)introFetch=fetch(INTRO_IMAGE,{cache:"force-cache",credentials:"same-origin"}).then(function(r){if(!r.ok||!r.headers.get("content-type")?.includes("image/webp"))throw Error("intro");return r.blob();}).then(function(b){introBlob=b;return b;}).catch(function(){return null;}).finally(function(){introFetch=null;});return introFetch;}
var folders=[["INBOX","Réception","inbox"],["DRAFT","Brouillons","draft"],["SENT","Envoyés","send"],["ARCHIVE","Archives","archive"],["TRASH","Corbeille","trash"],["INTERNAL_IN","Messages internes","inbox"],["INTERNAL_OUT","Internes envoyés","send"],["INTERNAL_URGENT","Urgents internes","draft"]];
function internalFolder(folder){return String(folder).startsWith("INTERNAL_");}

var icons={sun:"M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm0-5v2m0 14v2M3 12h2m14 0h2M5.5 5.5l1.5 1.5m10 10 1.5 1.5M18.5 5.5 17 7M7 17l-1.5 1.5",moon:"M20.2 15.15A8.8 8.8 0 0 1 8.85 3.8 8.9 8.9 0 1 0 20.2 15.15Z",inbox:"M4 4h16l2 10v6H2v-6L4 4ZM2 14h6l2 3h4l2-3h6",draft:"M6 3h9l5 5v13H6V3Zm9 0v5h5M9 12h8M9 16h8",send:"m3 3 19 9-19 9 4-9-4-9Zm4 9h15",archive:"M3 4h18v5H3zM5 9v12h14V9M9 13h6",trash:"M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7",search:"M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm5 12 5 5",refresh:"M20 6v5h-5M20 11a8 8 0 1 0-1 6",filter:"M3 4h18l-7 8v7l-4 2v-9L3 4Z",compose:"M12 5v14M5 12h14",back:"m14 5-7 7 7 7",reply:"m10 5-7 7 7 7M3 12h10a7 7 0 0 1 7 7",forward:"m14 5 7 7-7 7M21 12H11a7 7 0 0 0-7 7",close:"m6 6 12 12M18 6 6 18",history:"M3 12a9 9 0 1 0 3-7M3 4v8h8m1-5v5l3 2"};
function owner(){return String(window.loggedUserEmail||"").trim().toLowerCase()+"|"+String(window.USER_ROLE||"");}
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
 if(!LARK_ALLOWED)throw Error("disabled");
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
 if(s.firstStatus&&hasLark)s.folder="INBOX";s.firstStatus=false;
 if(!hasLark&&!internalFolder(s.folder))s.folder="INTERNAL_IN";
 s.hasLark=hasLark;renderFolders(s);
 q(s,".af-native-mail").classList.toggle("mail-connected",status==="connected");s.mailbox=String(info?.email||info?.mailbox_email||"");
 var connected=status==="connected";
 q(s,"[data-mail-work]").hidden=false;
 q(s,"[data-mail-start]").hidden=connected||internalFolder(s.folder);
 q(s,"[data-mail-compose]").hidden=!connected;
 q(s,"[data-mail-refresh]").hidden=!connected;
 q(s,"[data-mail-disconnect]").hidden=!connected;
 text(s,"[data-mail-account]",connected?s.mailbox:!s.hasLark?"Messagerie interne AfriFlow":"Messagerie professionnelle");
 if(!connected){
   var help=status==="needs_connection"?"Reliez votre propre adresse professionnelle Lark pour utiliser AfriMail ici, sans installer d’application.":status==="reconnect_required"?"Votre session Lark a expiré. Reliez à nouveau votre propre boîte.":"Votre boîte professionnelle n’est pas encore activée dans AfriMail. Votre messagerie interne reste disponible.";
   text(s,"[data-mail-help]",help);
   q(s,"[data-mail-connect]").hidden=!["needs_connection","reconnect_required"].includes(status);
   q(s,"[data-mail-auth-link]").hidden=true;
   if(internalFolder(s.folder))loadFolder(s,s.folder);else{s.items=[];s.selected=null;clearDetails(s);setActiveFolder(s);q(s,"[data-mail-items]").replaceChildren(node("p","Boîte professionnelle non reliée."));}
 }else{
   q(s,"[data-mail-auth-link]").hidden=true;
   loadFolder(s,s.folder||"INTERNAL_IN");
 }
}
async function refreshStatus(s){
 if(!valid(s))return;if(!LARK_ALLOWED){showStatus(s,{status:"internal_only"});return;}notice(s,"Vérification de la boîte professionnelle…");
 try{var info=await request("status");if(valid(s)){showStatus(s,info);notice(s,"");}}
 catch(e){if(valid(s)){showStatus(s,{status:"unavailable"});notice(s,safeError(e.message));}}
}
async function connect(s){
 if(!valid(s))return;
 var b=q(s,"[data-mail-connect]");b.disabled=true;notice(s,"Préparation de la connexion Lark…");
 try{
   var data=await request("connect");
   if(!valid(s))return;
   var u=new URL(String(data?.authorization_url||""));
   if(u.protocol!=="https:"||u.hostname!=="accounts.larksuite.com"||u.pathname!=="/open-apis/authen/v1/authorize"||u.username||u.password||u.port)throw Error("unavailable");
   var a=q(s,"[data-mail-auth-link]");a.href=u.href;a.hidden=false;a.focus();notice(s,"Continuez dans le navigateur Lark, puis revenez ici pour vérifier la connexion. Aucun mot de passe n’est demandé dans AfriFlow.");
 }catch(e){notice(s,safeError(e.message));}finally{if(valid(s))b.disabled=false;}
}
async function disconnect(s){
 if(!valid(s)||!confirm("Délier votre boîte professionnelle d’AfriFlow ? Vos courriers restent dans Lark."))return;
 try{await request("disconnect");if(valid(s)){s.items=[];s.selected=null;showStatus(s,{status:"needs_connection"});notice(s,"Boîte déliée.");}}
 catch(e){notice(s,safeError(e.message));}
}
function setActiveFolder(s){q(s,"[data-mail-folder-select]").value=s.folder;q(s,"[data-mail-folders]").querySelectorAll("button").forEach(function(b){var selected=b.dataset.folder===s.folder;b.setAttribute("aria-pressed",String(selected));});text(s,"[data-mail-folder-title]",s.folders.find(function(f){return f[0]===s.folder;})?.[1]||"Réception");}
function clearDetails(s){if(!valid(s))return;s.selected=null;var panel=q(s,"[data-mail-reading]");panel.replaceChildren(node("p","Choisissez un courrier pour le lire."));q(s,".af-mail-work").classList.remove("reading-open");}
/* In-app recipient directory: same RLS-backed selector as internal mail.
 * Addresses are held only in this view's closure, never rendered in cards.
 * No contact scopes, Lark lookups, new grants or network avatar requests. */
function directoryText(value){
 var v=String(value||"").trim();return v&&!v.includes("@")?v.slice(0,160):"";
}
function directoryName(m){return directoryText(m.display_name)||directoryText([m.first_name,m.last_name].filter(Boolean).join(" "))||directoryText(m.name)||"Membre AfriFlow";}
function directorySearch(value){return String(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("fr").trim();}
function directoryAvatar(m){
 var avatar=node("span",m.name.split(/\s+/).slice(0,2).map(function(v){return v.slice(0,1).toUpperCase();}).join("")||"AF");
 avatar.className="af-mail-directory-avatar";avatar.setAttribute("aria-hidden","true");
 // The public profile photo is already provided by the old permitted selector.
 // Generated portraits without a local image use initials rather than exporting
 // the member's seed/identifier to a third party on every search.
 if(m.photo){
   var img=node("img");img.alt="";img.loading="lazy";img.decoding="async";img.referrerPolicy="no-referrer";
   img.addEventListener("error",function(){img.remove();},{once:true});img.src=m.photo;avatar.append(img);
 }
 return avatar;
}
function directoryMembers(data,account){
 var seen=new Set(),result=[];
 (Array.isArray(data)?data:[]).slice(0,500).forEach(function(m){
   if(!m)return;var address=String(m.email||"").trim().toLowerCase();
   if(!address||address===account||seen.has(address)||!validRecipients([address]))return;
   var photo=typeof m.avatar_value==="string"&&m.avatar_kind==="photo"&&m.avatar_value.length<=3000000&&/^data:image\/(?:png|jpe?g|webp);base64,[A-Za-z0-9+/]+={0,2}$/i.test(m.avatar_value)?m.avatar_value:"";
   seen.add(address);result.push({address:address,name:directoryName(m),photo:photo});
 });
 return result;
}
function directoryVisible(s){
 var d=s.directory,query=d.all?"":directorySearch(q(s,"[data-mail-search]").value);
 return d.members.filter(function(m){return !query||directorySearch(m.name).includes(query);});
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
 d.message.textContent=rows.length?(rows.length+" membre"+(rows.length>1?"s":"")+" · Messages internes"):"Aucun membre correspondant.";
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
   identity.append(node("small","Membre AfriFlow"));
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
 if(d.loaded){directoryDraw(s);return;}
 if(d.loading){directoryDraw(s);return;}
 d.loading=true;d.error=false;directoryDraw(s);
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
 if(!items.length){list.append(node("p",query||s.unreadOnly?"Aucun résultat sur cette page.":"Aucun courrier dans ce dossier."));}
 items.forEach(function(r){
   var b=button("",function(){openMessage(s,r);},"af-native-mail-row");b.setAttribute("aria-pressed",String(s.selected?.id===r.id));if(r.unread)b.classList.add("unread");
   var left=node("span"),who=node("strong",sender(r)),sub=node("span",r.subject||"(Sans objet)"),preview=node("small",r.preview||"");left.append(who,sub,preview);
   var right=node("span",dateShort(r.date));right.className="af-native-mail-date";
   if(r.origin==="internal")right.append(node("small","Interne"));if(r.has_attachments)right.append(node("small","Pièce jointe"));
   b.append(left,right);list.append(b);
 });
 q(s,"[data-mail-more]").hidden=!s.next;
}
async function loadFolder(s,folder,more){
 if(!valid(s)||!s.folders.some(function(f){return f[0]===folder;}))return;
 if(!more)closeDirectory(s,false);
 q(s,"[data-mail-start]").hidden=s.status==="connected"||internalFolder(folder);
 var seq=++s.listSeq,token=more?s.next:null;s.folder=folder;
 if(!more){s.items=[];s.next=null;s.readSeq++;clearDetails(s);q(s,"[data-mail-search]").value="";s.unreadOnly=false;q(s,"[data-mail-unread]").setAttribute("aria-pressed","false");}
 setActiveFolder(s);var newMail=q(s,"[data-mail-compose]");newMail.hidden=s.status!=="connected"&&!internalFolder(folder);newMail.replaceChildren(icon("compose"),document.createTextNode(internalFolder(folder)?"Nouveau message interne":"Nouveau courrier"));q(s,"[data-mail-refresh]").hidden=false;
 if(s.status!=="connected"&&!internalFolder(folder)){q(s,"[data-mail-items]").replaceChildren(node("p","Boîte professionnelle non reliée."));notice(s,"Reliez votre boîte professionnelle pour accéder à ce dossier.");return;}
 notice(s,"Chargement des courriers…");q(s,"[data-mail-more]").disabled=true;
 try{
   var data=internalFolder(folder)?await window.AfriInternalHistory.list(folder):await request("list",{folder:folder,page_token:token||undefined});
   if(!valid(s)||seq!==s.listSeq)return;
   var rows=Array.isArray(data?.items)?data.items:[];rows=rows.filter(function(r){return typeof r?.id==="string"&&r.id.length>0&&r.id.length<512;});
   var known=new Set(s.items.map(function(r){return r.id;}));s.items=s.items.concat(rows.filter(function(r){return !known.has(r.id);}));
   s.next=typeof data?.next_page_token==="string"?data.next_page_token:null;displayRows(s);notice(s,"");
 }catch(e){if(valid(s)&&seq===s.listSeq){displayRows(s);notice(s,safeError(e.message));}}
 finally{if(valid(s)&&seq===s.listSeq)q(s,"[data-mail-more]").disabled=false;}
}
async function openMessage(s,row){
 if(!valid(s)||(!internalFolder(s.folder)&&s.status!=="connected"))return;closeDirectory(s,false);var seq=++s.readSeq;
 s.selected=row;displayRows(s);
 var panel=q(s,"[data-mail-reading]");panel.replaceChildren(node("p","Chargement du courrier…"));q(s,".af-mail-work").classList.add("reading-open");
 try{
   var m=row.origin==="internal"?await window.AfriInternalHistory.read(row.id):await request("read",{id:row.id,draft:!!row.draft});
   if(!valid(s)||seq!==s.readSeq)return;
   if(!m||typeof m.id!=="string"||m.id!==row.id)throw Error("unavailable");
   panel.replaceChildren();
   panel.append(iconButton("Retour aux courriers","back",function(){q(s,".af-mail-work").classList.remove("reading-open");},"af-mail-mobile-back"));
   var h=node("h2",m.subject||"(Sans objet)");panel.append(h);if(m.origin==="internal"){var badge=node("span","Message interne AfriFlow");badge.className="af-mail-origin";panel.append(badge);}
   var card=node("article");card.className="af-mail-reading-card";panel.append(card);
   var meta=node("div");meta.className="af-native-mail-meta";
   var avatar=node("span",sender(m).trim().slice(0,1).toUpperCase()||"?");avatar.className="af-mail-avatar";avatar.setAttribute("aria-hidden","true");
   var info=node("div");info.className="af-mail-sender";info.append(node("strong",sender(m)),node("small",m.from||""),node("small","À : "+(Array.isArray(m.to)?m.to.join(", "):m.to||"")));
   var dt=node("time",date(m.date));dt.className="af-mail-time";meta.append(avatar,info,dt);card.append(meta);
   var body=node("div",m.body_text||"Ce courrier ne contient pas de texte affichable.");body.className="af-native-mail-text";card.append(body);
   if(Array.isArray(m.attachments)&&m.attachments.length){var attachments=node("div");attachments.className="af-native-mail-attachments";attachments.append(node("h3","Pièces jointes"));m.attachments.forEach(function(a){var b=button(String(a.name||"Pièce jointe")+(m.origin==="internal"?" · Télécharger":" · Téléchargement indisponible"),function(){if(m.origin==="internal")window.AfriInternalHistory.download(m.id,a.id).catch(function(e){notice(s,"Pièce jointe indisponible.");});});b.disabled=m.origin!=="internal";attachments.append(b);});card.append(attachments);}
   if(m.attachment_unavailable){var unavailable=node("small","Certaines pièces jointes de ce message ne sont plus disponibles.");unavailable.className="af-mail-origin";card.append(unavailable);}
   var actions=node("div");actions.className="af-mail-reading-actions";card.append(actions);
   if(m.origin==="internal"){actions.append(node("small","Historique interne conservé. Aucun transfert vers Lark."));}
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
function compose(s,initial){
 if(!valid(s)||s.status!=="connected")return;initial=initial||{};
 closeComposer(s);
 var d=node("dialog");d.className="af-native-mail-compose";d.setAttribute("aria-labelledby","afNativeMailComposeTitle");
 // Only static strings are inserted as markup; all email fields are assigned as values/text.
 d.innerHTML='<header class="af-mail-composer-head"><h2 id="afNativeMailComposeTitle">Nouveau courrier</h2><button type="button" data-c-close aria-label="Fermer">×</button></header><form><label>De<input data-c-from readonly></label><label>À<input data-c-to placeholder="nom@exemple.fr" required></label><label>Cc<input data-c-cc placeholder="Facultatif"></label><label>Objet<input data-c-subject maxlength="200"></label><label class="af-mail-compose-body"><span class="af-mail-sr">Message</span><textarea data-c-body rows="10" placeholder="Écrivez votre message…"></textarea></label><p data-c-status role="status"></p><div class="af-mail-compose-actions"><button type="submit" class="p">Envoyer</button><button type="button" data-c-draft>Enregistrer le brouillon</button><span>Texte simple</span></div></form>';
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
function removeIntro(s){if(s?.root)q(s,".af-native-mail")?.classList.remove("intro-playing");if(s?.intro){s.intro.remove();s.intro=null;}if(s?.introURL){URL.revokeObjectURL(s.introURL);s.introURL=null;}if(s?.introTimer){clearTimeout(s.introTimer);s.introTimer=null;}}
function playIntro(s){
 if(!valid(s)||reducedIntro())return;
 var mail=q(s,".af-native-mail"),wrap=node("div"),mark=node("div"),image=node("img"),title=node("span","AfriMail");wrap.className="af-mail-intro";wrap.setAttribute("aria-hidden","true");mark.className="af-mail-intro-mark";image.alt="";image.width=320;image.height=320;title.className="af-mail-intro-title";mark.append(image,title);wrap.append(mark);mail.classList.add("intro-playing");mail.append(wrap);s.intro=wrap;
 function finish(){if(s.intro===wrap)removeIntro(s);}s.introTimer=setTimeout(finish,4200);
 image.addEventListener("error",finish,{once:true});image.addEventListener("load",function(){if(!valid(s)||s.intro!==wrap)return;wrap.classList.add("intro-ready");clearTimeout(s.introTimer);s.introTimer=setTimeout(finish,3100);},{once:true});
 preloadIntro().then(function(b){if(!valid(s)||s.intro!==wrap||reducedIntro()){finish();return;}if(!b){finish();return;}s.introURL=URL.createObjectURL(b);image.src=s.introURL;});
}
function close(){document.body.classList.remove("af-afrimail-open","af-afrimail-dark");var s=current;current=null;serial++;if(s){removeIntro(s);closeComposer(s);s.root.replaceChildren();s.items=[];s.selected=null;}}
function renderFolders(s){
 s.folders=folders.filter(function(f){return s.hasLark||internalFolder(f[0]);});
 q(s,"[data-mail-folders]").replaceChildren();q(s,"[data-mail-folder-select]").replaceChildren();
s.folders.forEach(function(f){var b=iconButton(f[1],f[2],function(){loadFolder(s,f[0]);});b.dataset.folder=f[0];b.setAttribute("aria-pressed","false");if(f[0]==="INTERNAL_IN"){var sep=node("p","Messages internes");sep.className="af-mail-folder-group";q(s,"[data-mail-folders]").append(sep);}q(s,"[data-mail-folders]").append(b);var opt=node("option",f[1]);opt.value=f[0];q(s,"[data-mail-folder-select]").append(opt);});
 setActiveFolder(s);
}
function open(root,options){
 if(!root||!eligible())return false;
 close();document.body.classList.add("af-afrimail-open");var s={root:root,owner:owner(),generation:serial,folder:"INTERNAL_IN",hasLark:false,firstStatus:true,folders:[],items:[],next:null,selected:null,listSeq:0,readSeq:0,status:"loading",mailbox:"",composer:null,unreadOnly:false};current=s;
 root.innerHTML='<section class="af-native-mail"><header class="af-native-mail-head"><div class="af-mail-title"><div class="af-mail-brand"><img src="/assets/afrimail/ribbon-symbol-d302ad86ed2e9b07.png" alt="" width="40" height="40" aria-hidden="true"><h1>AfriMail</h1></div><p data-mail-account>Messagerie professionnelle</p></div><div class="af-mail-top-actions"><div class="af-mail-theme-control" role="group" aria-label="Thème AfriMail"><button type="button" data-mail-theme="light" aria-label="Clair" title="Thème clair" aria-pressed="false"></button><button type="button" data-mail-theme="dark" aria-label="Sombre" title="Thème sombre" aria-pressed="false"></button></div><button type="button" data-mail-disconnect hidden>Délier</button></div></header><p data-mail-notice role="status" aria-live="polite"></p><section data-mail-start class="af-native-mail-start"><h2>Votre boîte professionnelle</h2><p data-mail-help>Vérification de la boîte…</p><button type="button" class="p" data-mail-connect hidden>Relier ma boîte</button><a data-mail-auth-link target="_blank" rel="noopener noreferrer" hidden>Continuer vers Lark</a><button type="button" data-mail-check>Vérifier la connexion</button></section><div data-mail-work class="af-mail-work" hidden><aside class="af-mail-sidebar"><div class="af-mail-side-search"><input data-mail-search type="search" placeholder="Rechercher…" aria-label="Rechercher sur cette page"></div><button type="button" data-mail-compose class="p af-mail-new" hidden>Nouveau courrier</button><nav data-mail-folders class="af-native-mail-folders" aria-label="Dossiers de messagerie"></nav><label class="af-mail-folder-mobile"><span>Dossier</span><select data-mail-folder-select aria-label="Dossier"></select></label><p class="af-mail-sidebar-note">Messagerie AfriFlow</p></aside><section class="af-native-mail-list"><div class="af-mail-list-head"><h2 data-mail-folder-title>Réception</h2><div class="af-mail-list-tools"><button type="button" data-mail-refresh title="Actualiser" aria-label="Actualiser" hidden></button><button type="button" data-mail-unread title="Filtrer les non lus sur cette page" aria-label="Filtrer les non lus sur cette page" aria-pressed="false"></button></div></div><div data-mail-items></div><button type="button" data-mail-more hidden>Courriers suivants</button></section><section data-mail-reading class="af-native-mail-reading" aria-label="Courrier sélectionné"><p>Choisissez un courrier pour le lire.</p></section></div></section>';
 renderFolders(s);
 q(s,"[data-mail-theme=light]").append(icon("sun"));q(s,"[data-mail-theme=dark]").append(icon("moon"));q(s,".af-mail-theme-control").querySelectorAll("[data-mail-theme]").forEach(function(b){b.onclick=function(){window.AfriAppearance?.set?.(b.dataset.mailTheme);syncTheme(s);};});syncTheme(s);
 q(s,"[data-mail-folder-select]").onchange=function(e){loadFolder(s,e.target.value);};q(s,".af-mail-side-search").prepend(icon("search"));q(s,"[data-mail-compose]").prepend(icon("compose"));q(s,"[data-mail-refresh]").append(icon("refresh"));q(s,"[data-mail-unread]").append(icon("filter"));
 q(s,"[data-mail-unread]").onclick=function(){s.unreadOnly=!s.unreadOnly;this.setAttribute("aria-pressed",String(s.unreadOnly));displayRows(s);};
 q(s,"[data-mail-compose]").onclick=function(){if(internalFolder(s.folder)){if(window.AfriOpenInternalCompose)window.AfriOpenInternalCompose();else notice(s,"Messagerie interne momentanément indisponible.");}else compose(s);};q(s,"[data-mail-refresh]").onclick=function(){loadFolder(s,s.folder);};q(s,"[data-mail-connect]").onclick=function(){connect(s);};q(s,"[data-mail-check]").onclick=function(){refreshStatus(s);};q(s,"[data-mail-disconnect]").onclick=function(){disconnect(s);};q(s,"[data-mail-more]").onclick=function(){loadFolder(s,s.folder,true);};q(s,"[data-mail-search]").oninput=function(){displayRows(s);};initializeDirectory(s);
 refreshStatus(s);if(options?.intro)playIntro(s);return true;
}
window.AfriMail={open:open,close:close};
// Cache only the public artwork bytes, never a mailbox. A fresh URL restarts every manual click.
function warmIntro(){if(eligible()&&!reducedIntro()&&!navigator.connection?.saveData)preloadIntro();}
function warmOnNav(e){if(e.target.closest?.('[data-id="afrimail"]'))warmIntro();}
document.addEventListener("pointerover",warmOnNav);document.addEventListener("pointerdown",warmOnNav);document.addEventListener("focusin",warmOnNav);
window.addEventListener("afriflow:verified-role",function(){if(window.requestIdleCallback)requestIdleCallback(warmIntro,{timeout:3500});else setTimeout(warmIntro,1200);});
window.addEventListener("afriflow:appearance",function(){if(current)syncTheme(current);});
window.addEventListener("afrimail:internal-sent",function(){if(current&&valid(current))loadFolder(current,"INTERNAL_OUT");});
window.addEventListener("afriflow:verified-role",function(){if(current&&(!eligible()||current.owner!==owner()))close();});
window.dispatchEvent(new CustomEvent("afriflow:navigation-ready"));
})();
