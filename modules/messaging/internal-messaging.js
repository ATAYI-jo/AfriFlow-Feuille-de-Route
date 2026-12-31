
/* ===== Messagerie interne : envoi groupé, pièces jointes, archivage Dropbox ===== */
(function(){
var tab="in",unread=0,first=true,W=[],$=function(i){return document.getElementById(i)};
var MAX_FILES=5,MAX_FILE=350*1024*1024*1024,CHUNK=2*1024*1024,mailReturnFocus=null,mailEpoch=0,fillEpoch=0;
function T(){return window.__TABLE||"afriflow_state"} function S(){return window.__sb}
function me(){return String(loggedUserEmail||"").toLowerCase()}
function isAdm(){return window.USER_ROLE==="admin"}
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function fdt(t){return new Date(t).toLocaleString("fr-FR",{dateStyle:"short",timeStyle:"short"})}
function fsz(n){return n>=1073741824?(n/1073741824).toFixed(1).replace(".",",")+" Go":n>=1048576?(n/1048576).toFixed(1).replace(".",",")+" Mo":Math.max(1,Math.round(n/1024))+" Ko"}
function dataBlob(d){var p=d.split(","),m=/data:([^;]*)/.exec(p[0]),b=atob(p[1]),a=new Uint8Array(b.length);for(var i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return new Blob([a],{type:(m&&m[1])||"application/octet-stream"})}
function safeDropbox(f){return !!(f&&f.storage==="dropbox"&&typeof f.r==="string"&&f.r.length>0&&f.r.length<50000)}
function safeFile(f){return safeDropbox(f)||!!(f&&typeof f.d==="string"&&/^data:[^,]+,/.test(f.d))}
function previewable(f){return safeFile(f)&&(!safeDropbox(f)||/^(image\/|application\/pdf$)/.test(f.t||""))&&(/^(image\/|text\/|application\/pdf$)/.test(f.t||"")||/\.(png|jpe?g|gif|webp|svg|pdf|txt|md|csv|json|xml)$/i.test(f.n||""))}
async function mailDropbox(payload,client){
  var result=await (client||S()).functions.invoke("afrimail-dropbox",{body:payload});
  if(result.error){var detail=null;try{detail=await result.error.context?.json()}catch(e){}throw Error(detail?.error||result.error.message||"Dropbox indisponible");}
  if(!result.data||result.data.error)throw Error(result.data?.error||"Dropbox indisponible");return result.data;
}
function encodeBlock(buffer){var a=new Uint8Array(buffer),s="";for(var i=0;i<a.length;i+=16384)s+=String.fromCharCode.apply(null,a.subarray(i,i+16384));return btoa(s)}
async function uploadAttachment(file,message,rec,client,current,onProgress){
  var offset=0,ticket="",result;
  do{
    if(!current())throw Error("La session a changé.");
    var end=Math.min(offset+CHUNK,file.size),data=encodeBlock(await file.slice(offset,end).arrayBuffer());
    var payload=offset===0?{action:"start",name:file.name,mime:file.type||"application/octet-stream",size:file.size,message:message,recipients:rec,data:data}:{action:end===file.size?"finish":"append",ticket:ticket,offset:offset,data:data};
    result=await mailDropbox(payload,client);
    if(!current())throw Error("La session a changé.");
    if(result.offset!==end)throw Error("Dropbox : transfert incomplet.");
    if(result.ticket)ticket=result.ticket;offset=end;onProgress(offset,file.size);
    if(offset<file.size&&!ticket)throw Error("Dropbox : session de transfert manquante.");
  }while(offset<file.size);
  if(!result.receipt)throw Error("Dropbox : reçu de transfert manquant.");
  return {n:file.name,t:file.type||"application/octet-stream",s:file.size,storage:"dropbox",r:result.receipt};
}
async function remoteAttachmentURL(f){var account=me(),client=S(),data=await mailDropbox({action:"download",receipt:f.r},client);if(me()!==account||S()!==client)throw Error("La session a changé.");if(typeof data.url!=="string"||!/^https:\/\//.test(data.url))throw Error("Lien indisponible.");return data.url}
async function downloadAttachment(f){
  if(!safeFile(f))throw new Error("Fichier indisponible.");
  var a=document.createElement("a"),remote=safeDropbox(f);
  if(remote){a.href=await remoteAttachmentURL(f);a.target="_self";a.rel="noopener noreferrer";a.referrerPolicy="no-referrer";}
  else a.href=URL.createObjectURL(dataBlob(f.d));
  a.download=String(f.n||"piece-jointe");document.body.appendChild(a);a.click();a.remove();if(!remote)setTimeout(function(){URL.revokeObjectURL(a.href)},3000);
}
function closePreview(){var p=document.getElementById("mPreview");if(p){if(p.dataset.objectUrl)URL.revokeObjectURL(p.dataset.objectUrl);p.remove()}}
async function previewAttachment(f){
  if(!previewable(f))throw new Error("Aperçu non disponible pour ce format.");
  var remote=safeDropbox(f),src=remote?await remoteAttachmentURL(f):f.d,objectUrl="";
  if(remote&&String(f.t||"")==="application/pdf"){
    if(f.s>20*1024*1024)throw Error("PDF volumineux : téléchargez-le pour le consulter.");
    var response=await fetch(src,{referrerPolicy:"no-referrer"});if(!response.ok)throw Error("Aperçu indisponible : téléchargez le fichier.");
    objectUrl=URL.createObjectURL(new Blob([await response.blob()],{type:"application/pdf"}));src=objectUrl;
  }
  closePreview();var p=document.createElement("section");p.id="mPreview";if(objectUrl)p.dataset.objectUrl=objectUrl;p.className="m-preview";p.setAttribute("role","dialog");p.setAttribute("aria-modal","true");
  p.innerHTML='<div class="m-preview-card"><div class="m-preview-head"><b>'+esc(f.n||"Pièce jointe")+'</b><button type="button" id="mPreviewClose" aria-label="Fermer l’aperçu">Fermer</button></div><div id="mPreviewBody" class="m-preview-body"></div><div class="m-preview-actions"><button type="button" class="p" id="mPreviewDl">Télécharger</button></div></div>';
  p.tabIndex=-1;document.body.appendChild(p);p.focus({preventScroll:true});var body=document.getElementById("mPreviewBody"),type=String(f.t||"").toLowerCase();
  if(/^image\//.test(type)||/\.(png|jpe?g|gif|webp|svg)$/i.test(f.n||"")){var im=document.createElement("img");im.referrerPolicy="no-referrer";im.src=src;im.alt=f.n||"Aperçu de la pièce jointe";body.appendChild(im)}
  else if(type==="application/pdf"||/\.pdf$/i.test(f.n||"")){var fr=document.createElement("iframe");fr.src=src;fr.title=f.n||"Aperçu PDF";fr.setAttribute("sandbox","");body.appendChild(fr)}
  else {var pre=document.createElement("pre");pre.textContent=await dataBlob(f.d).text();body.appendChild(pre)}
  document.getElementById("mPreviewClose").onclick=closePreview;document.getElementById("mPreviewDl").onclick=function(){downloadAttachment(f).catch(function(e){if(window.toast)toast(e.message)})};
  p.addEventListener("click",function(e){if(e.target===p)closePreview()});
}
async function rows(p){
  var r=await S().from(T()).select("key,value").like("key",p+me()+":%").order("key",{ascending:false}).limit(200);
  if(r.error)throw r.error;
  return (r.data||[]).filter(function(x){return x.value&&(p==="msg:"?x.value.to===me():x.value.from===me())});
}
/* Read-only historical view for AfriMail. Existing RLS remains authoritative.
   Never invoke openMsg/showAtt: those may mark read or archive to Dropbox. */
function historyOwner(){
  var account=me(),client=S();if(!account||!client)throw new Error("Connexion requise.");
  return {account:account,client:client,table:T()};
}
function historyCurrent(ctx){
  if(me()!==ctx.account||S()!==ctx.client||T()!==ctx.table)throw new Error("La session a changé.");
}
function historyIdentity(v){return String(v||"").toLowerCase();}
function historyMessageId(raw){
  var m=/^(in|out):([0-9]{1,16}:[a-z0-9]{1,16})$/i.exec(String(raw||""));
  if(!m)throw new Error("Message indisponible.");
  return {direction:m[1].toLowerCase(),suffix:m[2]};
}
function historyRow(row,ctx,ident){
  var v=row&&row.value,part=ident.direction==="in"?"msg:":"sent:";
  if(!v||row.key!==part+ctx.account+":"+ident.suffix)throw new Error("Message indisponible.");
  if(ident.direction==="in"?v.to!==ctx.account:v.from!==ctx.account)throw new Error("Message indisponible.");
  return v;
}
function historySummary(v,ident){
  var d=new Date(Number(v.ts));
  return {id:ident.direction+":"+ident.suffix,subject:String(v.subject||""),from:String(v.fromName||v.from||""),sender_address:historyIdentity(v.from),
    preview:String(v.body||"").slice(0,100),date:Number.isFinite(d.getTime())?d.toISOString():"",
    unread:ident.direction==="in"&&!v.read,has_attachments:!!v.att,origin:"internal"};
}
async function historyGet(ctx,raw){
  var ident=historyMessageId(raw),part=ident.direction==="in"?"msg:":"sent:";
  var r=await ctx.client.from(ctx.table).select("key,value").eq("key",part+ctx.account+":"+ident.suffix).maybeSingle();
  historyCurrent(ctx);if(r.error)throw new Error("Lecture impossible.");
  return {ident:ident,value:historyRow(r.data,ctx,ident)};
}
function historyRecipients(v){
  return String(v.to||"").split(",").map(function(s){return s.trim().toLowerCase();}).filter(Boolean);
}
async function historyAttachments(ctx,message){
  var v=message.value,ident=message.ident;
  if(!v.att)return [];
  // Only the exact attachment possessed by this message, never arbitrary att keys.
  if(v.att!==ident.suffix)throw new Error("Pièce jointe indisponible.");
  var r=await ctx.client.from(ctx.table).select("value").eq("key","att:"+ident.suffix).maybeSingle();
  historyCurrent(ctx);var a=r.data&&r.data.value;
  if(r.error||!a||historyIdentity(a.from)!==historyIdentity(v.from)||Number(a.ts)!==Number(v.ts)||!Array.isArray(a.to)||!Array.isArray(a.files))throw new Error("Pièce jointe indisponible.");
  var permitted=a.to.map(historyIdentity);
  if(ident.direction==="in"?permitted.indexOf(ctx.account)===-1:
     historyIdentity(a.from)!==ctx.account||historyRecipients(v).some(function(s){return permitted.indexOf(s)===-1;}))throw new Error("Pièce jointe indisponible.");
  return a.files.map(function(file,i){return {file:file,id:"file:"+i};}).filter(function(x){return safeFile(x.file);});
}
window.AfriInternalHistory=Object.freeze({
  list:async function(folder){
    if(["INTERNAL_IN","INTERNAL_OUT","INTERNAL_URGENT"].indexOf(folder)===-1)throw new Error("Dossier indisponible.");
    var ctx=historyOwner(),direction=folder==="INTERNAL_OUT"?"out":"in",prefix=direction==="out"?"sent:":"msg:";
    var data=await rows(prefix);historyCurrent(ctx);
    var result=data.reduce(function(items,row){
      try{
        if(typeof row.key!=="string"||row.key.indexOf(prefix+ctx.account+":")!==0)return items;
        var ident=historyMessageId(direction+":"+row.key.slice((prefix+ctx.account+":").length)),v=historyRow(row,ctx,ident);
        if(direction==="in"&&isUrgent(v)!==(folder==="INTERNAL_URGENT"))return items;
        items.push(historySummary(v,ident));
      }catch(e){}
      return items;
    },[]);
    result.sort(function(a,b){return Date.parse(b.date)-Date.parse(a.date);});
    return {items:result};
  },
  read:async function(raw){
    var ctx=historyOwner(),message=await historyGet(ctx,raw),v=message.value,files=[];
    // Message remains readable if a referenced attachment was removed or cannot be authorized.
    var attachmentUnavailable=false;
    try{files=await historyAttachments(ctx,message);}catch(e){if(v.att)attachmentUnavailable=true;}
    historyCurrent(ctx);
    return Object.assign(historySummary(v,message.ident),{to:historyRecipients(v),body_text:String(v.body||""),
      attachments:files.map(function(x){return {id:x.id,name:String(x.file.n||"Pièce jointe"),size:Number(x.file.s)||0,type:String(x.file.t||"application/octet-stream")};}),
      attachment_unavailable:attachmentUnavailable});
  },
  markRead:async function(raw){
    var ctx=historyOwner(),message=await historyGet(ctx,raw);
    if(message.ident.direction!=="in"||message.value.read)return;
    historyCurrent(ctx);
    var result=await ctx.client.from(ctx.table).update({value:Object.assign({},message.value,{read:true})}).eq("key","msg:"+ctx.account+":"+message.ident.suffix);
    historyCurrent(ctx);if(result.error)throw result.error;
    poll();
  },
  download:async function(raw,attachmentId){
    if(!/^file:[0-4]$/.test(String(attachmentId||"")))throw new Error("Pièce jointe indisponible.");
    var ctx=historyOwner(),message=await historyGet(ctx,raw),files=await historyAttachments(ctx,message);
    historyCurrent(ctx);
    var found=files.find(function(x){return x.id===attachmentId;});
    if(!found)throw new Error("Pièce jointe indisponible.");
    await downloadAttachment(found.file);
    return true;
  }
});
function publishUnread(account,count){window.dispatchEvent(new CustomEvent("afriflow:internal-unread",{detail:{account:account,count:count}}))}
async function exactUnread(account,client){
  // Owner-only read of count; no new permissions and no message bodies.
  var result=await client.from(T()).select("key",{count:"exact",head:true}).like("key","msg:"+account+":%").eq("value->>to",account).or("value->>read.is.null,value->>read.eq.false");
  if(account!==me()||client!==S())return;
  publishUnread(account,!result.error&&Number.isInteger(result.count)?result.count:0);
}
async function poll(){
  if(!me()||!S()){first=true;unread=0;window.MSG_UNREAD=0;return}
  try{
    var account=me(),client=S();exactUnread(account,client).catch(function(){if(account===me()&&client===S())publishUnread(account,0)});var inbox=await rows("msg:");if(account!==me())return;updateUrgentCount(inbox,account);
    var n=inbox.filter(function(x){return !x.value.read}).length;
    if(n>unread&&!first&&window.toast)toast("Nouveau message reçu");
    first=false;unread=n;window.MSG_UNREAD=n;
    var b=document.querySelector('.nv[data-id="messages"]');if(b&&!b.querySelector("[data-mail-nav-count]"))b.textContent=(b.hasAttribute("data-afrimail-history")?"Historique messagerie interne":"Messagerie")+(n?" ("+n+")":"");
    if($("msgList"))window.renMsg(true);
  }catch(e){}
}
function msgHost(){
  var h=$("msgBox");if(h)return h;
  mailReturnFocus=document.activeElement;
  var layer=document.createElement("div");layer.id="afMailLayer";
  h=document.createElement("section");h.id="msgBox";h.className="msg-box";h.tabIndex=-1;
  h.setAttribute("role","dialog");h.setAttribute("aria-modal","true");h.setAttribute("aria-label","Messagerie AfriFlow");
  layer.appendChild(h);document.body.appendChild(layer);
  document.body.classList.add("af-mail-open");
  return h;
}
function closeMessages(restore){
  ++mailEpoch;++fillEpoch;closePreview();
  var layer=$("afMailLayer");if(layer)layer.remove();
  else {var h=$("msgBox");if(h)h.remove();}
  document.body.classList.remove("af-mail-open");
  if(restore!==false){var target=mailReturnFocus;if(!target||!target.isConnected||!target.getClientRects().length)target=$("menuBtn");if(target&&target.getClientRects().length)target.focus({preventScroll:true});}
  mailReturnFocus=null;
}
window.AfriCloseMessages=closeMessages;
document.addEventListener("keydown",function(e){
  var layer=$("afMailLayer");if(!layer||$("afModal")||$("xm")&&$("xm").classList.contains("on")||$("auth-screen")&&!$("auth-screen").classList.contains("off")||$("afPwaHelp")&&!$("afPwaHelp").hidden)return;
  var dialog=$("mPreview")||$("msgBox");
  if(e.key==="Escape"){e.preventDefault();e.stopImmediatePropagation();if($("mPreview")){closePreview();$("msgBox").focus({preventScroll:true});}else closeMessages();return;}
  if(e.key!=="Tab")return;
  var items=Array.from(dialog.querySelectorAll('button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex="0"]')).filter(function(n){return n.getClientRects().length;});
  if(!items.length){e.preventDefault();dialog.focus();return;}
  if(!dialog.contains(document.activeElement)||e.shiftKey&&document.activeElement===items[0]||!e.shiftKey&&document.activeElement===items[items.length-1]){e.preventDefault();(e.shiftKey?items[items.length-1]:items[0]).focus();}
},true);
var urgentCount=null,urgentAccount="";
function updateUrgentCount(messages,account){
  if(account!==me())return;
  urgentAccount=account;
  urgentCount=messages.filter(function(row){return isUrgent(row.value)}).length;
  if($("mUrgentCount"))$("mUrgentCount").textContent=" ("+urgentCount+")";
}
function folderButton(value,id,label){
  var selected=tab===value;
  return '<button type="button" id="'+id+'" data-folder="'+value+'" aria-pressed="'+selected+'" class="'+(selected?"on":"")+'">'+label+'</button>';
}
function shell(){
  var h=msgHost();++mailEpoch;
  h.innerHTML='<div class="toolbar"><b>Messagerie</b><button type="button" id="mClose" aria-label="Fermer la messagerie">Fermer</button></div>'
    +'<div class="mail-actions"><button type="button" class="p" id="mNew">Nouveau message</button>'
    +(isAdm()&&window.DBX?'<button type="button" id="mDbx">Dropbox '+(DBX.ready()?"connecté":"à connecter")+'</button>':'')+'</div>'
    +'<div class="auth-tabs" role="group" aria-label="Dossier">'
    +folderButton("urgent","mUrgent",'Urgent<span id="mUrgentCount">'+(urgentAccount===me()?" ("+urgentCount+")":"")+'</span>')
    +folderButton("in","mIn","Réception")+folderButton("out","mOut","Envoyés")+'</div>'
    +'<div class="dgrid" id="msgList"><p>Chargement…</p></div>';
  h.onclick=function(e){
    var b=e.target.closest("button"),c=e.target.closest(".dcard");
    if(b&&b.id==="mClose")closeMessages();
    else if(b&&b.id==="mNew")compose();
    else if(b&&b.id==="mDbx"&&window.DBX)DBX.dialog();
    else if(b&&b.dataset.folder){tab=b.dataset.folder;window.renMsg();$(b.id).focus({preventScroll:true})}
    else if(c&&$("msgList"))openMsg(+c.dataset.i);
  };
}
var urgentPrefix=/^\s*urgent\s*[·:–—-]\s*/i;
function isUrgent(v){
  return v.urgent===true || (v.urgent==null && urgentPrefix.test(v.subject||""));
}
function messageTitle(v){
  var subject=String(v.subject||"");
  if(isUrgent(v))subject=subject.replace(urgentPrefix,"");
  return esc(subject||"(sans objet)");
}
function urgentBadge(v){
  return isUrgent(v)?'<span class="mail-urgent-badge">Urgent</span> ':"";
}
async function fill(){
  var box=$("msgList"),request=++fillEpoch,selectedTab=tab,account=me(),L;if(!box)return;
  try{L=await rows(selectedTab==="out"?"sent:":"msg:")}catch(e){if(box.isConnected&&request===fillEpoch)box.textContent="Lecture impossible : "+(e.message||e);return}
  if(!box.isConnected||box!==$("msgList")||request!==fillEpoch||selectedTab!==tab||account!==me())return;
  if(selectedTab!=="out"){
    updateUrgentCount(L,account);
    L=L.filter(function(row){return isUrgent(row.value)===(selectedTab==="urgent")});
  }
  W=L.sort(function(a,b){return Number(b.value.ts)-Number(a.value.ts)});
  var cards=W.map(function(row,i){
    var v=row.value,who=tab!=="out"?(v.fromName||v.from):v.to;
    return '<button type="button" class="dcard'+(isUrgent(v)?' mail-urgent':'')+'" data-i="'+i+'">'
      +urgentBadge(v)+(tab!=="out"&&!v.read?'<span class="mail-unread">Non lu</span>':'')
      +'<b>'+messageTitle(v)+'</b><small>'+(tab!=="out"?"De : ":"À : ")+esc(who)+' · '+fdt(v.ts)+'</small><small>'
      +(v.nf?"Pièce jointe · ":"")+esc(String(v.body||"").slice(0,90))+'</small></button>';
  });
  var empty=selectedTab==="urgent"?"Aucun message urgent.":selectedTab==="out"?"Aucun message envoyé.":"Aucun message reçu dans ce dossier.";
  box.innerHTML=cards.join("")||'<p>'+empty+'</p>';
}
window.AfriOpenInternalCompose=function(initialRecipients){
  if(me()&&S())return compose(null,null,true,Array.isArray(initialRecipients)?initialRecipients:[]);
};
window.renMsg=function(silent){if(!me()||!S())return;if(silent){if($("msgList"))fill();return;}var opened=!!$("msgBox");shell();if(!opened)$("msgBox").focus({preventScroll:true});fill()};

async function showAtt(v,x){
  var box=$("mAtt");if(!box||!v.att)return;
  var r=await S().from(T()).select("value").eq("key","att:"+v.att).maybeSingle();
  if(!box.isConnected||box!==$("mAtt"))return;
  var fs=(r.data&&r.data.value&&r.data.value.files)||[];
  if(r.error||!fs.length){box.innerHTML='<small style="color:var(--muted)">Pièces jointes indisponibles.</small>';return}
  box.innerHTML='<h4 style="margin:14px 0 6px;font-family:var(--font-family)">Pièces jointes ('+fs.length+')</h4>'+fs.map(function(f,i){return '<div class="file-row"><div><b>'+esc(f.n||"Fichier")+'</b><small style="color:var(--muted)"> · '+fsz(f.s)+'</small></div><div class="file-actions">'+(previewable(f)?'<button type="button" data-mpreview="'+i+'">Aperçu</button>':'')+'<button type="button" data-mdownload="'+i+'">Télécharger</button></div></div>'}).join("")+'<div id="mDbxNote" style="font-size:.85rem;color:var(--muted);margin-top:6px"></div>';
  box.onclick=function(e){var b=e.target.closest("button");if(!b)return;var i=+(b.dataset.mpreview||b.dataset.mdownload);try{if(b.dataset.mpreview!==undefined)previewAttachment(fs[i]).catch(function(x){if(window.toast)toast(x.message||String(x))});else downloadAttachment(fs[i]).catch(function(x){if(window.toast)toast(x.message||String(x))})}catch(x){if(window.toast)toast(x.message||String(x))}};
  if(fs.some(safeDropbox)){var note=$("mDbxNote");if(note)note.textContent="✔ Nouvelles pièces jointes conservées dans Dropbox.";return;}
  if(tab!=="out"&&isAdm()&&window.DBX){
    var nt=$("mDbxNote");
    if(!DBX.ready()){nt.textContent="Dropbox non connecté : utilisez le bouton « ☁ Dropbox » pour archiver automatiquement les pièces jointes.";return}
    if(v.dbxAt){nt.textContent="✔ Déjà archivées dans Dropbox ("+fdt(v.dbxAt)+").";return}
    try{
      nt.textContent="Envoi dans Dropbox…";
      for(var i=0;i<fs.length;i++)await DBX.upload("Messagerie/"+(v.fromName||v.from),fs[i].n,dataBlob(fs[i].d));
      v.dbxAt=Date.now();S().from(T()).update({value:v}).eq("key",x.key);
      if($("mDbxNote"))$("mDbxNote").textContent="✔ Archivées dans Dropbox (dossier Messagerie).";
    }catch(e){if($("mDbxNote"))$("mDbxNote").textContent="Archivage Dropbox impossible : "+(e.message||e)}
  }
}
var pendingKey="afriflow.pendingMessage",pendingId=new URLSearchParams(location.search).get("message")||"";
try {
  if(pendingId && pendingId.length<=240) sessionStorage.setItem(pendingKey,pendingId);
  else pendingId=sessionStorage.getItem(pendingKey)||"";
} catch(e){}
window.AfriHasLinkedMessage=function(){return !!pendingId && pendingId.length<=240;};
window.AfriOpenLinkedMessage=async function(){
  if(!window.AfriHasLinkedMessage()||!me()||!S())return;
  var id=pendingId,account=me();
  pendingId="";
  try {
    var r=await S().from(T()).select("key,value").eq("key","msg:"+account+":"+id).maybeSingle();
    if(me()!==account)return;
    if(r.error)throw r.error;
    if(!r.data||String(r.data.value.to).toLowerCase()!==account){
      if(window.toast)toast("Ce message est indisponible pour le compte connecté.");
    } else {
      tab=isUrgent(r.data.value)?"urgent":"in"; W=[r.data]; openMsg(0,true);
      $("msgBox").focus({preventScroll:true});
    }
    try{sessionStorage.removeItem(pendingKey);}catch(e){}
    var url=new URL(location.href);url.searchParams.delete("message");history.replaceState(history.state,"",url);
  } catch(e){pendingId=id;if(window.toast)toast("Lecture impossible. Rechargez la page pour réessayer.");}
};
window.addEventListener("afriflow:verified-role",function(){if(me())window.AfriOpenLinkedMessage();});
function openMsg(i,linked){
  var x=W[i];if(!x)return;var v=x.value,h=msgHost();++mailEpoch;
  var grp=v.group&&v.group.length>1?'<p style="color:var(--muted);margin:0 0 8px;font-size:.9rem">Envoyé à '+v.group.length+' personnes : '+esc(v.group.join(", "))+'</p>':'';
  h.innerHTML='<div class="toolbar"><b>'+urgentBadge(v)+messageTitle(v)+'</b><div class="toolbar-actions"><button type="button" id="mBack">'+(linked?"Fermer":"← Retour")+'</button>'+(tab!=="out"&&!linked?'<button type="button" class="p" id="mRep">Répondre</button>':'')+'</div></div><div class="journal-article" id="mRead"><p style="color:var(--muted);margin-top:0">'+(tab!=="out"?"De : "+esc(v.fromName||v.from)+" ("+esc(v.from)+")":"À : "+esc(v.to))+' · '+fdt(v.ts)+'</p>'+grp+'<div style="white-space:pre-wrap;overflow-wrap:anywhere">'+esc(v.body)+'</div>'+(v.att?'<div id="mAtt"><small style="color:var(--muted)">Chargement des pièces jointes…</small></div>':'')+'</div>';
  // Resolve institutional display addresses from the server; never alter routing keys.
  var readPane=$("mRead"),readOwner=me(),readEpoch=mailEpoch,readTab=tab,recipients=String(v.to||"").split(",").map(function(a){return a.trim()}).filter(Boolean);
  if(window.AFRI?.listProfessionalAddresses)window.AFRI.listProfessionalAddresses([v.from].concat(recipients,Array.isArray(v.group)?v.group:[])).then(function(rows){
    if(readOwner!==me()||readEpoch!==mailEpoch||readPane!==$("mRead")||!readPane?.isConnected)return;
    var mapped=new Map(rows.map(function(r){return [String(r.email||"").toLowerCase(),r.professional_email]}));
    function address(a){return mapped.get(String(a||"").toLowerCase())||a}
    var head=readPane.firstElementChild;
    if(head)head.textContent=(readTab!=="out"?"De : "+String(v.fromName||v.from)+" ("+address(v.from)+")":"À : "+recipients.map(address).join(", "))+" · "+fdt(v.ts);
    if(Array.isArray(v.group)&&v.group.length>1&&head?.nextElementSibling)head.nextElementSibling.textContent="Envoyé à "+v.group.length+" personnes : "+v.group.map(address).join(", ");
  }).catch(function(){});
  $("mBack").onclick=function(){if(linked)closeMessages();else window.renMsg()};
  if($("mRep"))$("mRep").onclick=function(){compose(v.from,"Re : "+String(v.subject||"").replace(/^Re : /,""))};
  if(tab!=="out"&&!v.read){v.read=true;S().from(T()).update({value:v}).eq("key",x.key).then(function(){poll()})}
  if(v.att)showAtt(v,x).catch(function(){if($("mAtt"))$("mAtt").textContent="Pièces jointes indisponibles."});
}
async function compose(to,subj){
  var embedded=arguments[2]===true,initialRecipients=embedded&&Array.isArray(arguments[3])?arguments[3]:[];
  var h=msgHost(),U=[],F=[],sel={},epoch=++mailEpoch,owner=me();
  try{U=await AFRI.listMembers(embedded?"mail-annuaire":undefined)}catch(e){if(window.toast)toast("Annuaire indisponible.")}
  if(!h.isConnected||epoch!==mailEpoch||!owner||me()!==owner)return;
  U=U.filter(function(u){return u.email&&u.email!==me()});
  if(embedded){
    var seen=new Set();
    U=U.filter(function(u){var address=String(u.email).trim().toLowerCase();if(!address||address===owner||seen.has(address))return false;seen.add(address);return true;});
  }
  if(to)sel[to]=1;
  // Directory targets never become new recipients: intersect with the freshly
  // fetched existing selector set before preselecting (no new permission).
  if(embedded){
    var requested=new Set(initialRecipients.map(function(v){return String(v||"").toLowerCase();}));
    U.forEach(function(u){if(requested.has(String(u.email).toLowerCase()))sel[u.email]=1;});
  }
  function recipientName(u){
    var name=String(u.display_name||[u.first_name,u.last_name].filter(Boolean).join(" ")||u.name||"").trim();
    return name&&!name.includes("@")?name:"Membre AfriFlow";
  }
  h.innerHTML='<div class="toolbar"><b>Nouveau message</b><div class="toolbar-actions"><button type="button" id="mBack">← Annuler</button></div></div><div class="journal-article"><div class="fm">'
  +'<label for="mQ">Destinataires <span id="mCnt" style="font-weight:400"></span></label>'
  +'<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:6px"><input id="mQ" placeholder="'+(embedded?"Rechercher un membre…":"Rechercher un nom ou un email…")+'" style="flex:1;min-width:160px" autocomplete="off"><button type="button" id="mAll">Tout sélectionner</button><button type="button" id="mNone">Aucun</button></div>'
  +'<div id="mList" style="max-height:210px;overflow:auto;border:1px solid var(--line);border-radius:10px;padding:8px"></div>'
  +'<label for="mSubj">Objet</label><input id="mSubj" maxlength="120">'
  +'<label for="mBody">Message</label><textarea id="mBody" rows="8" maxlength="5000"></textarea>'
  +'<label for="mFiles">Pièces jointes <span style="font-weight:400">(5 max · transfert automatique vers Dropbox)</span></label><input type="file" id="mFiles" multiple><div id="mFl" style="margin-top:6px"></div>'
  +'<p class="profile-note">Envoyer transmet aussi une notification par courriel depuis votre adresse professionnelle reliée, ou le service AfriFlow si aucune boîte n’est reliée. Le message interne reste disponible même si la notification échoue.</p>'
  +'<div id="mErr" role="alert" style="color:#c0392b;min-height:1.2em"></div><button type="button" class="p" id="mSend">Envoyer</button></div></div>';
  if(subj)$("mSubj").value=subj;
  var search=$("mQ"),list=$("mList"),searchTimer=null,canDefer="inert" in list;
  function currentSearch(){return h.isConnected&&epoch===mailEpoch&&owner===me()&&$("mQ")===search&&$("mList")===list}
  function drawList(){
    if(searchTimer!==null){clearTimeout(searchTimer);searchTimer=null}
    if(!currentSearch())return;
    if(canDefer)list.inert=false;list.removeAttribute("aria-busy");
    var q=search.value.trim().toLowerCase();
    var L=U.filter(function(u){return !q||recipientQuery(u).indexOf(q)>-1});
    $("mList").innerHTML=L.length?L.map(function(u){
      // Embedded composer labels and values contain no personal addresses.
      var value=embedded?String(U.indexOf(u)):u.email;
      return '<label class="rq"><input type="checkbox" value="'+esc(value)+'"'+(sel[u.email]?' checked':'')+'> '+(embedded?esc(recipientName(u))+(u.professional_email?' · '+esc(u.professional_email):''):esc(u.name||u.professional_email||u.email)+(u.name&&u.name!==u.email?' · '+esc(u.professional_email||u.email):''))+'</label>';
    }).join(""):'<small style="color:var(--muted)">'+(U.length?"Aucun résultat.":"Aucun autre compte inscrit pour le moment.")+'</small>';
    cnt();
  }
  function cnt(){var n=Object.keys(sel).length;$("mCnt").textContent=n?"· "+n+" sélectionné"+(n>1?"s":""):""}
  function recipientQuery(u){return (embedded?recipientName(u)+" "+String(u.professional_email||""):String(u.name||"")+" "+String(u.professional_email||u.email)).toLowerCase();}
  list.onchange=function(e){
    var c=e.target;if(!currentSearch()||searchTimer!==null||c.type!=="checkbox")return;
    var recipient=embedded&&/^\d+$/.test(c.value)?U[+c.value]?.email:embedded?null:c.value;
    if(!recipient)return;if(c.checked)sel[recipient]=1;else delete sel[recipient];cnt();
  };
  search.oninput=function(){
    if(!currentSearch())return;
    if(!canDefer||!search.value.trim()){drawList();return}
    if(searchTimer!==null)clearTimeout(searchTimer);
    list.inert=true;list.setAttribute("aria-busy","true");
    searchTimer=setTimeout(drawList,150);
  };
  search.onblur=function(){if(searchTimer!==null)drawList()};
  search.addEventListener("keydown",function(e){if(e.key==="Enter"&&searchTimer!==null){e.preventDefault();drawList()}});
  $("mAll").onclick=function(){var q=$("mQ").value.trim().toLowerCase();U.forEach(function(u){if(!q||recipientQuery(u).indexOf(q)>-1)sel[u.email]=1});drawList()};
  $("mNone").onclick=function(){sel={};drawList()};
  drawList();
  function drawFiles(){
    var tot=F.reduce(function(a,f){return a+f.size},0);
    $("mFl").innerHTML=F.map(function(f,i){return '<div class="file-row"><div>'+esc(f.name)+' <small style="color:var(--muted)">'+fsz(f.size)+'</small></div><button type="button" class="danger" data-rf="'+i+'">Retirer</button></div>'}).join("")+(F.length?'<small style="color:var(--muted)">Total : '+fsz(tot)+' · Dropbox</small>':'');
  }
  $("mFl").onclick=function(e){var b=e.target.closest("button[data-rf]");if(b){F.splice(+b.dataset.rf,1);drawFiles()}};
  $("mFiles").onchange=function(){
    var err="";
    Array.prototype.slice.call(this.files).forEach(function(f){
      if(F.length>=MAX_FILES)err="5 fichiers maximum par message.";
      else if(f.size>MAX_FILE)err="Ce fichier dépasse la limite technique Dropbox par fichier (350 Go).";
      else F.push(f);
    });
    this.value="";$("mErr").textContent=err;drawFiles();
  };
  $("mBack").onclick=function(){if(embedded)closeMessages();else window.renMsg()};
  $("mSend").onclick=async function(){
    if(!currentSearch())return;
    var rec=Object.keys(sel),s=$("mSubj").value.trim().slice(0,120),b=$("mBody").value.trim().slice(0,5000),btn=this;
    if(!rec.length||!b){$("mErr").textContent="Choisissez au moins un destinataire et écrivez un message.";return}
    btn.disabled=true;$("mErr").textContent="";
    var client=S(),controls=Array.from(h.querySelectorAll("input,textarea,button")).filter(function(el){return el!==btn&&!el.disabled;});controls.forEach(function(el){el.disabled=true;});
    try{
      var ts=Date.now(),k=ts+":"+Math.random().toString(36).slice(2,10),now=new Date().toISOString(),files=[];
      for(var i=0;i<F.length;i++){
        var number=i+1;
        files.push(await uploadAttachment(F[i],k,rec,client,currentSearch,function(done,total){
          if(currentSearch())$("mErr").textContent="Transfert Dropbox "+number+"/"+F.length+" : "+(total?Math.round(done/total*100):100)+" %";
        }));
      }
      if(!currentSearch())return;
      var base={from:me(),fromName:USER_NAME||me(),subject:s,body:b,ts:ts,read:false,notification_route:"professional"};
      if(files.length){base.att=k;base.nf=files.length}
      var out=[{key:"sent:"+me()+":"+k,value:Object.assign({},base,{to:rec.join(", "),read:true,group:rec.length>1?rec:undefined}),updated_at:now}];
      rec.forEach(function(t){out.push({key:"msg:"+t+":"+k,value:Object.assign({},base,{to:t,group:rec.length>1?rec:undefined}),updated_at:now})});
      if(files.length)out.push({key:"att:"+k,value:{files:files,from:me(),to:rec,ts:ts},updated_at:now});
      var r=await S().from(T()).insert(out);
      if(r.error)throw r.error;
      if(window.AfriFlowPush&&window.AfriFlowPush.notifyMessage)window.AfriFlowPush.notifyMessage(k).catch(function(){});
      if(window.toast)toast(rec.length>1?"Message envoyé à "+rec.length+" personnes":"Message envoyé");
      if(h.isConnected&&epoch===mailEpoch){if(embedded){closeMessages();window.dispatchEvent(new CustomEvent("afrimail:internal-sent"));}else{tab="out";window.renMsg();}}
    }catch(e){btn.disabled=false;if(h.isConnected&&epoch===mailEpoch&&$("mErr"))$("mErr").textContent="Envoi impossible : "+(e.message||e)}finally{controls.forEach(function(el){if(el.isConnected)el.disabled=false;});}
  };
}
var prev=window.onRole;
window.onRole=function(){if(prev)prev();setTimeout(poll,1500)};
setInterval(poll,25000);
if(loggedUserEmail)setTimeout(poll,1500);
})();
