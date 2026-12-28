
(function(){
"use strict";
var $=function(id){return document.getElementById(id)},portraitVariants=["01","02","03","04","05","06"],hairVariants=[],current=null,chosen={kind:"dicebear",value:""};
for(var hairIndex=1;hairIndex<=48;hairIndex++)hairVariants.push("variant"+(hairIndex<10?"0":"")+hairIndex);
function esc(s){return String(s==null?"":s).replace(/[&<>\"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function photo(v){return typeof v==="string"&&/^data:image\/(png|jpe?g|webp);base64,/i.test(v)}
function cleanColor(v,fallback){return /^[0-9a-f]{6}$/i.test(String(v||""))?String(v).toLowerCase():fallback}
function diceConfig(value){
  var defaults={seed:"afriflow",hairVariant:"",hairColor:"2c1b18",skinColor:"f2d3b1",backgroundColor:"e8f2ec",glasses:false,earrings:false,flowers:false,flip:false,custom:false},raw=null;
  if(typeof value==="string"&&value){try{raw=JSON.parse(value)}catch(e){defaults.seed=value}}
  if(raw&&typeof raw==="object"&&typeof raw.seed==="string"){
    defaults.seed=raw.seed||defaults.seed;defaults.hairVariant=hairVariants.indexOf(raw.hairVariant)>=0?raw.hairVariant:"";defaults.hairColor=cleanColor(raw.hairColor,defaults.hairColor);defaults.skinColor=cleanColor(raw.skinColor,defaults.skinColor);defaults.backgroundColor=cleanColor(raw.backgroundColor,defaults.backgroundColor);defaults.glasses=raw.glasses===true;defaults.earrings=raw.earrings===true;defaults.flowers=raw.flowers===true;defaults.flip=raw.flip===true;defaults.custom=true;
  }
  return defaults;
}
function diceValue(c){return c&&c.custom?JSON.stringify({v:1,seed:c.seed,hairVariant:c.hairVariant||"",hairColor:c.hairColor,skinColor:c.skinColor,backgroundColor:c.backgroundColor,glasses:!!c.glasses,earrings:!!c.earrings,flowers:!!c.flowers,flip:!!c.flip}):String((c&&c.seed)||"afriflow")}
function avatarSource(kind,value){return window.AfriAvatar?window.AfriAvatar.source(kind,value):(kind==="photo"&&typeof value==="string"&&value.length<=3000000&&/^data:image\/(?:png|jpe?g|webp);base64,[A-Za-z0-9+/]+={0,2}$/i.test(value)?value:"");}
function avatar(kind,value,label){
  var src=avatarSource(kind,value),name=label||"Membre AfriFlow";
  if(src)return '<span class="pf-avatar'+(kind==="dicebear"?' pf-dicebear':'')+'"><img src="'+esc(src)+'" alt="'+esc(name)+'" referrerpolicy="no-referrer"></span>';
  var initials=String(name).trim().split(/\s+/).slice(0,2).map(function(x){return x[0]||""}).join("").toUpperCase()||"A";
  return '<span class="pf-avatar pf-avatar-initials" aria-label="'+esc(name)+'"><span>'+esc(initials)+'</span></span>';
}
var profileViewRun=0;
function close(){profileViewRun++;$("profileMain").removeAttribute("aria-busy");var p=$("profilePanel");p.classList.remove("member-hub-mode");p.classList.remove("open");p.setAttribute("aria-hidden","true");document.body.classList.remove("af-profile-open");var b=$("profileOpen");if(b)b.focus()}
function dayText(d){var n=Math.ceil((new Date(d).getTime()-Date.now())/86400000);return n<0?"Le délai est dépassé.":n===0?"Le délai se termine aujourd’hui.":"Il reste "+n+" jour"+(n>1?"s":"")+"."}
function localName(){return String(window.USER_NAME||"").trim().split(/\s+/)[0]||""}
function shareholderProfileRequired(){var market=window.afriMarketSession||{};return market.requested_role==="shareholder"||["shareholder_pending","shareholder_approved"].indexOf(market.access_mode)>=0}
function updateHeader(p,d,user){
  var first=(p&&p.first_name)||localName(),g=$("sideGreeting"),a=$("sideAvatar"),b=$("profileOpen");
  if(user?.id && memberWorkspace() && String(user.email||"").trim().toLowerCase()===profileEmail()){
    menuIdentity={id:user.id,name:first,job:p?.job_title||d?.job_title||menuIdentity?.job,
      photo:avatarSource(d?.avatar_kind,d?.avatar_value)};
    renderCardEntry();
  }
  if(g)g.textContent=first?"Hey "+first:"Hey";
  if(a){a.dataset.profileOwner=String(user&&user.email||"").trim().toLowerCase();a.innerHTML=avatar(d?.avatar_kind,d?.avatar_value,first);}
  const portrait=a?.querySelector("img");
  if(portrait)portrait.addEventListener("error",function(){
    if(!a.contains(portrait))return;
    const fallback=document.createElement("span");
    fallback.textContent=first.slice(0,1).toUpperCase()||"A";
    fallback.style.cssText="display:grid;place-items:center;width:100%;height:100%;background:#c9e6d8;color:#175c39;font-weight:700;font-size:26px";
    portrait.replaceWith(fallback);
  },{once:true});
  var incomplete=shareholderProfileRequired()&&!(p&&p.profile_completed_at);if(b)b.classList.toggle("needs-profile",!!window.loggedUserEmail&&incomplete);
  updateReminder(incomplete,p&&p.profile_due_at);
  updateIdentityCapsule(p||{},d||{},user);
}
function updateReminder(incomplete,due){
  var r=$("profileReminder");if(!r){r=document.createElement("button");r.type="button";r.id="profileReminder";r.className="profile-reminder";r.onclick=open;document.body.appendChild(r)}
  r.hidden=!incomplete||!window.loggedUserEmail;if(r.hidden)return;
  r.innerHTML='<svg class="ic" aria-hidden="true"><use href="#i-user"/></svg><span><strong>Profil à compléter</strong><span>'+esc(dayText(due||new Date(Date.now()+15*86400000).toISOString()))+' Cliquez pour ouvrir le questionnaire.</span></span>';
}
// The sidebar only needs five columns. Keep private form data out of
// the startup path; load it only on an explicit profile opening.
var HEADER_PROFILE_FIELDS="first_name,profile_completed_at,profile_due_at";
var HEADER_DIRECTORY_FIELDS="avatar_kind,avatar_value";
var FORM_PROFILE_FIELDS="first_name,last_name,email,phone,address,birth_date,country,country_code,city,job_title,department,organization,languages,emergency_name,emergency_phone,profile_completed_at,profile_due_at";
var FORM_DIRECTORY_FIELDS="avatar_kind,avatar_value,job_title,department,organization,country,country_code,city,bio";
var sessionOwner="",sessionGeneration=0,headerOwner="",headerPending=null,headerRevision=0;
function profileEmail(){return String(window.loggedUserEmail||"").trim().toLowerCase()}
function resetProfileSession(owner){
  removeIdentityCapsule();
  menuIdentity=null;memberAccess=null;cardCheck++;$("afMemberEntry")?.remove();$("side")?.removeAttribute("data-member-menu");
  sessionOwner=owner;sessionGeneration++;headerRevision++;headerOwner="";headerPending=null;current=null;chosen={kind:"dicebear",value:""};
}
function profileSession(){
  var owner=profileEmail();
  if(sessionOwner!==owner){resetProfileSession(owner);renderCardEntry();}
  return {owner:owner,generation:sessionGeneration};
}
function sameProfileSession(session){
  return !!session.owner&&session.owner===profileEmail()&&session.generation===sessionGeneration;
}
async function profileRows(full,session){
  var sb=window.__sb;if(!sb||!sameProfileSession(session))throw new Error("Connectez-vous pour consulter votre profil.");
  var u=await sb.auth.getUser();
  if(u.error||!u.data.user||String(u.data.user.email||"").trim().toLowerCase()!==session.owner||!sameProfileSession(session))throw new Error("Session introuvable.");
  var user=u.data.user;
  // Both projections are keyed by the already verified user ID, not by each
  // other's results. Keep session checks on both sides of the parallel wait.
  if(window.__sb!==sb||!sameProfileSession(session))throw new Error("Session expirée.");
  var results=await Promise.all([
    sb.from("afriflow_profiles").select(full?FORM_PROFILE_FIELDS:HEADER_PROFILE_FIELDS).eq("user_id",user.id).maybeSingle(),
    sb.from("afriflow_member_directory").select(full?FORM_DIRECTORY_FIELDS:HEADER_DIRECTORY_FIELDS).eq("user_id",user.id).maybeSingle()
  ]),pr=results[0],di=results[1];
  if(window.__sb!==sb||!sameProfileSession(session))throw new Error("Session expirée.");
  // A partial response must not overwrite an existing portrait or form.
  if(pr.error)throw pr.error;if(di.error)throw di.error;
  return {user:user,profile:pr.data||{},directory:di.data||{}};
}
function loadHeader(){
  var session=profileSession(),revision=headerRevision;
  if(!session.owner)return Promise.resolve();
  if(headerPending&&headerPending.owner===session.owner)return headerPending.promise;
  var pending={owner:session.owner};
  pending.promise=profileRows(false,session).then(function(data){
    if(!sameProfileSession(session)||revision!==headerRevision)return;
    updateHeader(data.profile,data.directory,data.user);
    headerOwner=session.owner;
  }).finally(function(){if(headerPending===pending)headerPending=null});
  headerPending=pending;return pending.promise;
}
async function load(viewRun){
  var session=profileSession(),data=await profileRows(true,session);
  if(!sameProfileSession(session)||(viewRun!==undefined&&viewRun!==profileViewRun))throw new Error("Session expirée.");
  current=data;
  var name=String((current.profile.first_name||"")+" "+(current.profile.last_name||"")).trim()||String(window.USER_NAME||"");
  var storedValue=current.directory.avatar_value||"",kind=current.directory.avatar_kind||"dicebear",stored=diceConfig(storedValue);
  if(kind!=="photo"&&(!storedValue||stored.seed===current.user.id)){stored.seed=current.user.id+"-lorelei-01";storedValue=diceValue(stored)}
  chosen={kind:kind,value:storedValue};
  headerRevision++;headerOwner=session.owner;updateHeader(current.profile,current.directory,current.user);
  return {name:name};
}
function field(label,id,value,type,wide,ph){return '<label class="'+(wide?"wide":"")+'">'+label+'<input id="pf_'+id+'" type="'+(type||"text")+'" value="'+esc(value||"")+'" placeholder="'+esc(ph||"")+'"></label>'}
function activeDiceConfig(){var base=current&&current.user&&current.user.id?current.user.id+"-lorelei-01":"afriflow",c=diceConfig(chosen.kind==="dicebear"?chosen.value:base);if(!c.seed||c.seed==="afriflow")c.seed=base;return c}
function avatarChoices(){var base=current&&current.user&&current.user.id||"afriflow",c=activeDiceConfig();return '<div class="avatar-choice" id="pfAvatars">'+portraitVariants.map(function(n){var seed=base+"-lorelei-"+n,next={seed:seed,hairVariant:c.hairVariant,hairColor:c.hairColor,skinColor:c.skinColor,backgroundColor:c.backgroundColor,glasses:c.glasses,earrings:c.earrings,flowers:c.flowers,flip:c.flip,custom:c.custom};return '<button type="button" data-avatar-seed="'+esc(seed)+'"'+(chosen.kind==="dicebear"&&c.seed===seed?' class="selected"':'')+' aria-label="Proposition de portrait '+n+'">'+avatar("dicebear",diceValue(next),"Proposition de portrait "+n)+'</button>'}).join("")+'</div>'}
function colorField(id,label,value){return '<label>'+label+'<input id="pfAvatar_'+id+'" data-avatar-setting type="color" value="#'+esc(value)+'"></label>'}
function toggleField(id,label,on){return '<label><input id="pfAvatar_'+id+'" data-avatar-setting type="checkbox"'+(on?' checked':'')+'><span>'+label+'</span></label>'}
function hairField(value){return '<label>Coiffure<select id="pfAvatar_hairVariant" data-avatar-setting><option value="">Aléatoire</option>'+hairVariants.map(function(v){return '<option value="'+v+'"'+(value===v?' selected':'')+'>Coiffure '+v.replace("variant","")+'</option>'}).join("")+'</select></label>'}
function avatarEditor(){var c=activeDiceConfig();return '<div id="pfAvatarSettings" class="avatar-builder"><div class="avatar-builder-preview">'+avatar("dicebear",diceValue(c),"Aperçu du portrait")+'<span>Aperçu</span></div><div><b style="font-size:.84rem;color:var(--muted)">Personnaliser mon portrait</b><p class="profile-note" style="margin:5px 0 8px">Choisissez une proposition, puis une coiffure, les couleurs et les accessoires. L’aperçu se met à jour avant l’enregistrement.</p>'+avatarChoices()+'<div class="avatar-tuning">'+hairField(c.hairVariant)+colorField("hairColor","Couleur des cheveux",c.hairColor)+colorField("skinColor","Teint",c.skinColor)+colorField("backgroundColor","Arrière-plan",c.backgroundColor)+'<div class="avatar-toggles">'+toggleField("glasses","Lunettes",c.glasses)+toggleField("earrings","Boucles d’oreilles",c.earrings)+toggleField("flowers","Fleurs dans les cheveux",c.flowers)+toggleField("flip","Inverser le portrait",c.flip)+'</div><div class="avatar-editor-actions"><button type="button" id="pfAvatarNew" class="quiet">Nouvelle proposition</button><button type="button" id="pfAvatarReset" class="quiet">Réinitialiser</button></div></div></div></div>'}
function renderAvatarEditor(){var old=$("pfAvatarSettings");if(!old)return;old.outerHTML=avatarEditor();bindAvatarEditor()}
function bindAvatarEditor(){
  var grid=$("pfAvatars");if(grid)grid.onclick=function(e){var b=e.target.closest("[data-avatar-seed]");if(!b)return;var c=activeDiceConfig();c.seed=b.dataset.avatarSeed;chosen={kind:"dicebear",value:diceValue(c)};renderAvatarEditor()};
  ["hairVariant","hairColor","skinColor","backgroundColor","glasses","earrings","flowers","flip"].forEach(function(id){var input=$("pfAvatar_"+id);if(!input)return;input.onchange=function(){var c=activeDiceConfig();c.hairVariant=$("pfAvatar_hairVariant").value;c.hairColor=$("pfAvatar_hairColor").value.slice(1);c.skinColor=$("pfAvatar_skinColor").value.slice(1);c.backgroundColor=$("pfAvatar_backgroundColor").value.slice(1);c.glasses=$("pfAvatar_glasses").checked;c.earrings=$("pfAvatar_earrings").checked;c.flowers=$("pfAvatar_flowers").checked;c.flip=$("pfAvatar_flip").checked;c.custom=true;chosen={kind:"dicebear",value:diceValue(c)};renderAvatarEditor()}});
  var next=$("pfAvatarNew");if(next)next.onclick=function(){var c=activeDiceConfig(),base=current&&current.user&&current.user.id||"afriflow";c.seed=base+"-lorelei-"+Date.now().toString(36);chosen={kind:"dicebear",value:diceValue(c)};renderAvatarEditor()};
  var reset=$("pfAvatarReset");if(reset)reset.onclick=function(){var base=current&&current.user&&current.user.id||"afriflow";chosen={kind:"dicebear",value:base+"-lorelei-01"};renderAvatarEditor()};
}

async function certificateCall(action,body){
 var sb=window.__sb;if(!sb)throw new Error("Connexion Supabase indisponible");
 var response=await sb.functions.invoke("afriflow-certificates",{body:Object.assign({action:action},body||{})});
 if(response.error){var message=response.error.message||"Service indisponible";try{var detail=await response.error.context.json();message=detail.error||message}catch(e){}throw new Error(message)}
 if(response.data&&response.data.error)throw new Error(response.data.error);
 return response.data;
}

async function loadIdentifiers(){
 var host=$("pfIdentity");if(!host||!current)return;
 var owner=current.user.id,session=profileSession(),run=profileViewRun,sb=window.__sb;
 function live(){return host.isConnected&&$("pfIdentity")===host&&current?.user?.id===owner&&sameProfileSession(session)&&profileViewRun===run&&window.__sb===sb;}
 if(!live()||!sb)return;
 // Independent owner-scoped read: existing login/admin references remain unchanged.
 var professional=Promise.resolve().then(function(){return sb.from("afriflow_professional_member_codes").select("code").eq("user_id",owner).maybeSingle();}).catch(function(){return null;});
 try{
  var q=await window.__sb.from("afriflow_member_ids").select("login_id,admin_number").eq("user_id",current.user.id).single();
  if(q.error)throw q.error;if(!live())return;
  var id=q.data||{};
  host.innerHTML='<h3>Mes références AfriFlow</h3><p class="profile-note">Références permanentes et personnelles : elles ne changent pas si vous modifiez votre pays ou votre rôle.</p>'
    +'<p><strong>Identifiant de connexion :</strong> <code>'+esc(id.login_id||"")+'</code></p>'
    +'<p><strong>Numéro administratif :</strong> <code>'+esc(id.admin_number||"")+'</code></p>'
    +'<p class="profile-note">Vous pouvez utiliser l’identifiant avec votre mot de passe sur l’écran de connexion. Le numéro administratif sert uniquement aux dossiers.</p>';
 }catch(e){if(live())host.innerHTML='<h3>Mes références AfriFlow</h3><p class="profile-note">Identifiants momentanément indisponibles.</p>'}
 var pro=await professional;if(!live()||!pro||pro.error||typeof pro.data?.code!=="string"||!/^AFW-[0-9]{2}-[2-9A-HJ-NP-Z]{4,}-[2-9A-HJ-NP-Z]{2}$/.test(pro.data.code))return;
 var row=document.createElement("p");row.className="pf-member-code";row.innerHTML='<strong>Matricule professionnel :</strong> <code>'+esc(pro.data.code)+'</code><br><small class="profile-note">Référence individuelle permanente, distincte de votre identifiant de connexion.</small>';
 host.append(row);
}
async function loadCertificatesProfile(){
 var host=$("pfCertificates");if(!host)return;
 try{
  var response=await certificateCall("profile_summary"),d=response.profile||{};
  if(!host.isConnected)return;
  var role=d.type==="partner"?"Partenaire commercial":d.type==="shareholder"?"Actionnaire":"Membre AfriFlow";
  var status=d.approved?"Statut confirmé dans AfriFlow":"Statut non approuvé ou à confirmer";
  host.innerHTML='<h3>Mon attestation AfriFlow</h3><p class="profile-note">Document généré automatiquement à partir de votre profil et de votre statut actuel. Aucun administrateur ne doit émettre le document.</p>'
   +'<div class="pf-cert-row"><b>'+esc(d.name||"Membre")+'</b><small>Rôle : '+esc(role)+'</small><small>'+esc(status)+'</small>'
   +(d.type==="partner"?'<small>Marché commercial : '+esc(d.market||"Non renseigné")+'</small>':'')
   +'<p class="profile-note">'+(d.approved?"Votre attestation reflète le statut actuel enregistré dans AfriFlow.":"Votre fiche est disponible. Elle ne certifie pas une qualité d’actionnaire ou de partenaire tant que le statut n’est pas approuvé.")+'</p>'
   +'<div class="profile-actions"><button type="button" class="p" id="pfProfileView">Voir le document</button><button type="button" id="pfProfilePdf">Télécharger le PDF</button></div></div>';
  ["pfProfileView","pfProfilePdf"].forEach(function(id){
   var btn=$(id);if(!btn)return;
   btn.onclick=async function(){
   btn.disabled=true;
   try{
    var blob=await certificateCall("profile_pdf");
    if(!(blob instanceof Blob))throw new Error("Réponse PDF indisponible");
    var url=URL.createObjectURL(blob);
    if(id==="pfProfileView"){
      var opened=window.open(url,"_blank","noopener,noreferrer");
      if(!opened){var a=document.createElement("a");a.href=url;a.download="AfriFlow-attestation-de-profil.pdf";document.body.appendChild(a);a.click();a.remove()}
    }else{
      var a=document.createElement("a");a.href=url;a.download="AfriFlow-attestation-de-profil.pdf";document.body.appendChild(a);a.click();a.remove();
    }
    setTimeout(function(){URL.revokeObjectURL(url)},60000);
   }catch(e){host.querySelector(".profile-note").textContent="Téléchargement impossible : "+(e.message||e)}
   finally{btn.disabled=false}
   };
  });
 }catch(e){if(host.isConnected)host.innerHTML='<h3>Mon attestation AfriFlow</h3><p class="profile-note">Service indisponible : '+esc(e.message||e)+'</p>'}
}

// Display state is scoped to the verified owner. Never change workspace grants.
let cardCheck=0,memberAccess=null,menuIdentity=null;
function memberWorkspace(){
  return profileEmail() && window.USER_ROLE!=="admin" &&
    ["shareholder_approved","collaborator"].includes(window.afriMarketSession?.access_mode);
}
function approvedForCard(a,id){
  return !!id && a?.user_id===id && a.access_mode==="shareholder_approved" &&
    (!a.requested_role || a.requested_role==="shareholder");
}
function memberMenuIcons(){
  const list=$("navList");
  if(!list||!memberWorkspace())return;
  const symbols={documents:"folder",marketing:"globe",meetings:"calendar",attendance:"clock",treasury:"money",direction:"file",messages:"mail",afrimail:"mail",messaging:"mail",home:"home",personal:"user"};
  list.querySelectorAll('button.nv:not([data-id="market"])').forEach(button=>{
    if(button.querySelector(".af-mail-nav-mark,.af-local-icon,.afv-member-icon"))return;
    const id=button.dataset.id;
    const icon=Object.prototype.hasOwnProperty.call(symbols,id)?symbols[id]:"list";
    const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
    const use=document.createElementNS(svg.namespaceURI,"use");
    use.setAttribute("href","#i-"+icon);
    svg.setAttribute("class","ic af-local-icon");svg.setAttribute("aria-hidden","true");
    svg.append(use);button.prepend(svg);
  });
}
const menuList=$("navList");
if(menuList)new MutationObserver(renderCardEntry).observe(menuList,{childList:true});
// The workspace can be restored before this bundle executes, also on bfcache resume.
window.addEventListener("pageshow",renderCardEntry);
window.addEventListener("afriflow:startup-ready",renderCardEntry);
document.addEventListener("visibilitychange",function(){if(!document.hidden)renderCardEntry();});
renderCardEntry();
function renderCardEntry(){
  const side=$("side"),list=$("navList");
  if(!side||!list)return;
  let entry=$("afMemberEntry");
  if(!memberWorkspace()){
    entry?.remove();side.removeAttribute("data-member-menu");return;
  }
  side.setAttribute("data-member-menu","");
  memberMenuIcons();
  if(!entry){
    entry=document.createElement("button");
    entry.type="button";entry.id="afMemberEntry";
    entry.onclick=async function(){
      if(!memberWorkspace())return;
      await open();
      if($("profilePanel").classList.contains("open"))$("profileMain").scrollTop=0;
    };
    list.after(entry);
  }
  const access=memberAccess?.owner===profileEmail()?memberAccess.row:null;
  const id=window.afriMarketSession?.user_id||access?.user_id;
  const approved=approvedForCard(access,id);
  const title=approved?"Ma carte de membre":"Mon profil";
  entry.setAttribute("aria-label",title);
  entry.title=title;
  if(approved&&typeof window.AfriHolderCard==="function"){
    const identity=menuIdentity?.id===id?menuIdentity:null;
    if(entry.hasAttribute("data-card-mini")&&entry._identity===identity&&entry._owner===id)return;
    const slot=document.createElement("div");slot.setAttribute("data-holder-card","");
    window.AfriHolderCard(slot,{compact:true,name:identity?.name||localName()||"Actionnaire",
      job:identity?.job,photo:identity?.photo});
    if(slot.firstElementChild){
      entry.replaceChildren(slot);entry.setAttribute("data-card-mini","");
      entry._identity=identity;entry._owner=id;return;
    }
  }
  entry.removeAttribute("data-card-mini");entry._identity=null;entry._owner=null;
  entry.textContent=title;
}
async function cardAccess(user,session){
  const sb=window.__sb,request=++cardCheck;
  if(!memberWorkspace()||!sameProfileSession(session)||!sb||!user?.id)return null;
  try{
    const result=await sb.from("afriflow_market_profiles").select("user_id,requested_role,access_mode").eq("user_id",user.id).maybeSingle();
    if(sb!==window.__sb||!sameProfileSession(session)||!memberWorkspace()||result.error)return null;
    const row=result.data;
    if(!row||row.user_id!==user.id){
      if(request===cardCheck){memberAccess={owner:session.owner,row:null};renderCardEntry();}
      return null;
    }
    if(request===cardCheck){
      memberAccess={owner:session.owner,row};
      renderCardEntry();
    }
    return row;
  }catch(_){return null;}
}
window.addEventListener("afriflow:verified-role",function(){
  memberAccess=null;cardCheck++;renderCardEntry();
});
const sideMenu=$("side");
if(sideMenu)new MutationObserver(function(){
  if(!sideMenu.classList.contains("on"))return;
  if(memberWorkspace()){memberAccess=null;cardCheck++;}
  renderCardEntry();
  if(!memberWorkspace()||!window.__sb?.auth?.getUser)return;
  const session=profileSession();
  window.__sb.auth.getUser().then(function(result){
    const user=result.data?.user;
    if(!result.error&&user&&String(user.email||"").trim().toLowerCase()===session.owner&&sameProfileSession(session))
      return cardAccess(user,session);
  }).catch(function(){});
}).observe(sideMenu,{attributes:true,attributeFilter:["class"]});

// Persistent identity belongs only to the same verified profile session.
// No personal e-mail or placeholder matricule is used as a professional address.
var identityCapsule=null,identityRun=0;
function identityAllowed(){return !!profileEmail()&&(memberWorkspace()||window.USER_ROLE==="admin")}
function identityRoute(){return document.body.matches(".af-market-mode,.afm-open")?"market":window.AfriNav?.current?.()||"home"}
function identityHomeVisible(route){
 if(document.body.matches(".af-profile-open,.af-market-dialog-open,.afm-open"))return false;
 if(route==="home")return true;
 if(route!=="market"||!document.body.classList.contains("af-market-mode"))return false;
 const context=window.AfriMarket?.viewportContext?.();
 if(context)return context.tab==="home"&&!context.filtered;
 const root=$("market-view");
 return !root?.querySelector(".afm-customer-panel,[data-store-return]");
}
function identityLive(state){return state===identityCapsule&&state.host.isConnected&&identityAllowed()&&sameProfileSession(state.session)&&String(state.user.email||"").trim().toLowerCase()===state.session.owner&&(!window.afriMarketSession?.user_id||window.afriMarketSession.user_id===state.user.id)}
function removeIdentityCapsule(){identityRun++;if(identityCapsule){identityCapsule.observer?.disconnect();identityCapsule.host.remove();identityCapsule=null}}
function identityPositionKey(state){return "afriflow:identityPosition:v1:"+state.user.id}
function identityPlace(state){
 if(!identityLive(state)||state.docked||!state.position||!state.host.getClientRects().length)return;
 const rect=state.shell.getBoundingClientRect(),width=window.innerWidth,height=window.innerHeight;
 if(!rect.width||!rect.height)return;
 const x=Math.max(rect.width/2+8,Math.min(width-rect.width/2-8,state.position.x*width));
 const y=Math.max(8,Math.min(height-rect.height-8,state.position.y*height));
 state.host.style.left=x+"px";state.host.style.top=y+"px";
}
function identityDrag(state){
 const row=state.host.querySelector(".af-id-row"),tab=state.host.querySelector(".af-id-dock");
 const dockKey="afriflow:identityDock:v1:"+state.user.id;
 const dock=corner=>{
  if(!identityLive(state))return;
  state.docked=corner||null;
  if(corner){if(state.shell.classList.contains("expanded"))identityExpanded(state,false);state.host.style.removeProperty("left");state.host.style.removeProperty("top");state.host.dataset.dock=corner;tab.hidden=false;tab.setAttribute("aria-label","Afficher mon identité AfriFlow");tab.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+(corner.endsWith("left")?"m9 5 7 7-7 7":"m15 5-7 7 7 7")+'"/></svg>';try{localStorage.setItem(dockKey,corner)}catch(_){}}
  else{delete state.host.dataset.dock;tab.hidden=true;try{localStorage.removeItem(dockKey)}catch(_){};identityPlace(state);}
 };
 tab.onclick=()=>dock(null);tab.addEventListener("keydown",event=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();dock(null)}});
 const save=()=>{try{localStorage.setItem(identityPositionKey(state),JSON.stringify(state.position))}catch(_){}};
 try{const pos=JSON.parse(localStorage.getItem(identityPositionKey(state))||"null");if(pos&&Number.isFinite(pos.x)&&Number.isFinite(pos.y)&&pos.x>=0&&pos.x<=1&&pos.y>=0&&pos.y<=1)state.position=pos}catch(_){}
 const move=(x,y)=>{const rect=state.shell.getBoundingClientRect(),w=innerWidth,h=innerHeight;state.position={x:Math.max(rect.width/2+8,Math.min(w-rect.width/2-8,x))/w,y:Math.max(8,Math.min(h-rect.height-8,y))/h};identityPlace(state)};
 let drag=null;
 row.addEventListener("pointerdown",e=>{
  if(!identityLive(state)||e.button!==0||e.target.closest?.("button,a,input,[role=button]"))return;
  const r=state.shell.getBoundingClientRect();drag={id:e.pointerId,x:e.clientX,y:e.clientY,cx:r.x+r.width/2,top:r.y,moved:false,original:state.position?{...state.position}:null};
  try{row.setPointerCapture(e.pointerId)}catch(_){}
 });
 row.addEventListener("pointermove",e=>{
  if(!drag||drag.id!==e.pointerId||!identityLive(state))return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(!drag.moved&&Math.hypot(dx,dy)<5)return;
  drag.moved=true;state.host.setAttribute("data-dragging","");move(drag.cx+dx,drag.top+dy);e.preventDefault();
 });
 const end=e=>{if(!drag||drag.id!==e.pointerId)return;
  if(drag.moved&&e.type==="pointerup"){
   const horizontal=e.clientX<=44?"left":e.clientX>=innerWidth-44?"right":"";
   const vertical=e.clientY<=64?"top":e.clientY>=innerHeight-64?"bottom":"";
   if(horizontal&&vertical){state.position=drag.original;if(state.position)save();else try{localStorage.removeItem(identityPositionKey(state))}catch(_){};dock(vertical+"-"+horizontal)}
   else save()
  }else if(drag.moved)save();
  drag=null;state.host.removeAttribute("data-dragging")
 };
 row.addEventListener("pointerup",end);row.addEventListener("pointercancel",end);row.addEventListener("lostpointercapture",end);
 const reset=()=>{state.position=null;state.host.style.removeProperty("left");state.host.style.removeProperty("top");try{localStorage.removeItem(identityPositionKey(state))}catch(_){}};
 row.addEventListener("dblclick",e=>{if(!e.target.closest?.("button,a,input,[role=button]"))reset()});
 row.addEventListener("keydown",e=>{if(e.target!==row)return;if(e.key==="Home"){e.preventDefault();reset();return}const offsets={ArrowLeft:[-20,0],ArrowRight:[20,0],ArrowUp:[0,-20],ArrowDown:[0,20]};if(!offsets[e.key])return;e.preventDefault();const r=state.shell.getBoundingClientRect();move(r.x+r.width/2+offsets[e.key][0],r.y+offsets[e.key][1]);save()});
 if(typeof ResizeObserver!=="undefined"){state.observer=new ResizeObserver(()=>identityPlace(state));state.observer.observe(state.shell)}
 try{const savedDock=localStorage.getItem(dockKey);if(["top-left","top-right","bottom-left","bottom-right"].includes(savedDock))dock(savedDock)}catch(_){}
 identityPlace(state);
}
function identityIcon(name){
 const paths=name==="home"?'<path d="m3 10 9-7 9 7M5 9v12h14V9M9 21v-7h6v7"/>':'<path d="M3 9l2-5h14l2 5M3 9v2a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0V9M5 14v6h14v-6M10 20v-6h4v6"/>';
 return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths+'</svg>';
}
function identityExpanded(state,expanded){
 if(!identityLive(state)||state.shell.classList.contains("expanded")===expanded)return;
 state.request++;state.shell.classList.toggle("expanded",expanded);
 state.arrow.setAttribute("aria-expanded",String(expanded));
 state.panel.inert=!expanded;
 state.panel.setAttribute("aria-hidden",String(!expanded));
 if(!expanded){const run=state.request;setTimeout(()=>{if(identityLive(state)&&run===state.request)state.card.replaceChildren()},520);return}
 const request=state.request;
 const live=()=>identityLive(state)&&state.request===request&&state.shell.classList.contains("expanded");
 state.card.removeAttribute("data-af-admin-capsule");state.card._afCardOwner=null;state.card.classList.add("is-loading");state.card.textContent="Chargement de la carte…";
 const unavailable=()=>{state.card.classList.remove("is-loading");state.card.textContent="Carte momentanément indisponible."};
 (async()=>{
  let identityRole=null;
  if(window.USER_ROLE==="admin"){
   try{
    if(!window.AfriAdminCardMount)await window.AfriProfileDesignReady?.();
    if(!window.AfriMemberCardSharing)await ensureCardAssets();
    if(!live())return;
    if(!window.AfriAdminCardMount){unavailable();return}
    const ok=await window.AfriAdminCardMount(state.card,state.user,()=>{if(identityLive(state)){identityExpanded(state,false);open()}},live);
    if(!live())return;
    if(ok)state.card.classList.remove("is-loading");else unavailable();
   }catch(_){if(live())unavailable()}
   return;
  }else{
   const a=await cardAccess(state.user,state.session);
   if(!live())return;
   if(!a){unavailable();return}
   if(!approvedForCard(a,state.user.id)){
    if(a.user_id===state.user.id&&a.access_mode==="collaborator")identityRole="Collaborateur";
    else {unavailable();return}
   }
  }
  try{
   if(!window.AfriHolderCard||!window.AfriMemberCardSharing)await ensureCardAssets();
   if(!live())return;
   state.card.classList.remove("is-loading");state.card.replaceChildren();
   window.AfriHolderCard(state.card,{capsule:true,identityRole,name:state.name,job:state.job,since:state.user.created_at,photo:state.photo,goProfile:()=>{if(identityLive(state)){identityExpanded(state,false);open()}}});
  }catch(_){if(live())unavailable()}
 })();
}
function syncIdentityCapsule(){
 const state=identityCapsule;if(!state)return;
 if(!identityLive(state)){removeIdentityCapsule();return}
 const route=identityRoute(),home=route==="home",market=route==="market";
 const eligible=window.USER_ROLE==="admin"||memberWorkspace();
 const visible=identityHomeVisible(route);
 if(!visible)identityExpanded(state,false);
 if(state.host.hidden===visible)state.host.hidden=!visible;
 const ownerPreview=window.USER_ROLE==="admin"&&window.AfriAdminMarketAuthorized?.()===true&&document.body.classList.contains("af-customer-preview")&&!!$("afCustomerPreviewExit");
 state.host.toggleAttribute("data-owner-preview",ownerPreview);
 if(state.position)requestAnimationFrame(()=>identityPlace(state));
 state.shortcut.hidden=!(eligible&&(home||market));
 const target=market?"Accueil":"Marketplace";
 if(!state.shortcut.firstElementChild||state.shortcut.getAttribute("aria-label")!==target){state.shortcut.innerHTML=identityIcon(market?"home":"market");state.shortcut.setAttribute("aria-label",target);state.shortcut.title=target}
 if((!market&&$("side")?.classList.contains("on"))||document.body.classList.contains("af-profile-open")||(document.body.classList.contains("af-customer-preview")&&!ownerPreview))identityExpanded(state,false);
}
function updateIdentityCapsule(p,d,user){
 if(!identityAllowed()||!user?.id||String(user.email||"").trim().toLowerCase()!==profileEmail()||(window.afriMarketSession?.user_id&&window.afriMarketSession.user_id!==user.id)){removeIdentityCapsule();return}
 const session=profileSession();let name=(p.last_name?[p.first_name,p.last_name].filter(Boolean).join(" ").trim():String(window.USER_NAME||"").trim()||p.first_name)||"Membre AfriFlow";
 if(name.includes("@"))name=p.first_name&&!String(p.first_name).includes("@")?p.first_name:"Membre AfriFlow";
 let state=identityCapsule;
 if(!state||!identityLive(state)||state.user.id!==user.id){
  removeIdentityCapsule();
  const host=document.createElement("section");host.id="afIdentityCapsule";host.hidden=true;host.setAttribute("aria-label","Identité professionnelle AfriFlow");
  host.innerHTML='<div class="af-id-shell"><div class="af-id-row" tabindex="0" aria-label="Déplacer la capsule avec la souris, le doigt ou les flèches du clavier. Origine pour recentrer."><span class="af-id-avatar"></span><span class="af-id-text"><span class="af-id-status"><i aria-hidden="true"></i> Vous êtes connecté</span><strong class="af-id-name"></strong><span class="af-id-email">Adresse professionnelle à définir</span><span class="af-id-code">Matricule non attribué</span></span><span role="button" tabindex="0" class="af-id-shortcut" aria-label="Marketplace"></span><span role="button" tabindex="0" class="af-id-arrow" aria-label="Afficher ma carte de membre" aria-controls="afIdentityMemberPanel" aria-expanded="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></span></div><div class="af-id-panel" id="afIdentityMemberPanel" inert aria-hidden="true"><div class="af-id-panel-inner"><div class="af-id-card" data-holder-card></div><span role="button" tabindex="0" class="af-id-profile">Profil <span aria-hidden="true">›</span></span></div></div></div><span class="af-id-dock" role="button" tabindex="0" aria-label="Afficher mon identité AfriFlow" hidden></span>';
  const market=$("market-view");if(!market?.parentNode)return;
  market.before(host);
  const q=sel=>host.querySelector(sel);
  state=identityCapsule={host,session,user,request:0,shell:q(".af-id-shell"),arrow:q(".af-id-arrow"),shortcut:q(".af-id-shortcut"),panel:q(".af-id-panel"),card:q(".af-id-card"),serial:++identityRun};
  state.arrow.onclick=()=>identityExpanded(state,!state.shell.classList.contains("expanded"));
  q(".af-id-profile").onclick=()=>{if(identityLive(state)){identityExpanded(state,false);open()}};
  state.shortcut.onclick=()=>{if(!identityLive(state))return;identityExpanded(state,false);if(identityRoute()==="market"){if(document.body.classList.contains("af-customer-preview")){if(state.host.hasAttribute("data-owner-preview"))$("afCustomerPreviewExit")?.querySelector("button:last-child")?.click()}else if(document.body.classList.contains("afm-open"))document.querySelector("body > .afm.afm-sourcing .afm-close")?.click();else window.AfriMarket?.closeToWorkspace()}else if(identityRoute()==="home")$("navList")?.querySelector('.nv[data-id="market"]')?.click()};
  for(const control of [state.arrow,state.shortcut,q(".af-id-profile")])control.addEventListener("keydown",event=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();event.stopPropagation();control.click()}});
  identityDrag(state);
  const sb=window.__sb;
  const live=()=>identityLive(state)&&sb===window.__sb;
  // Only for the new capsule, obtain the three visible identity fields; the
  // general header remains lightweight and the private form stays lazy.
  if(!p.last_name)Promise.resolve().then(()=>sb.from("afriflow_profiles").select("first_name,last_name,job_title").eq("user_id",user.id).maybeSingle()).then(r=>{
   if(live()&&!r.error&&r.data&&!state.fullIdentity)updateIdentityCapsule(r.data,d,user);
  }).catch(()=>{});
  // RLS protects the code, and the explicit owner condition prevents an admin
  // from reading an unrelated member. A missing code is not fabricated.
  Promise.resolve().then(()=>sb.from("afriflow_professional_member_codes").select("code").eq("user_id",user.id).maybeSingle()).then(r=>{
   if(live()&&!r.error&&typeof r.data?.code==="string"&&/^AFW-[0-9]{2}-[2-9A-HJ-NP-Z]{4,}-[2-9A-HJ-NP-Z]{2}$/.test(r.data.code))q(".af-id-code").textContent=r.data.code;
  }).catch(()=>{});
  if(["https://afriflow.pages.dev","https://afrimail-pilot.afriflow.pages.dev"].includes(location.origin)&&session.owner!=="afriflow.info@gmail.com"){
   Promise.resolve().then(()=>sb.functions.invoke("afrimail",{body:{action:"status"}})).then(r=>{
    if(!live()||r.error||!["connected","needs_connection","reconnect_required"].includes(r.data?.status))return;
    const address=String(r.data?.email||r.data?.mailbox_email||"").trim().toLowerCase();
    if(/^[a-z0-9][a-z0-9._+-]*@afriflow\.cc\.cd$/.test(address))q(".af-id-email").textContent=address;
   }).catch(()=>{});
  }
 }
 state.name=name;state.fullIdentity=!!p.last_name||state.fullIdentity;state.job=p.job_title||d.job_title||state.job;state.photo=avatarSource(d.avatar_kind,d.avatar_value);
 state.host.querySelector(".af-id-name").textContent=name;
 state.host.querySelector(".af-id-avatar").innerHTML=avatar(d.avatar_kind,d.avatar_value,name);
 const portrait=state.host.querySelector(".af-id-avatar img");
 if(portrait)portrait.addEventListener("error",()=>{if(identityLive(state)&&portrait.isConnected)state.host.querySelector(".af-id-avatar").innerHTML=avatar("","",name)},{once:true});
 syncIdentityCapsule();
}
window.addEventListener("resize",()=>{syncIdentityCapsule();if(identityCapsule)identityPlace(identityCapsule)});
window.addEventListener("afriflow:navigate",()=>{if(identityCapsule)identityExpanded(identityCapsule,false);syncIdentityCapsule()});
window.addEventListener("afriflow:verified-role",()=>{if(identityCapsule)identityExpanded(identityCapsule,false);if(!identityAllowed()||identityCapsule&&!identityLive(identityCapsule))removeIdentityCapsule();syncIdentityCapsule()});
document.addEventListener("keydown",event=>{if(event.key==="Escape"&&identityCapsule?.shell.classList.contains("expanded"))identityExpanded(identityCapsule,false)});
document.addEventListener("click",event=>{const state=identityCapsule;if(state&&state.shell.classList.contains("expanded")&&!state.host.contains(event.target))identityExpanded(state,false)});
if(typeof MutationObserver!=="undefined"){
 const viewObserver=new MutationObserver(syncIdentityCapsule);
 viewObserver.observe(document.body,{attributes:true,attributeFilter:["class"]});
 if($("side"))viewObserver.observe($("side"),{attributes:true,attributeFilter:["class"]});
 if($("market-view"))viewObserver.observe($("market-view"),{childList:true,attributes:true,attributeFilter:["class"]});
}

function profilePage(){
  var p=current.profile,d=current.directory,required=shareholderProfileRequired(),complete=!!p.profile_completed_at,notice=!required?'Ces informations sont facultatives pour votre compte. Vous pouvez les compléter ou les modifier à tout moment.':complete?'Votre profil actionnaire est complet. Vous pourrez le modifier à tout moment.':'Complétez les informations demandées et choisissez un avatar. '+dayText(p.profile_due_at||new Date(Date.now()+15*86400000).toISOString());
  $("profileMain").innerHTML='<div class="profile-tabs"><button type="button" class="on" data-profile-tab="me">Mon profil</button><button type="button" data-profile-tab="directory">Annuaire des membres</button></div><div class="profile-grid"><section class="profile-card"><h3>Mes informations</h3><p class="profile-status">'+esc(notice)+'</p><p class="profile-note">Le nom, la fonction, le pays, la ville et l’avatar sont visibles dans l’annuaire. Les coordonnées personnelles restent privées.</p><div class="profile-form">'
    +field("Prénom *","first",p.first_name,"text",false,"Ex. Aïcha")+field("Nom *","last",p.last_name,"text",false,"Ex. Mensah")
    +field("E-mail", "email",p.email||current.user.email,"email",true)+field("Téléphone *","phone",p.phone,"tel",false,"Ex. +228 …")+field("Date de naissance *","birth",p.birth_date,"date",false)
    +'<label>Pays de résidence (ISO 3166-1)<select id="pf_countryCode">'+(window.AfriCountries?window.AfriCountries.options(p.country_code||d.country_code||window.AfriCountries.match(p.country||d.country)):'<option value="">Indisponible</option>')+'</select></label>'+field("Ville *","city",p.city||d.city,"text",false,"Ex. Lomé")+field("Adresse *","address",p.address,"text",true,"Quartier, rue, numéro")
    +field("Fonction","job",p.job_title||d.job_title,"text",false,"Ex. Responsable export")+field("Département","department",p.department||d.department,"text",false,"Ex. Opérations")+field("Organisation","organization",p.organization||d.organization,"text",true,"Ex. AfriFlow")
    +field("Langues","languages",p.languages,"text",true,"Ex. Français, anglais")+field("Contact d’urgence","emergencyName",p.emergency_name,"text",false,"Nom")+field("Téléphone d’urgence","emergencyPhone",p.emergency_phone,"tel",false,"Numéro")
    +'<div id="pfIdentity" class="wide pf-certificates"><h3>Références personnelles</h3><p class="profile-note">Chargement des identifiants...</p></div>'
    +'<label class="wide">Présentation publique<textarea id="pf_bio" maxlength="360" placeholder="Présentez brièvement votre expertise ou votre rôle.">'+esc(d.bio||"")+'</textarea></label><div class="wide"><b style="font-size:.84rem;color:var(--muted)">Portrait DiceBear personnalisable *</b>'+avatarEditor()+'<label style="margin-top:10px">ou ajouter une photo publique<input id="pf_photo" type="file" accept="image/png,image/jpeg,image/webp"></label><small style="display:block;color:var(--muted);margin-top:5px">Vous pouvez ajuster le portrait à tout moment. Ajouter une photo remplace le portrait généré ; choisir une nouvelle proposition le réactive.</small></div></div><div id="pfErr" role="alert" style="color:#b43b35;min-height:1.3em;margin-top:12px"></div><div class="profile-actions"><button type="button" id="pfSave" class="p">Enregistrer mon profil</button></div></section><aside class="profile-card"><h3>Informations proposées</h3><p class="profile-note">Pour un profil professionnel utile, vous pouvez aussi renseigner :</p><ul style="line-height:1.65;margin:0;padding-left:19px"><li>fonction et département ;</li><li>organisation et langues ;</li><li>ville et pays ;</li><li>une courte présentation ;</li><li>un contact d’urgence privé.</li></ul><div id="pfCertificates" class="pf-certificates"><h3>Mes certificats AfriFlow</h3><p class="profile-note">Chargement...</p></div></aside></div>';
  bindProfile();loadIdentifiers();loadCertificatesProfile();
  // Fetch status on each opening, including when a previously installed
  // client still has an earlier access mode in memory.
  const owner=current.user.id,session=profileSession(),run=profileViewRun;
  const grid=$("profileMain").querySelector(".profile-grid");
  if(!grid || !memberWorkspace())return;
  const holder=document.createElement("section");
  holder.setAttribute("data-holder-card","");
  grid.before(holder);
  function liveCard(){
    return holder.isConnected && run===profileViewRun && sameProfileSession(session) &&
      current?.user?.id===owner && memberWorkspace() &&
      (!window.afriMarketSession.user_id||window.afriMarketSession.user_id===owner);
  }
  function message(text,retry){
    holder.textContent=text;
    holder.setAttribute("role","status");
    if(retry){
      const button=document.createElement("button");
      button.type="button";button.textContent="Réessayer";button.onclick=mountCard;
      holder.append(" ",button);
    }
  }
  async function mountCard(){
    if(!liveCard())return;
    message("Vérification de la carte de membre…");
    const a=await cardAccess(current.user,session);
    if(!liveCard())return;
    if(!a)return message("Vérification de la carte indisponible.",true);
    if(!approvedForCard(a,owner)){
      return message(a.access_mode==="collaborator"?
        "Ce profil est enregistré comme collaborateur. La carte nécessite le statut d’actionnaire approuvé.":
        "La carte est réservée aux actionnaires approuvés.",false);
    }
    try{
      if(!window.AfriHolderCard || !window.AfriMemberCardSharing)await ensureCardAssets();
      if(!liveCard())return;
      holder.removeAttribute("role");
      holder.replaceChildren();
      window.AfriHolderCard(holder,{
        name:[p.first_name,p.last_name].filter(Boolean).join(" "),
        job:p.job_title||d.job_title,
        since:current.user.created_at,
        photo:avatarSource(d.avatar_kind,d.avatar_value),
        photoInput:$("pf_photo"),attestation:$("pfCertificates"),firstField:$("pf_first")
      });
    }catch(_){if(liveCard())message("Carte momentanément indisponible.",true);}
  }
  mountCard();
}
var cardAssets;
function ensureCardAssets(){
  if(cardAssets)return cardAssets;
  function loadAsset(file,key){
    if(typeof window[key]==="function")return Promise.resolve();
    return new Promise(function(resolve,reject){
      const tag=document.querySelector('script[src^="./'+file+'?v="]');
      const url=new URL('./'+file,location.href);
      url.searchParams.set("v",tag?new URL(tag.src).searchParams.get("v")||"1":"1");
      const script=document.createElement("script");
      script.src=url.href;
      script.onload=()=>{script.remove();if(typeof window[key]==="function")resolve();else reject();};
      script.onerror=()=>{script.remove();reject();};
      document.head.append(script);
    });
  }
  cardAssets=loadAsset("afriflow-member-card.js","AfriMemberCardSharing")
    .then(()=>loadAsset("afriflow-holder-card.js","AfriHolderCard"))
    .finally(()=>{cardAssets=null;});
  return cardAssets;
}
function directoryPage(){
  $("profileMain").innerHTML='<div class="profile-tabs"><button type="button" data-profile-tab="me">Mon profil</button><button type="button" class="on" data-profile-tab="directory">Annuaire des membres</button></div><section class="profile-card"><h3>Annuaire des membres</h3><p class="profile-note">Retrouvez les collègues inscrits et leur rôle. Les coordonnées personnelles ne sont pas affichées ici.</p><div id="memberDirectory" class="directory-grid"><p class="profile-note">Chargement…</p></div></section>';
  $("profileMain").querySelectorAll("[data-profile-tab]").forEach(function(b){b.onclick=function(){profilePage()}});
  window.AFRI.listMembers().then(function(list){var box=$("memberDirectory");if(!box)return;box.innerHTML=list.length?list.map(function(m){return '<article class="member-card">'+avatar(m.avatar_kind,m.avatar_value,m.name)+'<div><b>'+esc(m.name)+'</b><small>'+esc([m.job_title,m.department].filter(Boolean).join(" · ")||"Membre AfriFlow")+'</small><small>'+esc([m.city,m.country].filter(Boolean).join(", "))+'</small>'+(m.bio?'<small>'+esc(m.bio)+'</small>':'')+'</div></article>'}).join(""):'<p class="profile-note">Aucun membre à afficher.</p>'}).catch(function(e){var box=$("memberDirectory");if(box)box.innerHTML='<p class="profile-note">Annuaire indisponible : '+esc(e.message||e)+'</p>'});
}
/* Accès rapide à l'annuaire : seules les informations professionnelles publiques sont affichées. */
function hubAvatar(){return avatar("dicebear","afriflow-assistance","Annuaire AfriFlow")}
function mountMemberHub(){
  var h=$("memberHub");
  if(!h){h=document.createElement("button");h.type="button";h.id="memberHub";h.title="Membres et messages";h.setAttribute("aria-label","Ouvrir les membres et messages");h.innerHTML=hubAvatar()+'<span class="member-hub-count" hidden aria-label="Messages non lus"></span>';document.body.appendChild(h);h.onclick=openMemberHub}
  h.hidden=!window.loggedUserEmail;
  var n=Number(window.MSG_UNREAD||0),badge=h.querySelector(".member-hub-count");if(badge){badge.hidden=!n;badge.textContent=n>99?"99+":String(n);badge.setAttribute("aria-label",n+" message"+(n>1?"s":"")+" non lu"+(n>1?"s":""))}
}
function directTime(t){try{return new Date(Number(t)).toLocaleString("fr-FR",{dateStyle:"short",timeStyle:"short"})}catch(e){return ""}}
async function directRows(peer){
  var sb=window.__sb,email=String(window.loggedUserEmail||"").toLowerCase(),table=window.__TABLE||"afriflow_state";
  if(!sb||!email)return [];
  var both=await Promise.all([sb.from(table).select("key,value").like("key","msg:"+email+":%").limit(250),sb.from(table).select("key,value").like("key","sent:"+email+":%").limit(250)]);
  var err=both[0].error||both[1].error;if(err)throw err;
  return both[0].data.concat(both[1].data).filter(function(row){var v=row.value||{};return String(v.from||"").toLowerCase()===peer.email||String(v.to||"").toLowerCase()===peer.email}).sort(function(a,b){return Number(a.value.ts||0)-Number(b.value.ts||0)});
}
async function sendDirect(peer,text){
  var sb=window.__sb,from=String(window.loggedUserEmail||"").toLowerCase(),table=window.__TABLE||"afriflow_state",ts=Date.now(),k=ts+":"+Math.random().toString(36).slice(2,6),now=new Date().toISOString();
  if(!sb||!from||!peer.email)throw new Error("Session introuvable.");
  var base={from:from,fromName:window.USER_NAME||from,subject:"Discussion avec "+(peer.name||"un membre"),body:text.trim().slice(0,5000),ts:ts,read:false};
  var r=await sb.from(table).insert([{key:"sent:"+from+":"+k,value:Object.assign({},base,{to:peer.email,read:true}),updated_at:now},{key:"msg:"+peer.email+":"+k,value:Object.assign({},base,{to:peer.email}),updated_at:now}]);
  if(r.error)throw r.error;
  if(window.AfriFlowPush&&window.AfriFlowPush.notifyMessage)window.AfriFlowPush.notifyMessage(k).catch(function(){});
}
async function openMemberHub(){
  if(!window.loggedUserEmail){if(window.toast)toast("Connectez-vous pour consulter les membres.");return}
  profileViewRun++;$("profileMain").removeAttribute("aria-busy");
  var panel=$("profilePanel");panel.classList.remove("member-selected");panel.classList.add("member-hub-mode","open");panel.setAttribute("aria-hidden","false");document.body.classList.add("af-profile-open");panel.scrollTop=0;
  $("profileMain").innerHTML='<section class="profile-card"><div class="profile-tabs"><button type="button" class="on">Membres et messages</button><button type="button" id="memberHubProfile">Mon profil</button></div><div class="member-shell"><section class="profile-card member-list-card"><h3>Membres AfriFlow</h3><p class="profile-note">Sélectionnez un membre pour consulter son profil professionnel ou lui écrire.</p><div id="memberHubList" class="member-list"><p class="profile-note">Chargement…</p></div></section><section id="memberHubDetail" class="profile-card member-detail-card"><div class="member-detail-empty">Choisissez un membre dans l’annuaire.</div></section></div></section>';
  $("memberHubProfile").onclick=function(){panel.classList.remove("member-hub-mode","member-selected");openProfileContent()};
  try{
    var list=(await window.AFRI.listMembers()).filter(function(m){return m.email&&m.email!==String(window.loggedUserEmail||"").toLowerCase()});
    var box=$("memberHubList");box.innerHTML=list.length?list.map(function(m,i){return '<button type="button" class="member-list-item" data-member="'+i+'">'+avatar(m.avatar_kind,m.avatar_value,m.name)+'<span><b>'+esc(m.name||"Membre AfriFlow")+'</b><small>'+esc([m.job_title,m.department].filter(Boolean).join(" · ")||"Membre AfriFlow")+'</small></span></button>'}).join(""):'<p class="profile-note">Aucun autre membre inscrit pour le moment.</p>';
    box.onclick=function(e){var b=e.target.closest("[data-member]");if(b)showMemberDetail(list[Number(b.dataset.member)])};
  }catch(e){$("memberHubList").innerHTML='<p class="profile-note">Annuaire indisponible : '+esc(e.message||e)+'</p>'}
}
function showMemberDetail(member){
  var card=$("memberHubDetail");if(!card||!member)return;
  $("profilePanel").classList.add("member-selected");
  $("memberHubList").querySelectorAll(".member-list-item").forEach(function(b){b.classList.toggle("on",Number(b.dataset.member)>=0&&b.textContent.indexOf(member.name||"")>=0)});
  card.innerHTML='<div class="member-identity">'+avatar(member.avatar_kind,member.avatar_value,member.name)+'<div><h3>'+esc(member.name||"Membre AfriFlow")+'</h3><p class="profile-note">'+esc(member.job_title||"Membre AfriFlow")+'</p></div></div><div class="member-public-info"><div><small>Département</small>'+esc(member.department||"Non renseigné")+'</div><div><small>Organisation</small>'+esc(member.organization||"AfriFlow")+'</div><div><small>Pays</small>'+esc(member.country||"Non renseigné")+'</div><div><small>Ville</small>'+esc(member.city||"Non renseignée")+'</div></div>'+(member.bio?'<p class="member-bio">'+esc(member.bio)+'</p>':'')+'<div class="profile-actions" style="justify-content:flex-start"><button type="button" class="p" id="memberWrite">Écrire à '+esc((member.name||"").split(" ")[0])+'</button></div>';
  $("memberWrite").onclick=function(){openDirectChat(member)};
}

// Ne jamais ouvrir automatiquement le clavier mobile : seule une action explicite sur la zone de saisie l'active.
// Aucun focus() sur le textarea à l'ouverture ou après chargement.
async function openDirectChat(member){
  var card=$("memberHubDetail");if(!card)return;
  card.innerHTML='<div class="member-chat"><div class="member-chat-head">'+avatar(member.avatar_kind,member.avatar_value,member.name)+'<div><b>'+esc(member.name||"Membre AfriFlow")+'</b><small>Discussion privée</small></div></div><div id="memberChatLog" class="member-chat-log"><p class="profile-note">Chargement…</p></div><div class="member-chat-compose"><textarea id="memberChatText" maxlength="5000" placeholder="Écrire un message…"></textarea><button type="button" class="p" id="memberChatSend">Envoyer</button></div></div>';
  async function render(){try{var rows=await directRows(member),log=$("memberChatLog"),mine=String(window.loggedUserEmail||"").toLowerCase();if(!log)return;log.innerHTML=rows.length?rows.map(function(x){var v=x.value||{},own=String(v.from||"").toLowerCase()===mine;return '<div class="member-bubble'+(own?' mine':'')+'>'+esc(v.body||"")+'<small>'+esc(directTime(v.ts))+'</small></div>'}).join(""):'<p class="profile-note">Commencez la discussion avec '+esc(member.name||"ce membre")+'.</p>';log.scrollTop=log.scrollHeight;var unread=rows.filter(function(x){return String(x.value.from||"").toLowerCase()===member.email&&!x.value.read});if(unread.length){await Promise.all(unread.map(function(x){return window.__sb.from(window.__TABLE||"afriflow_state").update({value:Object.assign({},x.value,{read:true})}).eq("key",x.key)}));}}catch(e){var log=$("memberChatLog");if(log)log.innerHTML='<p class="profile-note">Conversation indisponible : '+esc(e.message||e)+'</p>'}}
  $("memberChatSend").onclick=async function(){var input=$("memberChatText"),text=input.value.trim(),btn=this;if(!text)return;btn.disabled=true;try{await sendDirect(member,text);input.value="";await render()}catch(e){if(window.toast)toast("Envoi impossible : "+(e.message||e))}finally{btn.disabled=false}};
  $("memberChatText").onkeydown=function(e){if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();$("memberChatSend").click()}};
  await render();
}
function readPhoto(file){return new Promise(function(resolve,reject){var r=new FileReader();r.onload=function(){var im=new Image();im.onload=function(){var s=Math.min(1,320/Math.max(im.width,im.height)),c=document.createElement("canvas");c.width=Math.max(1,Math.round(im.width*s));c.height=Math.max(1,Math.round(im.height*s));c.getContext("2d").drawImage(im,0,0,c.width,c.height);resolve(c.toDataURL("image/jpeg",.82))};im.onerror=function(){reject(new Error("Photo illisible."))};im.src=r.result};r.onerror=function(){reject(new Error("Lecture de la photo impossible."))};r.readAsDataURL(file)})}
function bindProfile(){
  $("profileMain").querySelectorAll("[data-profile-tab]").forEach(function(b){b.onclick=function(){directoryPage()}});
  bindAvatarEditor();
  $("pf_photo").onchange=function(){var f=this.files[0];if(!f)return;readPhoto(f).then(function(data){chosen={kind:"photo",value:data};renderAvatarEditor()}).catch(function(e){$("pfErr").textContent=e.message})};
  $("pfSave").onclick=saveProfile;
}
async function saveProfile(){
  var p=current.profile,d=current.directory,err=$("pfErr"),v=function(id){var x=$("pf_"+id);return x?x.value.trim():""},first=v("first"),last=v("last"),phone=v("phone"),birth=v("birth"),countryCode=v("countryCode"),country=window.AfriCountries&&countryCode?window.AfriCountries.name(countryCode):(p.country||""),city=v("city"),address=v("address");
  var required=shareholderProfileRequired();if(required&&(!first||!last||!phone||!birth||!countryCode||!city||!address||!chosen.kind||!chosen.value)){err.textContent="Renseignez les champs marqués d’un astérisque et choisissez un portrait.";return}
  var btn=$("pfSave");btn.disabled=true;err.textContent="";var now=new Date().toISOString(),display=(first+" "+last).trim()||String(current.user.email).split("@")[0],due=p.profile_due_at||new Date(Date.now()+15*86400000).toISOString();
  try{
    var profile={user_id:current.user.id,email:String(current.user.email).toLowerCase(),first_name:first,last_name:last,phone:phone,address:address,birth_date:birth,country:country,country_code:countryCode||null,city:city,job_title:v("job"),department:v("department"),organization:v("organization"),languages:v("languages"),emergency_name:v("emergencyName"),emergency_phone:v("emergencyPhone"),profile_completed_at:required?now:(p.profile_completed_at||null),profile_due_at:due,updated_at:now};
    var pub={user_id:current.user.id,email:String(current.user.email).toLowerCase(),first_name:first,last_name:last,display_name:display,avatar_kind:chosen.kind,avatar_value:chosen.value,job_title:v("job"),department:v("department"),organization:v("organization"),country:country,country_code:countryCode||null,city:city,bio:v("bio"),updated_at:now};
    var a=await window.__sb.from("afriflow_profiles").upsert(profile,{onConflict:"user_id"});if(a.error)throw a.error;var b=await window.__sb.from("afriflow_member_directory").upsert(pub,{onConflict:"user_id"});if(b.error)throw b.error;
    current.profile=profile;current.directory=pub;window.USER_NAME=display;headerRevision++;headerOwner=profileEmail();updateHeader(profile,pub,current.user);if(window.toast)toast("Profil enregistré.");profilePage();
  }catch(e){err.textContent="Enregistrement impossible : "+(e.message||e)}finally{btn.disabled=false}
}
// Only present a neutral loading shape; never reuse an old member's form.
function profileLoadingHTML(){
  return '<section class="af-profile-loading" role="status"><p class="profile-note">Chargement du profil…</p><div aria-hidden="true" class="af-profile-loading-card"><i></i><div><b></b><span></span><span></span></div></div><div class="af-profile-loading-lines" aria-hidden="true"><span></span><span></span><span></span></div></section>';
}
async function openProfileContent(){
  var run=++profileViewRun,main=$("profileMain");
  var owner=profileEmail();
  main.innerHTML=profileLoadingHTML();
  main.setAttribute("aria-busy","true");
  function live(){return run===profileViewRun&&owner===profileEmail()&&$("profilePanel").classList.contains("open");}
  try{await load(run);if(live())profilePage();}
  catch(e){if(live())main.innerHTML='<section class="profile-card"><h3>Profil indisponible</h3><p class="profile-note">'+esc(e.message||e)+'</p></section>';}
  finally{if(run===profileViewRun)main.removeAttribute("aria-busy");}
}
async function open(){var p=$("profilePanel");p.classList.remove("member-hub-mode","member-selected");p.classList.add("open");p.setAttribute("aria-hidden","false");document.body.classList.add("af-profile-open");p.scrollTop=0;await openProfileContent()}

