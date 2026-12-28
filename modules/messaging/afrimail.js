/* AfriMail in-app client. Lark user tokens and mailbox mappings remain server-side.
 * Never cache mail bodies, credentials, or attachment data in local/session storage. */
(function(){
"use strict";
var current=null,serial=0;
var INTRO_MP4="/assets/afrimail/ribbon-c5a777b27504fd38.mp4",INTRO_WEBM="/assets/afrimail/ribbon-18f925cc3f0067f7.webm";
var folders=[["INBOX","Réception"],["SENT","Envoyés"],["DRAFT","Brouillons"],["ARCHIVE","Archives"],["TRASH","Corbeille"]];
function owner(){return String(window.loggedUserEmail||"").trim().toLowerCase()+"|"+String(window.USER_ROLE||"");}
function eligible(){return !!window.loggedUserEmail&&(window.USER_ROLE==="admin"||(["reader","editor"].includes(window.USER_ROLE)&&window.afriMarketSession?.access_mode==="shareholder_approved"));}
function valid(s){return current===s&&s.generation===serial&&s.owner===owner()&&eligible()&&s.root.isConnected;}
function q(s,selector){return s.root.querySelector(selector);}
function node(tag,text){var n=document.createElement(tag);if(text!=null)n.textContent=String(text);return n;}
function button(text,fn,classes){var b=node("button",text);b.type="button";if(classes)b.className=classes;b.addEventListener("click",fn);return b;}
function text(s,selector,value){var e=q(s,selector);if(e)e.textContent=String(value??"");}
function date(value){try{var v=Number(value)||value;var d=new Date(v);return Number.isNaN(+d)?"":new Intl.DateTimeFormat("fr-FR",{dateStyle:"short",timeStyle:"short"}).format(d);}catch(_){return "";}}
function safeError(code){return ({quota_exhausted:"Le quota mensuel de messagerie est atteint. Réessayez le mois prochain.",reconnect_required:"Votre session de messagerie a expiré. Reliez à nouveau votre boîte.",unauthorized:"Vous n’avez pas accès à cette boîte.",mapping_mismatch:"Le compte Lark choisi n’est pas celui enregistré pour AfriFlow.",not_connected:"Reliez d’abord votre boîte professionnelle.",disabled:"AfriMail n’est pas encore activé pour votre compte.",rate_limit:"Patientez un instant avant de réessayer.",attachment_unavailable:"Cette pièce jointe ne peut pas être téléchargée pour l’instant.",unsupported_action:"Cette action n’est pas encore disponible.",invalid_recipients:"Vérifiez les adresses des destinataires.",authentication_required:"Reconnectez-vous à AfriFlow.",mfa_required:"Confirmez votre authentification à deux facteurs.",draft_not_found:"Brouillon introuvable.",send_already_attempted:"Cet envoi a déjà été tenté. Consultez vos messages envoyés."})[code]||"Service momentanément indisponible. Réessayez.";
}
async function request(action,payload){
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
function history(){if(window.renMsg)window.renMsg();}
function showStatus(s,info){
 if(!valid(s))return;var status=String(info?.status||"unavailable");
 s.status=status;s.mailbox=String(info?.email||info?.mailbox_email||"");
 var connected=status==="connected";
 q(s,"[data-mail-work]").hidden=!connected;
 q(s,"[data-mail-start]").hidden=connected;
 q(s,"[data-mail-compose]").hidden=!connected;
 q(s,"[data-mail-refresh]").hidden=!connected;
 q(s,"[data-mail-disconnect]").hidden=!connected;
 text(s,"[data-mail-account]",connected?s.mailbox:"Messagerie professionnelle");
 if(!connected){
   var help=status==="needs_connection"?"Reliez votre propre adresse professionnelle Lark pour utiliser AfriMail ici, sans installer d’application.":status==="reconnect_required"?"Votre session Lark a expiré. Reliez à nouveau votre propre boîte.":"Votre boîte professionnelle n’est pas encore activée dans AfriMail. Votre messagerie interne reste disponible.";
   text(s,"[data-mail-help]",help);
   q(s,"[data-mail-connect]").hidden=!["needs_connection","reconnect_required"].includes(status);
   q(s,"[data-mail-auth-link]").hidden=true;
   s.items=[];s.selected=null;clearDetails(s);
 }else{
   q(s,"[data-mail-auth-link]").hidden=true;
   loadFolder(s,s.folder||"INBOX");
 }
}
async function refreshStatus(s){
 if(!valid(s))return;notice(s,"Vérification de la boîte professionnelle…");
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
function setActiveFolder(s){q(s,"[data-mail-folders]").querySelectorAll("button").forEach(function(b){var selected=b.dataset.folder===s.folder;b.setAttribute("aria-pressed",String(selected));});text(s,"[data-mail-folder-title]",folders.find(function(f){return f[0]===s.folder;})?.[1]||"Réception");}
function clearDetails(s){if(!valid(s))return;s.selected=null;var panel=q(s,"[data-mail-reading]");panel.replaceChildren(node("p","Choisissez un courrier pour le lire."));q(s,".af-mail-work").classList.remove("reading-open");}
function displayRows(s){
 if(!valid(s))return;
 var list=q(s,"[data-mail-items]");list.replaceChildren();
 var query=q(s,"[data-mail-search]").value.trim().toLocaleLowerCase("fr");
 var items=s.items.filter(function(r){return !query||[r.subject,r.from,r.preview].map(String).join(" ").toLocaleLowerCase("fr").includes(query);});
 if(!items.length){list.append(node("p",query?"Aucun résultat sur cette page.":"Aucun courrier dans ce dossier."));}
 items.forEach(function(r){
   var b=button("",function(){openMessage(s,r);},"af-native-mail-row");b.setAttribute("aria-pressed",String(s.selected?.id===r.id));if(r.unread)b.classList.add("unread");
   var left=node("span"),who=node("strong",r.from||"Expéditeur non indiqué"),sub=node("span",r.subject||"(Sans objet)"),preview=node("small",r.preview||"");left.append(who,sub,preview);
   var right=node("span",date(r.date));right.className="af-native-mail-date";
   if(r.has_attachments)right.append(node("small","Pièce jointe"));
   b.append(left,right);list.append(b);
 });
 q(s,"[data-mail-more]").hidden=!s.next;
}
async function loadFolder(s,folder,more){
 if(!valid(s)||s.status!=="connected"||!folders.some(function(f){return f[0]===folder;}))return;
 var seq=++s.listSeq,token=more?s.next:null;s.folder=folder;
 if(!more){s.items=[];s.next=null;s.readSeq++;clearDetails(s);q(s,"[data-mail-search]").value="";}
 setActiveFolder(s);notice(s,"Chargement des courriers…");q(s,"[data-mail-more]").disabled=true;
 try{
   var data=await request("list",{folder:folder,page_token:token||undefined});
   if(!valid(s)||seq!==s.listSeq)return;
   var rows=Array.isArray(data?.items)?data.items:[];rows=rows.filter(function(r){return typeof r?.id==="string"&&r.id.length>0&&r.id.length<512;});
   var known=new Set(s.items.map(function(r){return r.id;}));s.items=s.items.concat(rows.filter(function(r){return !known.has(r.id);}));
   s.next=typeof data?.next_page_token==="string"?data.next_page_token:null;displayRows(s);notice(s,"");
 }catch(e){if(valid(s)&&seq===s.listSeq){displayRows(s);notice(s,safeError(e.message));}}
 finally{if(valid(s)&&seq===s.listSeq)q(s,"[data-mail-more]").disabled=false;}
}
async function openMessage(s,row){
 if(!valid(s)||s.status!=="connected")return;var seq=++s.readSeq;
 s.selected=row;displayRows(s);
 var panel=q(s,"[data-mail-reading]");panel.replaceChildren(node("p","Chargement du courrier…"));q(s,".af-mail-work").classList.add("reading-open");
 try{
   var m=await request("read",{id:row.id,draft:!!row.draft});
   if(!valid(s)||seq!==s.readSeq)return;
   if(!m||typeof m.id!=="string"||m.id!==row.id)throw Error("unavailable");
   panel.replaceChildren();
   panel.append(button("← Retour aux courriers",function(){q(s,".af-mail-work").classList.remove("reading-open");},"af-mail-mobile-back"));
   var h=node("h2",m.subject||"(Sans objet)");panel.append(h);
   var meta=node("div");meta.className="af-native-mail-meta";meta.append(node("strong",m.from||"Expéditeur non indiqué"),node("small","À : "+(Array.isArray(m.to)?m.to.join(", "):m.to||"")),node("small",date(m.date)));
   panel.append(meta);
   var body=node("div",m.body_text||"Ce courrier ne contient pas de texte affichable.");body.className="af-native-mail-text";panel.append(body);
   if(Array.isArray(m.attachments)&&m.attachments.length){var attachments=node("div");attachments.className="af-native-mail-attachments";attachments.append(node("h3","Pièces jointes"));m.attachments.forEach(function(a){var b=button(String(a.name||"Pièce jointe")+" · Télécharger",function(){downloadAttachment(s,m.id,a);});attachments.append(b);});panel.append(attachments);}
   if(m.draft)panel.append(button("Envoyer ce brouillon",function(){sendDraft(s,m.id);},"p"));
   else panel.append(button("Répondre",function(){compose(s,{to:[m.from],subject:/^re:/i.test(m.subject||"")?m.subject:"Re: "+String(m.subject||""),reply_to_id:m.id});},"p"));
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
 d.innerHTML='<h2 id="afNativeMailComposeTitle">Nouveau courrier</h2><form><label>Expéditeur<input data-c-from readonly></label><label>À<input data-c-to placeholder="nom@exemple.fr" required></label><label>Copie (facultatif)<input data-c-cc></label><label>Objet<input data-c-subject maxlength="300"></label><label>Message<textarea data-c-body rows="8"></textarea></label><p data-c-status role="status"></p><div class="af-mail-compose-actions"><button type="button" data-c-close>Fermer</button><button type="button" data-c-draft>Enregistrer le brouillon</button><button type="submit" class="p">Envoyer</button></div></form>';
 s.composer=d;document.body.append(d);
 d.querySelector("[data-c-from]").value=s.mailbox;d.querySelector("[data-c-to]").value=(initial.to||[]).join(", ");d.querySelector("[data-c-subject]").value=initial.subject||"";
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
function removeIntro(s){if(s?.intro){var el=s.intro;s.intro=null;var v=el.querySelector("video");if(v){v.pause();v.replaceChildren();v.load();}el.remove();}if(s?.introTimer){clearTimeout(s.introTimer);s.introTimer=null;}}
function playIntro(s){
 if(!valid(s)||window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)return;
 var wrap=node("div");wrap.className="af-mail-intro";wrap.setAttribute("aria-hidden","true");var video=node("video");video.muted=true;video.playsInline=true;video.preload="none";
 [[INTRO_WEBM,"video/webm"],[INTRO_MP4,"video/mp4"]].forEach(function(source){var n=node("source");n.src=source[0];n.type=source[1];video.append(n);});wrap.append(video);q(s,".af-native-mail").append(wrap);s.intro=wrap;
 function finish(){removeIntro(s);}video.addEventListener("ended",finish,{once:true});video.addEventListener("error",finish,{once:true});s.introTimer=setTimeout(finish,4200);video.play().catch(finish);
}
function close(){var s=current;current=null;serial++;if(s){removeIntro(s);closeComposer(s);s.root.replaceChildren();s.items=[];s.selected=null;}}
function open(root,options){
 if(!root||!eligible())return false;
 close();var s={root:root,owner:owner(),generation:serial,folder:"INBOX",items:[],next:null,selected:null,listSeq:0,readSeq:0,status:"loading",mailbox:"",composer:null};current=s;
 root.innerHTML='<section class="af-native-mail"><header class="af-native-mail-head"><div><h1>AfriMail</h1><p data-mail-account>Messagerie professionnelle</p></div><div class="af-mail-top-actions"><button type="button" data-mail-refresh hidden>Actualiser</button><button type="button" data-mail-compose class="p" hidden>Nouveau courrier</button><button type="button" data-mail-history>Historique interne</button><button type="button" data-mail-disconnect hidden>Délier</button></div></header><p data-mail-notice role="status" aria-live="polite"></p><section data-mail-start class="af-native-mail-start"><h2>Votre boîte professionnelle</h2><p data-mail-help>Vérification de la boîte…</p><button type="button" class="p" data-mail-connect hidden>Relier ma boîte</button><a data-mail-auth-link target="_blank" rel="noopener noreferrer" hidden>Continuer vers Lark</a><button type="button" data-mail-check>Vérifier la connexion</button></section><div data-mail-work class="af-mail-work" hidden><nav data-mail-folders class="af-native-mail-folders" aria-label="Dossiers de messagerie"></nav><section class="af-native-mail-list"><h2 data-mail-folder-title>Réception</h2><input data-mail-search type="search" placeholder="Rechercher sur cette page" aria-label="Rechercher sur cette page"><div data-mail-items></div><button type="button" data-mail-more hidden>Courriers suivants</button></section><section data-mail-reading class="af-native-mail-reading" aria-label="Courrier sélectionné"><p>Choisissez un courrier pour le lire.</p></section></div></section>';
 folders.forEach(function(f){var b=button(f[1],function(){loadFolder(s,f[0]);});b.dataset.folder=f[0];b.setAttribute("aria-pressed","false");q(s,"[data-mail-folders]").append(b);});
 q(s,"[data-mail-history]").onclick=history;q(s,"[data-mail-compose]").onclick=function(){compose(s);};q(s,"[data-mail-refresh]").onclick=function(){loadFolder(s,s.folder);};q(s,"[data-mail-connect]").onclick=function(){connect(s);};q(s,"[data-mail-check]").onclick=function(){refreshStatus(s);};q(s,"[data-mail-disconnect]").onclick=function(){disconnect(s);};q(s,"[data-mail-more]").onclick=function(){loadFolder(s,s.folder,true);};q(s,"[data-mail-search]").oninput=function(){displayRows(s);};
 refreshStatus(s);if(options?.intro)playIntro(s);return true;
}
window.AfriMail={open:open,close:close};
window.addEventListener("afriflow:verified-role",function(){if(current&&(!eligible()||current.owner!==owner()))close();});
window.dispatchEvent(new CustomEvent("afriflow:navigation-ready"));
})();