$("profileOpen").onclick=open;$("profileClose").onclick=close;window.AfriProfileOpen=open;document.addEventListener("keydown",function(e){if(e.key==="Escape"&&$("profilePanel").classList.contains("open"))close()});
var prior=window.onRole;window.onRole=function(){if(prior)prior();if(window.loggedUserEmail)loadHeader().catch(function(){});mountMemberHub()};
var priorLogout=window.logout;window.logout=function(message){profileViewRun++;resetProfileSession("");$("profileMain").removeAttribute("aria-busy");$("profileMain").innerHTML='<p class="profile-note">Chargement du profil…</p>';updateReminder(false);mountMemberHub();if(priorLogout)priorLogout(message)};
/* A two-second global refresh kept rebuilding the member hub even when nothing
   changed. Authentication and role events above already refresh immediately. */
setInterval(function(){if(window.loggedUserEmail&&headerOwner!==profileEmail())loadHeader().catch(function(){});mountMemberHub()},30000);
/* Efface un ancien marqueur de test affiché littéralement dans certaines installations. */
Array.prototype.slice.call(document.body.childNodes).forEach(function(n){if(n.nodeType===3&&String(n.nodeValue||"").trim()==="\\n")n.remove()});
mountMemberHub();
})();

// AF_PROFILE_DESIGN_LOADER — UI-only asset loading after a verified workspace
// role. The profile module and server authorization remain independent.
(function(){
  "use strict";
  var verifiedOwner="",verifiedRole="",styleReady=false,loaded=false,pending=null;
  function email(){return String(window.loggedUserEmail||"").trim().toLowerCase();}
  function allowed(){
    return !!verifiedOwner&&verifiedOwner===email()&&verifiedRole===window.USER_ROLE&&
      (verifiedRole==="admin"||window.afriMarketSession?.access_mode==="shareholder_approved");
  }
  function loadStyles(link){
    if(styleReady)return Promise.resolve();
    return new Promise(function(resolve,reject){
      link.onload=function(){link.onload=link.onerror=null;styleReady=true;resolve();};
      link.onerror=function(){link.onload=link.onerror=null;link.removeAttribute("href");reject(new Error("Style indisponible"));};
      link.href=link.dataset.profileHref;
    });
  }
  function loadDesign(){
    if(!allowed()||loaded)return Promise.resolve();
    if(pending)return pending;
    var link=document.getElementById("afAdminProfileAssets");
    if(!link||!/^\.\/afriflow-admin-profile\.css\?v=[A-Za-z0-9._-]+$/.test(link.dataset.profileHref||"")||
       !/^\.\/afriflow-admin-profile\.js\?v=[A-Za-z0-9._-]+$/.test(link.dataset.profileSrc||""))return Promise.resolve();
    pending=loadStyles(link).then(function(){
      // Logout or an unapproved account during CSS loading cannot request JS.
      if(!allowed()||loaded)return;
      return new Promise(function(resolve,reject){
        var script=document.createElement("script");script.src=link.dataset.profileSrc;
        script.onload=function(){loaded=true;resolve();};
        script.onerror=function(){script.remove();reject(new Error("Présentation indisponible"));};
        document.head.appendChild(script);
      });
    }).catch(function(){/* The base profile stays usable; retry on next profile opening. */})
      .finally(function(){pending=null;});
    return pending;
  }
  window.AfriProfileDesignReady=loadDesign;
  window.addEventListener("afriflow:verified-role",function(event){
    verifiedOwner=email();verifiedRole=String(event.detail?.role||"");
    loadDesign();
  });
  function restoreDesign(){
    // Only the visual layer. Card access still requires a server check.
    if(!email() || window.afriMarketSession?.access_mode!=="shareholder_approved" ||
       !["reader","editor"].includes(window.USER_ROLE))return;
    verifiedOwner=email();verifiedRole=window.USER_ROLE;
    loadDesign();
  }
  restoreDesign();
  window.addEventListener("pageshow",restoreDesign);
  window.addEventListener("afriflow:startup-ready",restoreDesign);
  document.addEventListener("DOMContentLoaded",loadDesign,{once:true});
  document.addEventListener("click",function(event){
    if(event.target.closest?.("#menuBtn"))restoreDesign();
    if(event.target.closest?.("#profileOpen,#memberHubProfile,#afMemberEntry"))loadDesign();
  });
})();

// Shared member announcements
(() => {
  const side=document.getElementById('side');
  if(!side)return;
  const make=(tag,parent,label)=>{
    const el=document.createElement(tag);
    if(label)el.textContent=label;
    if(tag==='button')el.type='button';
    parent.append(el);
    return el;
  };
  make('style',document.head).textContent=`
  #side [data-news-host]{position:relative!important;flex-shrink:0!important}
  #side [data-news-host] .af-story{position:absolute;inset:0;display:flex;flex-direction:column;justify-content:center;gap:6px;border-radius:18px;padding:12px 16px;background:linear-gradient(145deg,#134b39,#092f29);color:#fff;font:normal 14px/1.35 system-ui;text-align:left;overflow-wrap:anywhere;white-space:pre-wrap;overflow:hidden}
  #side .af-story strong{color:#ffda8b;font-size:16px}
  #side .af-story span{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:4;overflow:hidden}
  #side .af-news-tools{flex:none;display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:5px;margin:0 0 10px}
  #side .af-news-tools button,#afNewsEditor button{background:#145039!important;color:white!important;border:0!important;border-radius:18px!important;min-height:36px!important;padding:6px 12px!important;font:600 14px system-ui!important;width:auto!important;cursor:pointer}
  #afNewsEditor{box-sizing:border-box;width:min(440px,93vw);max-height:85dvh;border:0;border-radius:22px;padding:20px;background:#f6faf8;color:#143e32;font:16px/1.4 system-ui;overflow-wrap:anywhere;text-align:left}
  #afNewsEditor::backdrop{background:#001f1bb3}
  #afNewsEditor h2{font-size:21px;margin:0 0 10px}
  #afNewsEditor input,#afNewsEditor textarea{display:block;width:100%;margin:4px 0 10px;padding:9px;box-sizing:border-box;border:1px solid #90ab9f;border-radius:10px;font:16px system-ui;background:white;color:#123629}
  #afNewsEditor button{margin:4px 5px 4px 0}
  #afNewsEditor button:disabled{opacity:.5}
  #side .af-story.withPhoto{justify-content:flex-end!important;padding:0!important}
  #side .af-story.withPhoto img{position:absolute;inset:0;width:100%!important;height:100%!important;max-height:none!important;object-fit:cover;border-radius:inherit}
  #side .af-story.withPhoto div{position:relative;padding:26px 14px 12px;width:100%;box-sizing:border-box;background:linear-gradient(transparent,#071f19e8 45%);color:white}
  #side .af-story.withPhoto span,#side .af-story.withPhoto strong{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
  #afNewsEditor img,#afNewsEditor canvas{display:block;width:100%;height:auto;border-radius:14px;margin:10px 0}
  #afNewsEditor canvas{touch-action:none;cursor:grab}
  #afNewsEditor [hidden]{display:none!important}
  #afNewsEditor select{font:inherit;width:100%;border:1px solid #90ab9f;padding:9px;border-radius:10px;background:white;color:#123629;margin:4px 0 10px}
  #afNewsEditor input[type=file]{font-size:14px}
  #afNewsEditor input[type=range]{accent-color:#145039;padding:0}
  #afNewsEditor p{white-space:pre-wrap}
  #afNewsEditor article{border-top:1px solid #c0d5cb;padding:10px 0}
  #afNewsEditor video,#afNewsEditor audio{display:block;width:100%;max-height:52dvh;border-radius:14px;margin:10px 0}
  #afNewsEditor video{background:#102f28;object-fit:contain}
  .af-news-media-badge{display:block!important;padding:10px 12px!important;background:#dfe9e3;color:#123629!important;border-radius:12px;font-weight:650;line-height:1.35!important}
  #side .af-story .af-news-media-badge{background:#f1faf5ec;color:#123629!important}
  .af-news-link-badge{display:block;color:inherit;font:600 12px/1.3 system-ui;overflow-wrap:anywhere;opacity:.95}
  #afNewsEditor .af-link-hint,#afNewsEditor .af-link-help{display:block;line-height:1.45;margin:6px 0}
  #afNewsEditor .af-link-preview{display:block;margin:8px 0 4px}
  #afNewsEditor .af-external-link{display:block;padding:12px 14px;border:1px solid #90ab9f;border-radius:12px;text-align:center;background:#15523f;color:white!important;font:600 14px system-ui;overflow-wrap:anywhere}
  #afNewsEditor .af-news-media-status{font-size:13px;color:#23483c}
  `;
  const targets={market:'Marketplace',documents:'Documents',treasury:'Trésorerie',direction:'Direction et secrétariat',messages:'Messagerie'};
  function photo(parent,item){
    if(!/^data:image\/(jpeg|gif);base64,/.test(item.image||''))return;
    const img=make('img',parent);
    img.alt=item.title||item.body||'Illustration de l’annonce';
    img.src=item.image;
  }
  const mediaFormats={'video/mp4':12*1024*1024,'audio/mpeg':8*1024*1024,'audio/mp4':8*1024*1024,'image/jpeg':2*1024*1024,'image/gif':3*1024*1024};
  const mediaUUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  const validMedia=m=>m&&mediaUUID.test(m.id||'')&&Object.hasOwn(mediaFormats,m.mime)&&Number.isSafeInteger(m.size)&&m.size>0&&m.size<=mediaFormats[m.mime];
  const imageMedia=m=>validMedia(m)&&m.mime.startsWith('image/');
  // External URLs are treated as text until a user explicitly opens one.
  // Never send an arbitrary destination to a server-side preview fetch.
  function externalLink(value){
    if(typeof value!=='string'||value.length>2048||!/^https:\/\/[a-zA-Z0-9.-]+(?:[/?#][A-Za-z0-9._~!$&'()*+,;=:@%/?#-]*)?$/.test(value))return null;
    if(/%(?![0-9a-f]{2})|%(?:0[0-9a-f]|1[0-9a-f]|7f|5c)/i.test(value))return null;
    try{
      const u=new URL(value),host=u.hostname.toLowerCase();
      if(u.protocol!=='https:'||u.port||u.username||u.password||!/^([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(host)||/\.(?:local|localhost|internal|test|invalid|onion|lan|home|corp)$/.test(host))return null;
      return {url:u.href,host};
    }catch{return null}
  }
  function linkBadge(parent,item){
    const link=externalLink(item.external_url);
    if(link){const badge=make('small',parent,'↗ '+link.host);badge.className='af-news-link-badge';}
  }

  const typeLabel=m=>m.mime==='video/mp4'?'Vidéo':m.mime==='image/gif'?'GIF animé':m.mime==='image/jpeg'?'Photo':'Message audio';
  function mediaBadge(parent,item){
    if(!validMedia(item.media))return;
    const label=make('small',parent,imageMedia(item.media)?typeLabel(item.media)+' • Dropbox':'▶ '+typeLabel(item.media)+' • toucher pour écouter ou regarder');
    label.className='af-news-media-badge';
  }
  let current;
  const admin=()=>window.USER_ROLE==='admin';
  const host=()=>side.querySelector(admin()?'#afvSidePromo':'#afMemberEntry[data-card-mini]');
  const owner=()=>window.loggedUserEmail;
  function mount(){
    const card=host();
    if(current && current.card===card && current.owner===owner() && current.face===card?.firstElementChild)return;
    current?.destroy();
    current=null;
    if(!card||!owner()||!card.firstElementChild)return;
    const face=card.firstElementChild, label=card.getAttribute('aria-label');
    const tools=document.createElement('div');
    tools.className='af-news-tools';
    card.after(tools);
    card.dataset.newsHost='';
    let list=[], revision=0, index=0, story, dialog, paused=false, timer, loading=false;
    let disposeMedia=()=>{}, activeMediaId=null;
    // At most eight published images, memory only; never fetch a future slide.
    // In-flight data is discarded on session/menu exit or publication removal.
    const pictureCache=new Map();
    const forgetPicture=(id,entry)=>{if(entry.url)URL.revokeObjectURL(entry.url);pictureCache.delete(id)};
    const clearPictures=()=>{for(const [id,p] of pictureCache)forgetPicture(id,p)};
    const isCurrentPicture=m=>list.some(v=>imageMedia(v.media)&&v.media.id===m.id&&v.media.size===m.size&&v.media.mime===m.mime);
    const prunePictures=()=>{for(const [id,p] of pictureCache)if(!isCurrentPicture(p.media))forgetPicture(id,p)};
    function picture(parent,item,load=true){
      if(!imageMedia(item.media)){photo(parent,item);return;}
      if(!load){mediaBadge(parent,item);return;}
      const m=item.media,img=make('img',parent);
      img.alt=item.title||item.body||'Illustration de l’annonce';
      if(!visible()||!isCurrentPicture(m))return;
      let entry=pictureCache.get(m.id);
      if(!entry){
        entry={media:m,url:null,promise:null};pictureCache.set(m.id,entry);
        entry.promise=(async()=>{
          try{
            const r=await window.__sb.functions.invoke('afriflow-news-media',{body:{action:'read',id:m.id}});
            if(!live()||!visible()||!isCurrentPicture(m)||pictureCache.get(m.id)!==entry)return null;
            if(r.error||!(r.data instanceof Blob)||r.data.size!==m.size)throw Error();
            entry.url=URL.createObjectURL(new Blob([r.data],{type:m.mime}));return entry.url;
          }catch{if(pictureCache.get(m.id)===entry)forgetPicture(m.id,entry);return null;}
        })();
      }
      entry.promise.then(url=>{if(url&&live()&&visible()&&img.isConnected&&isCurrentPicture(m)&&pictureCache.get(m.id)===entry)img.src=url});
    }
    const releaseMedia=()=>{disposeMedia();disposeMedia=()=>{};activeMediaId=null};
    const state=current={card,face,owner:owner(),destroy(){
      clearTimeout(timer);
      stopCounting();releaseMedia();clearPictures();dialog?.remove();tools.remove();story?.remove();face.style.visibility='';
      card.removeEventListener('click',detail,true);
      card.setAttribute('aria-label',label);
      delete card.dataset.newsHost;
    }};
    const live=()=>current===state&&host()===card&&owner()===state.owner;
    const visible=()=>live()&&!document.hidden&&side.classList.contains('on');
    function schedule(){
      clearTimeout(timer);
      if(visible()&&list.length&&!paused&&!dialog?.open)
        timer=setTimeout(()=>{if(visible())show((index+1)%(list.length+1))},6500);
    }
    const prev=make('button',tools,'‹'), toggle=make('button',tools), next=make('button',tools,'›');
    prev.ariaLabel='Précédent';next.ariaLabel='Suivant';
    prev.onclick=()=>show((index+list.length)%(list.length+1));
    next.onclick=()=>show((index+1)%(list.length+1));
    toggle.onclick=()=>{paused=!paused;show(index)};
    if(admin())make('button',tools,'Gérer le carrousel').onclick=()=>open(true);
    let tick, observer;
    const sent=new Map();
    function stopCounting(){
      clearInterval(tick);
      observer?.disconnect();
    }
    const participant=()=>live()&&!admin()&&window.afriMarketSession?.access_mode==='shareholder_approved';
    async function record(event,rev,pos){
      const sb=window.__sb,id=window.afriMarketSession?.user_id;
      if(!participant()||!sb||!id||!navigator.onLine)return;
      const key=[id,rev,pos,event].join('/');
      if(event==='display'&&Date.now()-(sent.get(key)||0)<60000)return;
      try{
        const session=(await sb.auth.getSession()).data?.session;
        if(!participant()||sb!==window.__sb||session?.user?.id!==id||window.afriMarketSession?.user_id!==id)return;
        const ua=navigator.userAgent;
        const device=/iPad|Tablet|Android(?!.*Mobile)/i.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)?'tablet':
          /Android|iPhone|iPod|Mobile/i.test(ua)||navigator.userAgentData?.mobile?'mobile':'desktop';
        const result=await sb.rpc('af_news_receipt',{p_revision:rev,p_position:pos,p_device:device,p_event:event});
        if(result.data===true&&!result.error)sent.set(key,Date.now());
      }catch{}
    }
    function track(el,rev,pos){
      if(!participant()||!window.IntersectionObserver)return;
      let ratio=0,start=null,last=0;
      const reset=()=>{start=null};
      observer=new IntersectionObserver(entries=>{
        for(const entry of entries){
          if(entry.target!==el)continue;
          ratio=entry.intersectionRatio;
          if(ratio<.75)reset();
        }
      },{threshold:[0,.75,1]});
      observer.observe(el);
      tick=setInterval(()=>{
        const now=performance.now(),img=el.querySelector('img');
        if(now-last>600)reset();
        last=now;
        if(!visible()||!document.hasFocus()||ratio<.75||dialog?.open||!el.isConnected||
           (img&&(!img.complete||!img.naturalWidth)))return reset();
        const r=el.getBoundingClientRect();
        let hits=0;
        for(const x of [.125,.375,.625,.875])for(const y of [.125,.375,.625,.875]){
          const top=document.elementFromPoint(r.left+x*r.width,r.top+y*r.height);
          if(top&&(top===card||el.contains(top)))hits++;
        }
        if(hits<12)return reset();
        if(start===null)start=now;
        if(now-start>=2000){stopCounting();record('display',rev,pos)}
      },200);
    }
    if(!admin()){
      const notice=make('small',tools,'L’administration reçoit ton nom, la date, l’heure et le type d’appareil lors des affichages et ouvertures des annonces.');
      notice.style.cssText='display:block;width:100%;padding:6px 9px;border-radius:10px;font:12px/1.35 system-ui;color:#23483c;background:#f1faf5eb';
    }
    function show(i){
      stopCounting();
      index=i;
      for(const b of [prev,toggle,next])b.style.display=list.length?'':'none';
      tools.style.display=list.length||admin()?'flex':'none';
      toggle.textContent=(paused?'▶ ':'Ⅱ ')+(i+1)+' / '+(list.length+1);
      toggle.ariaLabel=paused?'Reprendre':'Suspendre';
      story?.remove();story=null;
      face.style.visibility=i?'hidden':'';
      card.setAttribute('aria-label',i?'Lire '+(list[i-1].title||'l’annonce'):label);
      if(i){
        story=make('div',card);story.className='af-story';
        const v=list[i-1];
        const withPicture=v.image||imageMedia(v.media);
        if(withPicture){story.classList.add('withPhoto');picture(story,v)}
        else mediaBadge(story,v);
        if(v.title||v.body||externalLink(v.external_url)){
          const box=withPicture?make('div',story):story;
          if(v.title)make('strong',box,v.title);
          if(v.body)make('span',box,v.body);
          linkBadge(box,v);
        }
        track(story,revision,i);
      }
      schedule();
    }
    function detail(e){
      if(!index)return;
      e.preventDefault();e.stopImmediatePropagation();
      if(e.isTrusted&&visible()&&!dialog?.open)record('open',revision,index);
      open(false);
    }
    card.addEventListener('click',detail,true);
    async function read(){
      const {data,error}=await window.__sb.rpc('af_member_news_since',{p_revision:revision});
      if(!error&&revision&&data?.revision===revision)return;
      if(error||!Array.isArray(data?.items)||!data.revision){
        if(['42501','PGRST301','PGRST302'].includes(error?.code)){clearPictures();if(activeMediaId){releaseMedia();dialog?.close();}list=[];show(0);}
        throw Error();
      }
      if(live()&&data.revision>revision){
        revision=data.revision;list=data.items;prunePictures();
        if(activeMediaId&&!list.some(v=>v.media?.id===activeMediaId))dialog?.close();
        show(0);
      }
    }
    state.refresh=async(reset)=>{
      if(reset)show(0);
      if(!visible()){clearPictures();if(activeMediaId){releaseMedia();dialog?.close();}}
      if(!visible()||loading)return;
      loading=true;
      try{await read()}catch{}finally{loading=false}
    };
    async function open(edit){
      if(!live()||dialog?.open)return;
      clearTimeout(timer);releaseMedia();
      const d=dialog=make('dialog',document.body);
      d.id='afNewsEditor';
      d.onclose=()=>{if(dialog===d){releaseMedia();dialog=null;if(live())schedule()}d.remove()};
      d.addEventListener('keydown',e=>e.stopPropagation());
      const item=list[index-1];
      make('h2',d,edit?'Gérer le carrousel':item.title||'Annonce');
      const close=make('button',d,'Fermer');close.onclick=()=>d.close();
      d.showModal();
      if(!edit){
        picture(d,item);
        if(imageMedia(item.media))activeMediaId=item.media.id;
        if(validMedia(item.media)&&!imageMedia(item.media)){
          const m=item.media;
          activeMediaId=m.id;
          const player=make(m.mime==='video/mp4'?'video':'audio',d);
          player.controls=true;player.preload='none';player.hidden=true;
          if(m.mime==='video/mp4'){player.playsInline=true;player.muted=true;}
          const play=make('button',d,'Charger • '+typeLabel(m));
          const note=make('p',d,'Lecture à la demande. Le carrousel reste en pause.');
          note.className='af-news-media-status';note.setAttribute('role','status');
          let localUrl,closed=false;
          disposeMedia=()=>{closed=true;player.pause();player.removeAttribute('src');player.load();if(localUrl)URL.revokeObjectURL(localUrl);localUrl=null;};
          player.onerror=()=>{if(!closed)note.textContent='Ce fichier ne peut pas être lu sur cet appareil.'};
          play.onclick=async()=>{
            if(!live()||!d.open||closed)return;
            play.disabled=true;note.textContent='Chargement sécurisé du média…';
            try{
              const response=await window.__sb.functions.invoke('afriflow-news-media',{body:{action:'read',id:m.id}});
              if(!live()||!d.open||closed)return;
              if(response.error||!(response.data instanceof Blob)||response.data.size!==m.size)throw Error();
              localUrl=URL.createObjectURL(new Blob([response.data],{type:m.mime}));
              player.src=localUrl;player.hidden=false;play.hidden=true;
              note.textContent='Média prêt. Appuie sur lecture.'+(m.mime==='video/mp4'?' Le son est désactivé au départ.':'');
            }catch{if(!closed){note.textContent='Média indisponible. Réessaie.';play.disabled=false;}}
          };
        }
        if(item.body)make('p',d,item.body);
        const link=externalLink(item.external_url);
        if(link){
          const go=make('a',d,'Ouvrir le lien externe ↗ '+link.host);
          go.className='af-external-link';go.href=link.url;go.target='_blank';go.rel='noopener noreferrer';go.referrerPolicy='no-referrer';
          make('small',d,'Ce lien ouvre un autre site. Aucune vidéo externe ne démarre ici.');
        }
        if(Object.hasOwn(targets,item.target)){
          const goto=make('button',d,'Ouvrir • '+targets[item.target]);
          goto.onclick=()=>{
            if(!live())return;
            const target=side.querySelector(item.target==='documents'?'[data-dv-nav],.nv[data-id="documents"]':'.nv[data-id="'+item.target+'"]');
            if(!target){goto.textContent='Rubrique indisponible';return}
            d.close();target.click();
          };
        }
        return;
      }
      const status=make('p',d,'Chargement…');status.setAttribute('role','status');
      try{await read()}catch{status.textContent='Chargement impossible. Ferme puis réessaie.';return}
      if(!live()||!d.open||!admin())return;
      let base=revision, saved=list.slice(), selected=-1, busy=false;
      status.textContent='Visible par tous les actionnaires approuvés. La carte reste en première position.';
      const connection=make('p',d,'Dropbox : vérification nécessaire avant le transfert.');connection.setAttribute('role','status');
      const checkStorage=make('button',d,'Vérifier la connexion Dropbox');checkStorage.type='button';
      let storageVerified=false;
      async function verifyStorage(){
        if(!live()||!d.open||!admin())return false;
        checkStorage.disabled=true;connection.textContent='Vérification de Dropbox…';
        try{
          const response=await window.__sb.functions.invoke('afriflow-news-media',{body:{action:'status'}}),v=response.data;
          if(response.error||v?.connected!==true||!Number.isFinite(v.used)||!Number.isFinite(v.allocated)||v.requiredScopes===false||!['private','absent'].includes(v.privateFolder))throw Error();
          const gb=n=>(n/1e9).toLocaleString('fr-FR',{maximumFractionDigits:2});
          connection.textContent='Dropbox connecté • '+gb(Math.max(0,v.allocated-v.used))+' Go libres sur '+gb(v.allocated)+' Go. Espace privé vérifié.';
          storageVerified=v.allocated>v.used;file.disabled=!storageVerified;return storageVerified;
        }catch{storageVerified=false;file.disabled=true;connection.textContent='Connexion Dropbox ou espace privé non vérifié. Les annonces existantes restent accessibles.';return false}
        finally{checkStorage.disabled=false;}
      }
      checkStorage.onclick=()=>verifyStorage();
      const form=make('form',d);
      const title=make('input',make('label',form,'Titre facultatif (55 caractères)'));
      const body=make('textarea',make('label',form,'Message facultatif (180 caractères)'));
      title.maxLength=55;body.maxLength=180;body.rows=4;
      const linkInput=make('input',make('label',form,'Lien externe HTTPS facultatif'));
      linkInput.type='url';linkInput.maxLength=2048;linkInput.placeholder='https://…';
      const linkHint=make('small',form,'Lien externe : ajoute un titre, une description et une miniature si tu le souhaites.');
      linkHint.setAttribute('role','status');linkHint.className='af-link-hint';
      const previewLink=make('button',form,'Prévisualiser YouTube');previewLink.type='button';previewLink.className='af-link-preview';
      make('small',form,'L’aperçu YouTube s’affiche en quittant le champ ; seul l’identifiant public est transmis. Les autres liens gardent une carte et une image facultative.').className='af-link-help';

      const file=make('input',make('label',form,'Photo, GIF, vidéo MP4 ou audio MP3/M4A facultatif'));
      file.type='file';file.disabled=true;file.accept='image/gif,image/jpeg,image/png,image/webp,image/heic,image/heif,video/mp4,audio/mpeg,audio/mp4,.m4a,.mp3,.mp4';
      make('small',form,'GIF : 3 Mio ; vidéo MP4 : 12 Mio ; audio MP3/M4A : 8 Mio. Les photos et médias importés sont enregistrés dans Dropbox, pas dans la base de données. Le GIF conserve son animation.');
      const hint=make('small',form);hint.setAttribute('role','status');
      const animation=make('img',form);animation.alt='Aperçu du GIF animé';
      const crop=make('div',form);
      const canvas=make('canvas',crop);canvas.width=1600;canvas.height=1008;
      const ctx=canvas.getContext('2d',{alpha:false});
      const zoom=make('input',make('label',crop,'Zoom • déplace la photo avec le doigt ou la souris'));
      zoom.type='range';zoom.min=1;zoom.max=4;zoom.step=.01;
      const mediaPreview=make('div',form);
      const remove=make('button',form,'Enlever le fichier');
      const target=make('select',make('label',form,'Lien vers une rubrique'));
      make('option',target,'Aucun lien').value='';
      for(const [key,name] of Object.entries(targets))make('option',target,name).value=key;
      let source,stored,dx,dy,drag,pending,invalid,seq=0,mediaFile,mediaStored,previewUrl;
      function releasePreview(){
        mediaPreview.querySelectorAll('audio,video').forEach(player=>{player.pause();player.removeAttribute('src');player.load()});
        mediaPreview.replaceChildren();
        if(previewUrl)URL.revokeObjectURL(previewUrl);
        previewUrl=null;
      }
      disposeMedia=releasePreview;
      function clearImage(keepFile=false){
        seq++;if(!keepFile)file.value='';zoom.value=1;hint.textContent='';crop.hidden=remove.hidden=animation.hidden=true;animation.removeAttribute('src');
        source=stored=drag=mediaFile=mediaStored=null;pending=invalid=publish.disabled=false;releasePreview();
      }
      remove.onclick=()=>clearImage();
      function readMedia(file){
        clearImage(true);remove.hidden=false;
        const mime=Object.hasOwn(mediaFormats,file.type)?file.type:({'mp3':'audio/mpeg','m4a':'audio/mp4','mp4':'video/mp4'}[file.name.split('.').pop().toLowerCase()]);
        if(!mime||!Object.hasOwn(mediaFormats,mime)||!file.size||file.size>mediaFormats[mime]){
          invalid=publish.disabled=true;hint.textContent='Média non pris en charge ou trop volumineux.';return;
        }
        mediaFile=new File([file],file.name,{type:mime});
        const player=make(mime==='video/mp4'?'video':'audio',mediaPreview);
        player.controls=true;player.preload='metadata';
        if(mime==='video/mp4'){player.playsInline=true;player.muted=true}
        previewUrl=URL.createObjectURL(mediaFile);player.src=previewUrl;
        hint.textContent='Aperçu local. Le média sera transféré dans Dropbox à l’enregistrement.';
      }
      function draw(){
        if(!source)return;
        const w=source.naturalWidth,h=source.naturalHeight;
        const scale=Math.max(canvas.width/w,canvas.height/h)*Number(zoom.value);
        const x=Math.max(0,(w*scale-canvas.width)/2),y=Math.max(0,(h*scale-canvas.height)/2);
        dx=Math.max(-x,Math.min(x,dx));dy=Math.max(-y,Math.min(y,dy));
        ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
        ctx.drawImage(source,dx-x,dy-y,w*scale,h*scale);
      }
      zoom.oninput=()=>{if(source!==animation){stored=mediaStored=mediaFile=null;draw()}};
      canvas.onpointerdown=e=>{
        if(!e.isPrimary)return;
        canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,dx,dy];
      };
      canvas.onpointermove=e=>{
        if(!drag||!canvas.hasPointerCapture(e.pointerId))return;
        stored=mediaStored=mediaFile=null;
        dx=drag[2]+(e.clientX-drag[0])*canvas.width/canvas.clientWidth;
        dy=drag[3]+(e.clientY-drag[1])*canvas.height/canvas.clientHeight;
        draw();
      };
      canvas.onlostpointercapture=()=>{drag=null};
      async function compress(){
        for(const width of [1600,1200,800]){
          const out=document.createElement('canvas');out.width=width;out.height=Math.round(width*0.63);
          out.getContext('2d').drawImage(canvas,0,0,width,out.height);
          for(const quality of [.94,.87,.78]){
            const blob=await new Promise(resolve=>out.toBlob(resolve,'image/jpeg',quality));
            if(blob?.type==='image/jpeg'&&blob.size>0&&blob.size<=mediaFormats['image/jpeg'])return new File([blob],'annonce.jpg',{type:'image/jpeg'});
          }
        }
      }
      async function loadImage(input,existing=false){
        clearImage(!existing);
        const id=++seq;
        pending=publish.disabled=true;invalid=false;remove.hidden=false;crop.hidden=animation.hidden=true;
        hint.textContent='Préparation de la photo…';
        let url;
        try{
          const gif=existing?input.startsWith('data:image/gif;base64,'):input.type==='image/gif';
          if(gif){
            if(!existing&&input.size>mediaFormats['image/gif'])throw Error('gifSize');
            if(existing&&!/^data:image\/gif;base64,R0lGOD[dl]h/.test(input))throw Error();
            if(id!==seq||!d.open)return;
            if(!existing){previewUrl=URL.createObjectURL(input);mediaFile=new File([input],input.name,{type:'image/gif'});}
            animation.src=existing?input:previewUrl;await animation.decode();
            if(id!==seq||!d.open)return;
            source=animation;stored=existing?input:null;animation.hidden=false;
            hint.textContent='GIF animé conservé sans recadrage.'+(existing?'':' Il sera transféré dans Dropbox à l’enregistrement.');return;
          }
          if(!existing&&(input.size>25*1024*1024||!/^image\/(jpeg|png|webp|heic|heif)$/i.test(input.type)))throw Error();
          const img=new Image();
          img.src=existing?input:(url=URL.createObjectURL(input));
          await img.decode();
          if(id!==seq||!d.open)return;
          source=img;stored=existing?input:null;dx=dy=0;zoom.value=1;
          crop.hidden=false;hint.textContent='';draw();
        }catch(err){
          if(id===seq){invalid=true;hint.textContent=err?.message==='gifSize'?'GIF trop lourd. Maximum 3 Mio.':'Fichier illisible. Choisis un GIF de 3 Mio maximum ou une photo de moins de 25 Mo.'}
        }finally{
          if(url)URL.revokeObjectURL(url);
          if(id===seq){pending=false;publish.disabled=invalid}
        }
      }
      file.onchange=()=>{
        const f=file.files[0];if(!f)return;
        if(/^(audio|video)\//i.test(f.type)||/\.(mp4|mp3|m4a)$/i.test(f.name))readMedia(f);else loadImage(f);
      };

      previewLink.onclick=async()=>{
        const link=externalLink(linkInput.value.trim());
        if(!link){linkHint.textContent='Saisis un lien HTTPS valide.';return}
        if(!['youtube.com','www.youtube.com','m.youtube.com','youtu.be'].includes(link.host)){linkHint.textContent='Aperçu automatique non disponible. Renseigne le titre et la description, ajoute une miniature si tu veux.';return}
        const initial=linkInput.value, generation=seq;
        previewLink.disabled=true;linkHint.textContent='Recherche du titre et de la miniature…';
        try{
          const metadata=await window.__sb.functions.invoke('afriflow-news-media',{body:{action:'link-preview',url:link.url}});
          if(!live()||!d.open||seq!==generation||linkInput.value!==initial)return;
          if(metadata.error||typeof metadata.data?.title!=='string')throw Error();
          if(!title.value.trim())title.value=metadata.data.title.slice(0,55);
          if(!body.value.trim()&&typeof metadata.data.author==='string'&&metadata.data.author)body.value=('Vidéo YouTube • '+metadata.data.author).slice(0,180);
          if(source||mediaFile||mediaStored){linkHint.textContent='Titre proposé. Le fichier déjà choisi est conservé.';return}
          const thumbnail=await window.__sb.functions.invoke('afriflow-news-media',{body:{action:'link-thumbnail',url:link.url}});
          if(!live()||!d.open||seq!==generation||linkInput.value!==initial)return;
          if(thumbnail.error||!(thumbnail.data instanceof Blob))throw Error();
          await loadImage(new File([thumbnail.data],'miniature-youtube.jpg',{type:'image/jpeg'}));
          if(d.open)linkHint.textContent='Aperçu importé localement. Il ne sera enregistré dans Dropbox qu’à la publication.';
        }catch{if(d.open&&seq===generation)linkHint.textContent='Aperçu indisponible : complète le titre, la description ou la miniature manuellement.'}
        finally{previewLink.disabled=false;}
      };
      linkInput.addEventListener('change',()=>{const link=externalLink(linkInput.value.trim());if(link&&['youtube.com','www.youtube.com','m.youtube.com','youtu.be'].includes(link.host)&&!previewLink.disabled)void previewLink.onclick();});
      const publish=make('button',form,'Publier');publish.type='submit';
      const cancel=make('button',form,'Annuler');
      const rows=make('section',d);
      function reset(){
        form.reset();clearImage();linkHint.textContent='Lien externe : ajoute un titre, une description et une miniature si tu le souhaites.';selected=-1;publish.textContent='Publier';cancel.hidden=true;
      }
      cancel.onclick=reset;
      function report(k){
        const panel=make('section',d);
        panel.className='af-news-report';
        form.hidden=rows.hidden=status.hidden=true;
        const back=make('button',panel,'‹ Retour aux annonces');
        const reload=make('button',panel,'Actualiser le suivi');
        back.onclick=()=>{
          panel.remove();form.hidden=rows.hidden=status.hidden=false;
          rows.querySelectorAll('.af-show-receipts')[k]?.focus();
        };
        make('h2',panel,saved[k].title||'Annonce '+(k+1));
        picture(panel,saved[k]);if(!imageMedia(saved[k].media))mediaBadge(panel,saved[k]);
        if(saved[k].body)make('p',panel,saved[k].body);linkBadge(panel,saved[k]);
        const info=make('p',panel,'Chargement…');info.setAttribute('role','status');
        const search=make('input',panel);search.type='search';search.placeholder='Rechercher un actionnaire';
        search.setAttribute('aria-label',search.placeholder);
        const filter=make('select',panel);filter.setAttribute('aria-label','Filtrer le suivi');
        ['Tous','Affichée','Ouverte','Sans confirmation'].forEach((v,i)=>filter.add(new Option(v,i)));
        const results=make('div',panel);
        const zone=Intl.DateTimeFormat().resolvedOptions().timeZone;
        make('small',panel,'Heure de '+zone+'. Dernier signal par type d’appareil. Affichée = au moins 75 % visibles pendant 2 s. Ouverte = clic ou toucher. Aucun signal ne prouve la lecture. Le suivi repart à zéro si le contenu change.');
        const date=t=>new Date(t).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'medium'});
        const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
        let members=null;
        const matches=(m,i)=>!i||i===3&&!m.devices.length||i===1&&m.devices.some(x=>x.display)||i===2&&m.devices.some(x=>x.open);
        function draw(){
          results.replaceChildren();
          if(!members)return;
          const q=norm(search.value);
          for(const m of members){
            if(!norm(m.name).includes(q)||!matches(m,+filter.value))continue;
            const row=make('article',results);
            make('strong',row,m.name);
            if(!m.devices.length)make('p',row,'Sans confirmation');
            for(const signal of m.devices){
              const line=make('p',row);
              make('b',line,({desktop:'PC',mobile:'Mobile',tablet:'Tablette'})[signal.device]||'Appareil');
              if(signal.display)make('div',line,'Affichée le '+date(signal.display));
              if(signal.open)make('div',line,'Ouverte le '+date(signal.open));
            }
          }
          if(!results.children.length)make('p',results,'Aucun résultat.');
        }
        search.oninput=filter.onchange=draw;
        reload.onclick=async()=>{
          if(!live()||!admin())return;
          reload.disabled=true;members=null;draw();info.textContent='Chargement…';
          try{
            const {data,error}=await window.__sb.rpc('af_admin_news_receipts',{p_revision:base,p_position:k+1});
            if(!live()||!admin()||!panel.isConnected)return;
            if(error||!Array.isArray(data))throw error;
            members=data;
            const count=i=>members.filter(m=>matches(m,i)).length;
            info.textContent=members.length+' actionnaires • Affichages confirmés pour '+count(1)+' • Ouvertures pour '+count(2)+' • Sans confirmation : '+count(3);
            draw();
          }catch(e){info.textContent=e?.message==='revision_conflict'?'Liste modifiée. Ferme puis rouvre le carrousel.':'Suivi indisponible. Réessaie dans un instant.'}
          finally{reload.disabled=false}
        };
        d.scrollTop=0;back.focus();reload.click();
      }
      function render(){
        rows.replaceChildren();
        make('h3',rows,'Annonces publiées ('+saved.length+'/8)');
        saved.forEach((v,k)=>{
          const a=make('article',rows);
          picture(a,v,false);if(!imageMedia(v.media))mediaBadge(a,v);make('strong',a,v.title);make('p',a,v.body);linkBadge(a,v);
          make('button',a,'Modifier').onclick=()=>{
            reset();selected=k;target.value=v.target||"";linkInput.value=v.external_url||'';if(v.image)loadImage(v.image,true);
            if(validMedia(v.media)){mediaStored=v.media;remove.hidden=false;hint.textContent=typeLabel(v.media)+' déjà enregistré(e) dans Dropbox.'}
            title.value=v.title;body.value=v.body;publish.textContent='Enregistrer';cancel.hidden=false;title.focus();
          };
          const follow=make('button',a,'Suivi des vues');
          follow.className='af-show-receipts';follow.onclick=()=>report(k);
          make('button',a,'Retirer').onclick=()=>{
            if(confirm('Retirer cette annonce pour tous les actionnaires ?'))save(saved.filter((_,n)=>n!==k));
          };
        });
      }
      async function save(items){
        if(!live()||!admin()||busy)return;
        if(items.length>8){status.textContent='Retire une annonce avant de publier la suivante.';return}
        busy=true;form.inert=rows.inert=true;status.textContent='Enregistrement…';
        try{
          const {data,error}=await window.__sb.rpc('af_save_member_news',{p_revision:base,p_items:items});
          if(error||!Number.isInteger(data))throw error;
          if(!live())return;
          base=data;saved=items;
          if(data>=revision){revision=data;list=items;prunePictures();show(0)}
          reset();render();status.textContent='Carrousel mis à jour pour les actionnaires approuvés.';
        }catch(e){status.textContent=e?.message==='revision_conflict'?'Liste modifiée ailleurs. Copie ton texte puis rouvre le carrousel.':'Enregistrement non confirmé. Vérifie ta connexion puis réessaie.'}
        finally{busy=false;form.inert=rows.inert=false}
      }
      form.onsubmit=async e=>{
        e.preventDefault();
        const value={title:title.value.trim(),body:body.value.trim()};
        if(pending||invalid||previewLink.disabled)return;
        if(linkInput.value.trim()){
          const external=externalLink(linkInput.value.trim());
          if(!external){linkHint.textContent='Lien HTTPS invalide : vérifie le domaine et l’adresse.';return;}
          if(external.url.length>2048){linkHint.textContent='Lien trop long.';return;}
          value.external_url=external.url;
        }
        if(target.value)value.target=target.value;
        if(source){
          if(stored)value.image=stored; // Preserve untouched legacy images exactly.
          else if(!mediaFile&&!mediaStored){
            // New photo file is only written to Dropbox after publication is requested.
            pending=publish.disabled=true;
            const generation=seq;
            let prepared;try{prepared=await compress()}catch{prepared=null}
            finally{if(generation===seq)pending=publish.disabled=false;}
            if(generation!==seq||!d.open||!live())return;
            mediaFile=prepared;
            if(!mediaFile){hint.textContent='Image trop lourde. Essaie une autre photo.';return}
          }
        }
        if(!value.title&&!value.body&&!value.image&&!mediaFile&&!mediaStored&&!value.external_url){hint.textContent='Ajoute du texte, un fichier ou un lien.';return}
        if(!live()||!admin()||busy)return;
        if(selected<0&&saved.length>=8){status.textContent='Retire une annonce avant de publier la suivante.';return}
        if(mediaFile&&!mediaStored){
          if(!storageVerified){status.textContent='Vérifie d’abord la connexion Dropbox.';return;}
          busy=true;form.inert=rows.inert=true;status.textContent='Transfert privé vers Dropbox…';
          try{
            // Supabase functions-js 2.4.4 drops body when invoke-level Content-Type is specified.
            // Send a real ArrayBuffer and let the SDK choose application/octet-stream.
            const mime=mediaFile.type,bytes=await mediaFile.arrayBuffer();
            if(!live()||!d.open||!admin())return;
            if(bytes.byteLength!==mediaFile.size||!bytes.byteLength)throw Error('empty');
            const response=await window.__sb.functions.invoke('afriflow-news-media',{body:bytes,headers:{'x-af-media-mime':mime,'x-af-media-action':'upload'}});
            if(!live()||!d.open||!admin())return;
            if(response.error){
              const code=response.error.context?.status;
              const messages={400:'Le fichier est arrivé vide. Ferme et rouvre AfriFlow, puis réessaie avec le fichier.',401:'Session expirée. Reconnecte-toi.',403:'Autorisation administrateur ou double authentification requise.',413:'Fichier trop volumineux. Réduis sa taille.',415:'Format non pris en charge ou fichier invalide.',503:'Dropbox temporairement indisponible ou non vérifié.',507:'Espace Dropbox insuffisant.'};
              throw Error(messages[code]||'Transfert non confirmé. Vérifie ta connexion puis réessaie.');
            }
            if(!validMedia(response.data?.media))throw Error('Transfert non confirmé. Réessaie.');
            mediaStored=response.data.media;mediaFile=null;
          }catch(e){status.textContent=(e?.message==='empty'?'Le fichier est vide ou illisible. Choisis-le de nouveau.':e?.message||'Transfert non confirmé. Réessaie.')+' Le carrousel est inchangé.';return}
          finally{busy=false;form.inert=rows.inert=false}
        }
        if(mediaStored)value.media=mediaStored;
        const items=saved.slice();
        if(selected<0)items.unshift(value);else items[selected]=value;
        save(items);
      };
      reset();render();void verifyStorage();
    }
    state.refresh(true);
  }
  new MutationObserver(mount).observe(side,{subtree:true,childList:true});
  const refresh=()=>{mount();current?.refresh(true)};
  new MutationObserver(refresh).observe(side,{attributes:true,attributeFilter:['class']});
  document.addEventListener('visibilitychange',refresh);
  window.addEventListener('online',refresh);
  setInterval(()=>{mount();current?.refresh(false)},15000);
  mount();
})();
