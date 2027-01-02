
/* ===== Comptes, droits, présence en temps réel, journal partagé ===== */
(function(){
var AFRI={}, ch=null, meta=null, online={}, timers=[], lastPend=0;
function SB(){return window.__sb} function TB(){return window.__TABLE||"afriflow_state"}
function iso(){return new Date().toISOString()}
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function hex(b){return Array.prototype.map.call(new Uint8Array(b),function(x){return ("0"+x.toString(16)).slice(-2)}).join("")}
function unhex(h){var a=new Uint8Array(h.length/2);for(var i=0;i<a.length;i++)a[i]=parseInt(h.substr(i*2,2),16);return a}
async function hashPw(pw,salt){
  if(!window.crypto||!crypto.subtle)throw new Error("Le navigateur bloque le chiffrement : ouvrez le site en https.");
  var k=await crypto.subtle.importKey("raw",new TextEncoder().encode(pw),"PBKDF2",false,["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt:unhex(salt),iterations:150000},k,256));
}
async function getRow(key){var r=await SB().from(TB()).select("value").eq("key",key).maybeSingle();if(r.error)throw r.error;return r.data?r.data.value:null}
async function putRow(key,val){var r=await SB().from(TB()).upsert({key:key,value:val,updated_at:iso()});if(r.error)throw r.error}
async function listRows(prefix,lim){var r=await SB().from(TB()).select("key,value,updated_at").like("key",prefix+"%").order("updated_at",{ascending:false}).limit(lim||500);if(r.error)throw r.error;return r.data||[]}
function ukey(e){return "user:"+String(e).toLowerCase()}
function fail(e){var m=String((e&&e.message)||e);return /fetch|network|Failed/i.test(m)?"Connexion au serveur impossible. Vérifiez votre réseau.":m}
function fdt(t){return new Date(t).toLocaleString("fr-FR",{dateStyle:"short",timeStyle:"short"})}
function startupDom(fn){return window.AfriStartup?window.AfriStartup.whenDomReady(fn):Promise.resolve().then(fn)}
function startupAuth(mode){if(window.AfriStartup)window.AfriStartup.resolveAuth(mode)}
function startupRoute(){if(window.AfriStartup)window.AfriStartup.routeReady()}
function startupFailure(error){
  var message="Impossible de rétablir votre session pour le moment. "+fail(error);
  if(window.AfriStartup)window.AfriStartup.fail(message);else oauthError(message);
}
function invalidSession(error){
  if(!error)return false;
  return error.status===401||error.name==="AuthSessionMissingError"||
    /^(session_not_found|user_not_found|refresh_token_not_found|refresh_token_already_used|bad_jwt|invalid_jwt|session_expired)$/.test(String(error.code||""));
}
function clearSessionMarker(){try{localStorage.removeItem("afriflow_session_v1")}catch(ignore){}}

/* --- Comptes (Supabase Auth : mots de passe gérés et hachés par le serveur) --- */
function nameOf(us){var md=us.user_metadata||{};return md.full_name||md.name||String(us.email).split("@")[0]}
function nameParts(name){
  var p=String(name||"").trim().split(/\s+/);return {first:p.shift()||"",last:p.join(" ")};
}
async function ensureMemberProfile(us){
  /* Le profil privé et l'annuaire public sont volontairement séparés. */
  if(!us||!us.id||!us.email)return;
  var email=String(us.email).toLowerCase(),n=nameParts(nameOf(us)),now=iso();
  try{
    var p=await SB().from("afriflow_profiles").insert({
      user_id:us.id,email:email,first_name:n.first,last_name:n.last,
      profile_due_at:new Date(Date.now()+15*24*60*60*1000).toISOString(),created_at:now,updated_at:now
    });
    if(p.error&&p.error.code!=="23505")console.warn("Profil AfriFlow :",p.error.message);
    var d=await SB().from("afriflow_member_directory").insert({
      user_id:us.id,email:email,first_name:n.first,last_name:n.last,
      display_name:String(nameOf(us)||email),created_at:now,updated_at:now
    });
    if(d.error&&d.error.code!=="23505")console.warn("Annuaire AfriFlow :",d.error.message);
  }catch(e){console.warn("Initialisation du profil :",e.message||e)}
}
async function finish(us,intent){
  var email=String(us.email).toLowerCase(),isA=false;
  if(us.factors?.some(f=>f.factor_type==="totp" && f.status==="verified")) await window.AfriSecondFactor.check(SB(),us);
  var a=await SB().rpc("af_is_admin");
  if(a.error)throw new Error("Impossible de vérifier les autorisations du compte : "+fail(a.error));
  if(typeof a.data!=="boolean")throw new Error("Le serveur n’a pas confirmé les autorisations du compte. Réessayez.");
  isA=a.data===true;
  var market=await ensureMarketProfile(us,intent);
  var allowed=isA||["shareholder_approved","collaborator"].includes(market.access_mode);
  var u={email:email,name:nameOf(us),grants:[]};
  if(allowed){
    var stored=await getRow(ukey(email));
    if(stored)u=stored;
    else{
      var ins=await SB().from(TB()).insert({key:ukey(email),value:u,updated_at:iso()});
      if(ins.error&&ins.error.code!=="23505")throw ins.error;
    }
  }
  ensureMemberProfile(us);
  var g=isA?["all"]:(allowed?(u.grants||[]):[]);
  return {ok:true,email:email,name:isA?"Administrateur":(u.name||nameOf(us)),grants:g,role:isA?"admin":(g.length?"editor":"reader"),market:market,authUserId:us.id};
}
function readMarketIntent(){
  var v=document.getElementById("authMarketRole"); var role=v&&v.value;
  try{role=role||sessionStorage.getItem("afriflow_market_intent")}catch(e){}
  return /^(client|shareholder|partner)$/.test(role||"")?role:"client";
}
async function ensureMarketProfile(us,intent){
  if(!us||!us.id)throw new Error("Session utilisateur invalide");
  var selected=/^(client|shareholder|partner)$/.test(intent||"")?intent:null;
  try{
    var existing=await SB().from("afriflow_market_profiles").select("user_id,requested_role,access_mode,selection_confirmed_at").eq("user_id",us.id).maybeSingle();
    if(existing.error)throw existing.error;
    if(existing.data){
      // The former OAuth flow silently created Client profiles. Prompt once for
      // these unconfirmed rows without granting partner/shareholder permissions.
      if(existing.data.access_mode==="client" && !existing.data.selection_confirmed_at)
        return {access_mode:"onboarding_required",legacy_client:true};
      return existing.data;
    }
    if(!selected)return {access_mode:"onboarding_required"};
    var created=await SB().from("afriflow_market_profiles").insert({user_id:us.id,requested_role:selected}).select("user_id,requested_role,access_mode").single();
    if(created.error)throw created.error;return created.data;
  }catch(e){
    /* Fail closed: do not treat an unavailable profile as collaborator access. */
    throw new Error("Impossible de vérifier les autorisations du profil : "+fail(e));
  }
}
/* Choix obligatoire lors du premier login (OAuth, email ou autre).
 * Pas de droits jusqu'à l'insertion et la vérification du profil côté Supabase.
 */
AFRI.promptRoleChoice=async function(){
  if(!SB())throw new Error("Service de comptes indisponible.");
  var response=await SB().auth.getUser(),user=response.data&&response.data.user;
  if(response.error)throw response.error;
  if(!user)throw new Error("Votre session a expiré. Reconnectez-vous.");
  var current=await SB().from("afriflow_market_profiles")
    .select("requested_role,access_mode,selection_confirmed_at").eq("user_id",user.id).maybeSingle();
  if(current.error)throw current.error;
  var unconfirmedClient=Boolean(current.data && current.data.access_mode==="client" && !current.data.selection_confirmed_at);
  if(current.data && !unconfirmedClient){
    var existing=await finish(user);
    if(await enterApp(existing.email,existing.role,existing.name,existing.grants,existing.market,existing.authUserId)===false)return false;
    startupAuth("authenticated");
    return true;
  }
  var overlay=document.getElementById("afRoleChooser");
  if(!overlay){
    overlay=document.createElement("div");overlay.id="afRoleChooser";overlay.setAttribute("role","dialog");
    overlay.setAttribute("aria-modal","true");overlay.setAttribute("aria-labelledby","afRoleHeading");
    overlay.style.cssText="position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;background:rgba(6,24,17,.88);padding:18px";
    overlay.innerHTML='<section style="width:min(100%,500px);max-height:90dvh;overflow:auto;background:#fff;color:#163b2a;padding:27px;border-radius:22px;box-shadow:0 16px 70px #0005;font:16px/1.5 system-ui">'
      +'<h2 id="afRoleHeading" style="margin:0 0 10px">Bienvenue sur AfriFlow</h2>'
      +'<p>Pour votre première connexion, choisissez votre profil. Ce choix ne pourra pas vous donner de droits supplémentaires sans validation.</p>'
      +'<div style="display:grid;gap:12px">'
      +'<button type="button" data-af-role="client">Client — accéder à la Marketplace</button>'
      +'<button type="button" data-af-role="partner">Partenaire — demander une approbation</button>'
      +'<button type="button" data-af-role="shareholder">Actionnaire — demander une approbation</button></div>'
      +'<p id="afRoleMessage" role="status" style="font-size:14px"></p>'
      +'<button type="button" id="afRoleSignout">Déconnexion</button></section>';
    document.body.appendChild(overlay);
    overlay.querySelectorAll("[data-af-role]").forEach(function(button){
      button.style.cssText="width:100%;text-align:left;padding:14px;border:1px solid #bdd8cc;border-radius:12px;background:#f3faf6;color:#164a33;font:inherit;cursor:pointer";
      button.addEventListener("click",async function(){
        var msg=document.getElementById("afRoleMessage");
        overlay.querySelectorAll("button").forEach(function(b){b.disabled=true});
        try{
          var data;
          if(unconfirmedClient){
            var saved=await SB().from("afriflow_market_profiles")
              .update({requested_role:button.dataset.afRole,selection_confirmed_at:new Date().toISOString()})
              .eq("user_id",user.id).is("selection_confirmed_at",null)
              .select("requested_role,access_mode,selection_confirmed_at").single();
            if(saved.error)throw saved.error;
            data=saved.data;
          }else{
            data=await ensureMarketProfile(user,button.dataset.afRole);
          }
          if(!data||data.access_mode==="onboarding_required")throw new Error("Profil non enregistré");
          var info=await finish(user);
          if(await enterApp(info.email,info.role,info.name,info.grants,info.market,info.authUserId)===false){overlay.remove();return;}
          overlay.remove();
          startupAuth("authenticated");
        }catch(e){
          msg.textContent="Erreur : "+fail(e);
          overlay.querySelectorAll("button").forEach(function(b){b.disabled=false});
        }
      });
    });
    overlay.querySelector("#afRoleSignout").onclick=async function(){
      await SB().auth.signOut({scope:"local"});
      overlay.remove();
      if(window.logout)window.logout();else if(window.AfriMarket)window.AfriMarket.openPublic();
      startupAuth("guest");startupRoute();
    };
  }
  overlay.style.display="grid";
  startupAuth("onboarding");startupRoute();
  overlay.querySelector("[data-af-role]").focus();
  return true;
};
AFRI.login=async function(email,pwd,intent,captchaToken){
  try{
    if(!SB())return {ok:false,error:"Service de comptes indisponible."};
    var r;
    if(/^AF-[0-9]{6,12}$/i.test(String(email||"").trim())||/@afriflow\.cc\.cd$/i.test(String(email||"").trim())){
      var login=await SB().functions.invoke("afriflow-member-login",{body:{identifier:email.trim(),password:pwd,captchaToken:captchaToken||""}});
      if(login.error){var detail=null;try{detail=await login.error.context.json()}catch(e){}return {ok:false,error:detail&&detail.error||"Connexion par identifiant indisponible."}}
      if(!login.data||!login.data.access_token||!login.data.refresh_token)return {ok:false,error:"Identifiant ou mot de passe incorrect."};
      var session=await SB().auth.setSession({access_token:login.data.access_token,refresh_token:login.data.refresh_token});
      if(session.error||!session.data.user)return {ok:false,error:"Impossible de créer la session."};
      r={data:{user:session.data.user},error:null};
    }else{
      r=await SB().auth.signInWithPassword({email:email,password:pwd,options:{captchaToken:captchaToken}});
    }
    if(r.error){
      var m=r.error.message||"";
      if(/not confirmed/i.test(m))return {ok:false,error:"Email non confirmé : cliquez sur le lien reçu par email."};
      if(/invalid login/i.test(m))return {ok:false,error:"Email ou mot de passe incorrect. Compte créé avant la mise à jour de sécurité ? Cliquez sur « S'inscrire » avec le même email pour choisir un mot de passe."};
      return {ok:false,error:m};
    }
    return await finish(r.data.user); // First login without a profile requires post-login role choice.
  }catch(e){return {ok:false,error:fail(e)}}
};
AFRI.register=async function(email,name,pwd,intent,captchaToken){
  try{
    if(!SB())return {ok:false,error:"Service de comptes indisponible."};
    if(/@afriflow\.cc\.cd$/i.test(String(email||"").trim()))return {ok:false,error:"Une adresse AfriMail est un identifiant de connexion, pas un nouveau compte. Inscrivez-vous avec votre adresse personnelle."};
    intent=/^(client|shareholder|partner)$/.test(intent||"")?intent:"client";
    try{sessionStorage.setItem("afriflow_market_intent",intent)}catch(e){}
    var r=await SB().auth.signUp({email:email,password:pwd,options:{data:{full_name:name},emailRedirectTo:'https://afriflow.pages.dev/',captchaToken:captchaToken}});
    if(r.error){
      if(/already registered/i.test(r.error.message||""))return {ok:false,error:"Cet email est déjà inscrit. Connectez-vous."};
      return {ok:false,error:r.error.message};
    }
    if(!r.data.session)return {ok:true,confirm:true};
    return await finish(r.data.user,intent);
  }catch(e){return {ok:false,error:fail(e)}}
};
AFRI.resume=async function(){
  if(!SB())throw new Error("Service de comptes indisponible.");
  // A verified absence/invalid session is a guest. Network and profile errors
  // leave the stored session intact and are handled by the startup retry screen.
  var session=await SB().auth.getSession();
  if(session.error){
    if(!invalidSession(session.error))throw session.error;
    await SB().auth.signOut({scope:"local"});clearSessionMarker();startupAuth("guest");return false;
  }
  if(!session.data||!session.data.session){clearSessionMarker();startupAuth("guest");return false;}
  // getUser validates the identity with Supabase Auth; a cached session alone
  // must never restore permissions after administrative account deletion.
  var verified=await SB().auth.getUser();
  var us=verified.data&&verified.data.user;
  if(verified.error&&!invalidSession(verified.error))throw verified.error;
  if(verified.error||!us||!us.id||!us.email){
    await SB().auth.signOut({scope:"local"});clearSessionMarker();startupAuth("guest");return false;
  }
  var x=await finish(us);
  if(x.market&&x.market.access_mode==="onboarding_required"){
    var opened=await startupDom(function(){return AFRI.promptRoleChoice()});
    if(!opened)throw new Error("Impossible de vérifier votre profil. Réessayez.");
    return true;
  }
  if(await enterApp(x.email,x.role,x.name,x.grants,x.market,x.authUserId)===false)return false;
  startupAuth("authenticated");return true;
};
AFRI.signOut=function(){try{if(SB())SB().auth.signOut({scope:"local"})}catch(e){}};
AFRI.listUsers=async function(){return (await listRows("user:",500)).map(function(r){return r.value})};
AFRI.listMembers=async function(purpose){
  // The active directory excludes accounts no longer authorized in the internal workspace.
  // The mail directory uses the existing RLS and recipient set, without city,
  // biography, organization or other fields that it does not display.
  var fields=purpose==="mail-annuaire"?"email,first_name,last_name,display_name,avatar_kind,avatar_value,professional_email":"user_id,email,first_name,last_name,display_name,avatar_kind,avatar_value,job_title,department,organization,country,city,bio,updated_at,professional_email";
  var r=await SB().from("afriflow_active_member_directory")
    .select(fields)
    .order("display_name",{ascending:true}).limit(500);
  if(r.error&&r.error.code==="42703")r=await SB().from("afriflow_active_member_directory").select(fields.replace(",professional_email","")).order("display_name",{ascending:true}).limit(500);
  if(r.error)throw r.error;
  return (r.data||[]).map(function(u){
    // Institutional identity first: the verified @afriflow.cc.cd mailbox is
    // the member's AfriFlow identity everywhere; the personal address stays
    // only as the hidden login/routing key (login_email), never displayed.
    u.login_email=String(u.email||"").toLowerCase();
    u.identity_email=/^[a-z0-9]+([.-][a-z0-9]+)*@afriflow[.]cc[.]cd$/.test(String(u.professional_email||""))?String(u.professional_email).toLowerCase():u.login_email;
    u.name=u.display_name||[u.first_name,u.last_name].filter(Boolean).join(" ")||u.identity_email;return u;
  });
};
// Exact sender matches only; existing member-directory RLS remains authoritative.
AFRI.listMemberAvatars=async function(addresses){
  var requested=Array.from(new Set((Array.isArray(addresses)?addresses:[]).filter(function(a){return typeof a==="string"&&a.length<=254&&/^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(a);}).map(function(a){return a.toLowerCase();}))).slice(0,100);
  if(!requested.length)return [];
  var r=await SB().from("afriflow_member_directory").select("email,avatar_kind,avatar_value").in("email",requested).limit(100);
  if(r.error)throw r.error;
  return (r.data||[]).filter(function(m){return requested.includes(String(m.email||"").toLowerCase());});
};
// The server supplies only verified addresses of active members, matched by exact routing key.
AFRI.listProfessionalAddresses=async function(addresses){
  var requested=Array.from(new Set((Array.isArray(addresses)?addresses:[]).filter(function(a){return typeof a==="string"&&a.length<=254&&/^[A-Z0-9._%+-]+@[A-Z0-9.-]+[.][A-Z]{2,}$/i.test(a)}).map(function(a){return a.toLowerCase()}))).slice(0,100);
  if(!requested.length)return [];
  var r=await SB().from("afriflow_active_member_directory").select("email,professional_email").in("email",requested).limit(100);
  if(r.error){if(r.error.code==="42703")return [];throw r.error;}
  return (r.data||[]).filter(function(m){return requested.includes(String(m.email||"").toLowerCase())&&/^[a-z0-9]+([.-][a-z0-9]+)*@afriflow[.]cc[.]cd$/.test(String(m.professional_email||""))});
};
AFRI.listRequests=async function(){return (await listRows("req:",300)).map(function(r){return r.value})};
AFRI.setGrants=async function(email,g){var u=await getRow(ukey(email));if(!u)throw new Error("Compte introuvable");u.grants=g;await putRow(ukey(email),u)};
AFRI.deleteUser=async function(email){
  var e=String(email).toLowerCase(),r=await SB().functions.invoke("afriflow-admin-user",{body:{action:"delete_member",email:e}});
  if(r.error)throw r.error;
  if(r.data&&r.data.error)throw new Error(r.data.error);
  return r.data;
};
AFRI.sendRequest=async function(pages,msg){var e=loggedUserEmail.toLowerCase();await putRow("req:"+e,{email:e,name:USER_NAME,pages:pages,msg:msg,at:iso(),status:"pending"})};
AFRI.sendDocRequest=async function(path){var e=loggedUserEmail.toLowerCase();await putRow("req:"+e,{email:e,name:USER_NAME,pages:[],docPath:path,msg:"Demande de modification : "+String(path).split("/").pop(),at:iso(),status:"pending"})};
AFRI.myRequest=function(){return getRow("req:"+loggedUserEmail.toLowerCase())};
AFRI.resolve=async function(email,ok){
  email=String(email).toLowerCase(); var r=await getRow("req:"+email); if(!r)return;
  if(ok&&r.docPath){
    var per=await getRow("pub:dbxperm")||{},users=per.users||{},key=String(r.docPath).toLowerCase();
    var list=Array.isArray(users[key])?users[key]:[];
    if(list.indexOf(email)<0)list.push(email);
    users[key]=list;
    per.users=users;per.at=Date.now();per.by=loggedUserEmail;
    await putRow("pub:dbxperm",per);
  }else if(ok){var u=await getRow(ukey(email));if(u){var g=u.grants||[];(r.pages||[]).forEach(function(p){if(g.indexOf(p)<0)g.push(p)});if(g.indexOf("all")>-1)g=["all"];u.grants=g;await putRow(ukey(email),u)}}
  r.status=ok?"approved":"refused";r.done=iso();await putRow("req:"+email,r);
};
async function refreshMe(){
  // Client, pending partner and pending shareholder have no collaboration row.
  // Never treat that as deletion of their market account.
  var market=window.afriMarketSession;
  if(!loggedUserEmail||USER_ROLE==="admin"||!market||
     !["shareholder_approved","collaborator"].includes(market.access_mode))return;
  try{
    var u=await getRow(ukey(loggedUserEmail));
    if(!u){window.logout("Votre compte n'existe plus. Inscrivez-vous à nouveau.");return}
    var g=u.grants||[];if(JSON.stringify(g)===JSON.stringify(USER_GRANTS))return;
    USER_GRANTS=g;USER_ROLE=g.length?"editor":"reader";document.body.classList.toggle("ro",!canEdit());
    var ind=document.getElementById("editStatusIndicator");if(ind)ind.innerHTML=ic(canEdit()?"unlock":"lock")+" Connecté : "+esc(window.AfriProfessionalIdentity?.email()||loggedUserEmail)+(canEdit()?" — modification active":" — lecture seule");
    try{saveSession(true)}catch(e){}
    renderRoadmap();if(window.onRole)window.onRole();
    if(window.toast)toast(g.length?"Vos droits de modification ont été mis à jour.":"Vos droits de modification ont été retirés.");
  }catch(e){}
}
async function pollReq(){
  try{var n=(await AFRI.listRequests()).filter(function(r){return r.status==="pending"}).length;
    if(n>lastPend&&window.toast)toast(n+" demande(s) de modification en attente : ouvrez « Administration ».");
    lastPend=n;if(window.onPending)onPending(n)}catch(e){}
}
AFRI.pollReq=pollReq;

/* --- Présence en temps réel --- */
function track(){if(ch&&meta)ch.track(meta)}
AFRI.start=function(email,role,name){
  var s=SB();if(!s)return;
  meta={email:email,name:name||"",role:role,page:(meta&&meta.page)||"Accueil",since:(meta&&meta.since)||iso()};
  if(ch&&ch._af===email){track();return}
  AFRI.stop(true);
  ch=s.channel("afriflow-presence",{config:{presence:{key:email}}});ch._af=email;
  ch.on("presence",{event:"sync"},function(){online=ch.presenceState();if(AFRI.onPresence)AFRI.onPresence()});
  ch.subscribe(function(st){if(st==="SUBSCRIBED")track()});
  timers.push(setInterval(refreshMe,45000));setTimeout(refreshMe,1500);
  if(role==="admin"){timers.push(setInterval(pollReq,25000));setTimeout(pollReq,2000)}
};
AFRI.stop=function(keep){
  timers.forEach(clearInterval);timers=[];
  if(ch){try{ch.untrack();SB().removeChannel(ch)}catch(e){}ch=null}
  online={};if(!keep)meta=null;
};
AFRI.page=function(name){if(meta){meta.page=name;track()}};
AFRI.onlineList=function(){return Object.keys(online).map(function(k){var a=online[k];return a[a.length-1]})};

/* --- Journal des connexions partagé (avant : enregistré seulement sur l'appareil) --- */
AFRI.log=function(text){
  if(!SB()||!loggedUserEmail)return;var ts=Date.now();
  SB().from(TB()).insert({key:"log:"+ts+":"+Math.random().toString(36).slice(2,6),value:{email:loggedUserEmail,date:new Date().toLocaleString("fr-FR",{dateStyle:"short",timeStyle:"short"}),action:text,ts:ts},updated_at:iso()}).then(function(r){if(r.error)console.warn("Journal cloud :",r.error.message)});
};
AFRI.mergeLogs=async function(){
  try{
    var cl=(await listRows("log:",200)).map(function(r){return r.value}),k=function(l){return l.email+"|"+l.date+"|"+l.action},sk={};
    cl.forEach(function(l){sk[k(l)]=1});
    var merged=cl.concat((START_ARCHIVES.logs||[]).filter(function(l){return !sk[k(l)]})).slice(0,MAX_LOGS);
    var changed=JSON.stringify(merged)!==JSON.stringify(START_ARCHIVES.logs);START_ARCHIVES.logs=merged;return changed;
  }catch(e){return false}
};

/* --- Demande de droits de modification (côté utilisateur) --- */
function reqUI(){
  var lo=document.getElementById("logout-btn"),b=document.getElementById("reqBtn");if(!lo)return;
  if(!loggedUserEmail||USER_ROLE==="admin"||USER_GRANTS.indexOf("all")>-1){if(b)b.remove();return}
  if(!b){b=document.createElement("button");b.type="button";b.id="reqBtn";lo.parentNode.insertBefore(b,lo);b.onclick=openReq}
  b.textContent="Demander des droits de modification";b.disabled=false;
  AFRI.myRequest().then(function(r){if(r&&r.status==="pending"){b.textContent="Demande en attente d'approbation";b.disabled=true}}).catch(function(){});
}
function openReq(){
  var box=document.getElementById("xmBox"),L=[{id:"all",n:"Tout (toute la plateforme)"}].concat(window.getPages?getPages():[]);
  box.innerHTML='<h2 style="margin-top:0">Demande de droits de modification</h2><p style="font-size:.85rem;color:var(--muted);margin-top:0">Cochez ce que vous souhaitez pouvoir modifier. L\'administrateur doit approuver votre demande.</p>'
  +L.map(function(p){return '<label class="rq"><input type="checkbox" value="'+esc(p.id)+'"> '+esc(p.n)+'</label>'}).join("")
  +'<div class="fm"><label for="rqM">Message (facultatif)</label><input id="rqM" autocomplete="off"></div><div id="xerr" role="alert" style="color:#c0392b;min-height:1.2em;font-size:.85rem"></div><div class="dact"><button type="button" class="p" id="rqOk">Envoyer la demande</button><button type="button" id="rqNo">Annuler</button></div>';
  box.onkeydown=null;document.getElementById("xm").classList.add("on");
  document.getElementById("rqNo").onclick=function(){document.getElementById("xm").classList.remove("on")};
  document.getElementById("rqOk").onclick=function(){
    var v=[].slice.call(box.querySelectorAll("input[type=checkbox]:checked")).map(function(i){return i.value});
    if(!v.length){document.getElementById("xerr").textContent="Cochez au moins un élément.";return}
    if(v.indexOf("all")>-1)v=["all"];
    AFRI.sendRequest(v,document.getElementById("rqM").value.trim()).then(function(){document.getElementById("xm").classList.remove("on");if(window.toast)toast("Demande envoyée à l'administrateur.");reqUI()}).catch(function(e){document.getElementById("xerr").textContent="Envoi impossible : "+fail(e)});
  };
}
var prev=window.onRole;
window.onRole=function(){if(prev)prev();if(loggedUserEmail)AFRI.start(loggedUserEmail,USER_ROLE,USER_NAME);reqUI();if(window.cloudLoad)cloudLoad()};
  /* --- Connexion OAuth : erreurs affichées et reprise de session après redirection --- */
var oauthBusy = false;
var oauthReturning = /(?:^|[?#&])(?:code|access_token|error|error_description)=/.test(
  (window.__oauthQuery || '') + '&' + (window.__oauthReturn || '')
);
var passwordRecoveryReturning = /(?:^|[?#&])type=recovery(?:[&#]|$)/.test(
  (window.__oauthQuery || location.search) + '&' + (window.__oauthReturn || location.hash)
);
var oauthPending = false;
try { oauthPending = sessionStorage.getItem('afriflow_oauth_pending') === '1'; } catch (error) {}
function oauthError(message) {
  var el = document.getElementById('authError');
  if (el) el.textContent = message || 'Connexion externe impossible.';
}
function oauthFriendlyError(message) {
  var raw=String(message||"").toLowerCase();
  if(raw.indexOf("redirect_uri")>-1||raw.indexOf("redirect")>-1) return "Google refuse le retour de connexion : l’adresse de retour doit être autorisée dans Google et Supabase.";
  if(raw.indexOf("access_blocked")>-1||raw.indexOf("not configured")>-1||raw.indexOf("client")>-1) return "Connexion Google non finalisée côté administrateur. Vérifiez l’identifiant et le secret Google dans Supabase.";
  return "Connexion Google refusée. Réessayez, ou contactez AfriFlow si le problème persiste.";
}
function oauthRedirect() { return 'https://afriflow.pages.dev/'; }
async function loginOAuth(provider) {
  if (!SB()) { oauthError('Service de connexion indisponible. Rechargez la page.'); return; }
  if (oauthBusy) return;
  oauthBusy = true;
  oauthError('');
  try {
    try { sessionStorage.setItem('afriflow_market_intent', readMarketIntent()); } catch (error) {}
    var captchaError=captchaProblem(); if(captchaError){oauthError(captchaError);oauthBusy=false;return;}
    var options = { redirectTo: oauthRedirect(), captchaToken:turnstileToken };
    if (provider === 'google') options.queryParams = { prompt: 'select_account' };
    if (provider === 'azure') options.scopes = 'email';
    try { sessionStorage.setItem('afriflow_oauth_pending', '1'); } catch (error) {}
    var response = await SB().auth.signInWithOAuth({provider:provider, options:options});
    if (response.error) throw response.error;
    if (!response.data || !response.data.url) throw new Error('Aucune redirection OAuth reçue. Vérifiez la configuration du fournisseur dans Supabase.');
  } catch (error) {
    oauthBusy = false;
    try { sessionStorage.removeItem('afriflow_oauth_pending'); } catch (ignore) {}
    oauthError(provider === 'google' ? oauthFriendlyError(fail(error)) : 'Connexion ' + provider + ' : ' + fail(error));
  }
}
window.afriOAuthLogin = loginOAuth;
document.querySelectorAll('.oauth').forEach(function(button) {
  button.onclick = function() { loginOAuth(button.dataset.p); };
});
var oauthHandled = false, oauthFinishPromise = null, oauthFinishFailed = false, recoveryPromise = null;
function clearOAuthPending(){
  oauthPending=false;
  try{sessionStorage.removeItem('afriflow_oauth_pending')}catch(ignore){}
}
async function showStartupLoginError(message){
  oauthFinishFailed=true;clearOAuthPending();
  await startupDom(function(){
    // Both views are prepared while the startup screen still covers them.
    if(!window.AfriMarket)throw new Error("Le module de connexion n’est pas disponible.");
    window.AfriMarket.openPublic();window.AfriMarket.openAuth("login");
    oauthError(message);startupAuth("login");startupRoute();
  });
}
function finishPasswordRecovery(){
  if(!recoveryPromise)recoveryPromise=startupDom(function(){
    clearOAuthPending();showPasswordRecovery();startupAuth("recovery");startupRoute();
  });
  return recoveryPromise;
}
function finishOAuthUser(user) {
  if(oauthFinishPromise)return oauthFinishPromise;
  if(oauthHandled)return Promise.resolve(true);
  if(oauthFinishFailed||!user||!user.email)return Promise.resolve(false);
  // Auth callbacks and the initial URL recovery must share the completed work,
  // not a flag that becomes true before identity verification has finished.
  oauthFinishPromise=(async function(){
    try {
      var verified=await SB().auth.getUser();
      if(verified.error)throw verified.error;
      if(!verified.data?.user||verified.data.user.id!==user.id)
        throw new Error("Votre ancienne session a expiré. Reconnectez-vous.");
      var info = await finish(verified.data.user);
      if(info.market && info.market.access_mode==="onboarding_required"){
        var opened=await startupDom(function(){return AFRI.promptRoleChoice()});
        if(!opened)throw new Error("Impossible de vérifier votre profil. Réessayez.");
      } else {
        if(await enterApp(info.email, info.role, info.name, info.grants, info.market, info.authUserId)===false){clearOAuthPending();return false;}
        startupAuth("authenticated");
      }
      oauthHandled=true;clearOAuthPending();
      // A logging failure must not send an already-open session back to Login.
      try{recordUserAction('Connexion via '+((user.app_metadata&&user.app_metadata.provider)||'fournisseur externe'))}catch(ignore){}
      if(oauthReturning)history.replaceState(null,'',location.pathname);
      return true;
    } catch (error) {
      await showStartupLoginError('Compte connecté, mais ouverture AfriFlow impossible : '+fail(error));
      return false;
    } finally {oauthFinishPromise=null;}
  })();
  return oauthFinishPromise;
}
window.AFRI=AFRI;
(async function oauthResume() {
  if (!SB()) throw new Error('Service de connexion indisponible.');
  var params = new URLSearchParams((window.__oauthReturn || '').replace(/^#/, ''));
  var query = new URLSearchParams((window.__oauthQuery || '').replace(/^\?/, ''));
  var oauthFailure = params.get('error_description') || query.get('error_description') ||
                     params.get('error') || query.get('error');
  if (oauthFailure) {
    await showStartupLoginError(oauthFriendlyError(oauthFailure));
    return;
  }
  // OAuth session recovery may finish after the callback's URL has been cleaned.
  // onAuthStateChange catches it without treating regular email/password sign-ins as OAuth.
  SB().auth.onAuthStateChange(function (event, session) {
    if(event==='PASSWORD_RECOVERY'&&session){
      passwordRecoveryReturning=true;
      setTimeout(function(){finishPasswordRecovery().catch(startupFailure)},0);return;
    }
    if(event!=='SIGNED_IN'||passwordRecoveryReturning||oauthFinishFailed||!(oauthReturning||oauthPending)||!session||!session.user)return;
    setTimeout(function(){finishOAuthUser(session.user).catch(startupFailure)},0);
  });
  if (passwordRecoveryReturning) {
    for (var recoveryAttempt = 0; recoveryAttempt < 16; recoveryAttempt++) {
      if(recoveryPromise){await recoveryPromise;return;}
      var recoverySession = await SB().auth.getSession();
      if(recoverySession.error){
        if(invalidSession(recoverySession.error)){await showStartupLoginError('Le lien de réinitialisation est invalide ou a expiré. Demandez-en un nouveau.');return;}
        throw recoverySession.error;
      }
      if (recoverySession.data && recoverySession.data.session) { await finishPasswordRecovery(); return; }
      await new Promise(function(resolve) { setTimeout(resolve, 350); });
    }
    await showStartupLoginError('Le lien de réinitialisation est invalide ou a expiré. Demandez-en un nouveau.');
  } else if (oauthReturning || oauthPending) {
    // En retour PKCE, on échange explicitement le code si la récupération automatique
    // n'a pas encore écrit la session : cela évite le faux « session introuvable ».
    var oauthCode = query.get('code');
    var initialSession = await SB().auth.getSession();
    if(oauthFinishPromise){await oauthFinishPromise;return;}
    if(oauthHandled||oauthFinishFailed)return;
    if(initialSession.error&&!oauthCode){await showStartupLoginError('Session OAuth : '+fail(initialSession.error));return;}
    if (initialSession.data && initialSession.data.session && initialSession.data.session.user) {
      await finishOAuthUser(initialSession.data.session.user);return;
    } else if (oauthCode) {
      var exchanged = await SB().auth.exchangeCodeForSession(oauthCode);
      if(oauthFinishPromise){await oauthFinishPromise;return;}
      if(oauthHandled||oauthFinishFailed)return;
      if (exchanged.error) {
        await showStartupLoginError('La connexion Google a expiré ou a été interrompue. Recommencez depuis le bouton Google dans ce même navigateur.');return;
      } else if (exchanged.data && exchanged.data.session && exchanged.data.session.user) {
        await finishOAuthUser(exchanged.data.session.user);return;
      }
    }
    // Supabase peut aussi récupérer une session OAuth depuis le fragment ou un code PKCE.
    for (var attempt = 0; attempt < 16 && !oauthHandled && !oauthFinishFailed; attempt++) {
      if(oauthFinishPromise){await oauthFinishPromise;return;}
      var result = await SB().auth.getSession();
      if(oauthFinishPromise){await oauthFinishPromise;return;}
      if(oauthHandled||oauthFinishFailed)return;
      if (result.error) { await showStartupLoginError('Session OAuth : '+fail(result.error));return; }
      var user = result.data && result.data.session && result.data.session.user;
      if (user) { await finishOAuthUser(user);return; }
      await new Promise(function(resolve) { setTimeout(resolve, 350); });
    }
    if(oauthFinishPromise){await oauthFinishPromise;return;}
    if (!oauthHandled && !oauthFinishFailed) {
      await showStartupLoginError('Authentification Google terminée mais session introuvable sur ce navigateur. Vérifiez le retour OAuth et les URL de redirection.');
    }
  } else {
    await AFRI.resume();
  }
})().catch(startupFailure);
})();

// Mandatory reservation only; the verified auth account and all existing data remain unchanged.
(function(){
"use strict";
let generation=0,dialog=null,checkedOwner="",checkedSb=null,primaryOwner="",primaryAddress="",reservationOwner="",reservationInfo=null,pending=null,provisionAttempt=null;
function owner(){return String(window.loggedUserEmail||"").trim().toLowerCase();}
function eligible(){return !!owner()&&owner()!=="afriflow.info@gmail.com"&&!owner().endsWith("@afriflow.cc.cd")&&(window.USER_ROLE==="admin"||["shareholder_approved","collaborator"].includes(window.afriMarketSession?.access_mode));}
function remove(){if(dialog){const previous=dialog;dialog=null;previous.close();previous.remove();}}
function settle(run,allowed){
 if(!pending||pending.run!==run)return;
 const request=pending;pending=null;if(allowed){checkedOwner=request.account;checkedSb=request.sb;}remove();request.resolve(allowed);
}
function current(run,account,sb){return pending?.run===run&&run===generation&&account===owner()&&window.__sb===sb&&eligible();}
// The opening video must never be interrupted: verification runs silently
// behind it and any professional-address screen waits for its end.
function introPlaying(){const intro=document.getElementById("intro");return !!(intro&&!intro.classList.contains("out")&&!document.documentElement.classList.contains("no-intro")&&!document.documentElement.classList.contains("af-intro-finished")&&getComputedStyle(intro).display!=="none");}
function afterIntro(){return new Promise(resolve=>{let poll;const done=()=>{clearInterval(poll);window.removeEventListener("afriflow:intro-finish",done);resolve();};if(!introPlaying()){resolve();return;}poll=setInterval(()=>{if(!introPlaying())done();},250);window.addEventListener("afriflow:intro-finish",done);});}
function validPrefix(value){return /^[a-z0-9]+([.-][a-z0-9]+)*$/.test(value)&&value.length>=3&&value.length<=40;}
function institutional(value){return typeof value==="string"&&/^[a-z0-9]+([.-][a-z0-9]+)*@afriflow[.]cc[.]cd$/.test(value);}
function applyPrimary(account,address){
 if(account!==owner()||!institutional(address))return;
 primaryOwner=account;primaryAddress=address;
 const status=document.getElementById("editStatusIndicator");
 if(status&&status.textContent.includes(account)){
  for(const node of Array.from(status.childNodes)){if(node.nodeType===3)node.textContent=node.textContent.replace(account,address);}
 }
}
function rememberReservation(account,prefix,status){
 if(account!==owner()||!validPrefix(prefix))return;
 reservationOwner=account;
 reservationInfo=Object.freeze({address:prefix+"@afriflow.cc.cd",status:String(status||"pending")});
}
window.AfriProfessionalIdentity=Object.freeze({email(){return primaryOwner===owner()?primaryAddress:"";},reservation(){return reservationOwner===owner()?reservationInfo:null;},requireBeforeEntry:inspect});
// Only the confirmed, authenticated member can trigger provisioning. The server
// derives the mailbox from its own durable request and independently rechecks it.
function startProvision(account,sb,confirmed,onResult){
 if(confirmed!==true||account!==owner()||window.__sb!==sb||!eligible()||!sb?.functions?.invoke)return;
 if(provisionAttempt?.account===account&&provisionAttempt.sb===sb)return;
 const attempt={account,sb,generation};provisionAttempt=attempt;
 void Promise.resolve().then(()=>{
  if(provisionAttempt!==attempt||generation!==attempt.generation||account!==owner()||window.__sb!==sb||!eligible())return null;
  return sb.functions.invoke("afrimail-provision",{body:{}});
 }).then(result=>{
  if(provisionAttempt!==attempt||generation!==attempt.generation||account!==owner()||window.__sb!==sb||!eligible())return;
  if(result&&!result.error&&["needs_connection","mailbox_created"].includes(result.data?.status))onResult?.(result.data.status);
 }).catch(()=>{});
}
// Geographic calling codes and national prefixes from Google libphonenumber PhoneNumberMetadata.xml
// Apache-2.0; https://github.com/google/libphonenumber/blob/master/resources/PhoneNumberMetadata.xml
const dialHints={"AC":"247","AD":"376","AE":"971","AF":"93","AG":"1","AI":"1","AL":"355","AM":"374","AO":"244","AR":"54","AS":"1","AT":"43","AU":"61","AW":"297","AX":"358","AZ":"994","BA":"387","BB":"1","BD":"880","BE":"32","BF":"226","BG":"359","BH":"973","BI":"257","BJ":"229","BL":"590","BM":"1","BN":"673","BO":"591","BQ":"599","BR":"55","BS":"1","BT":"975","BW":"267","BY":"375","BZ":"501","CA":"1","CC":"61","CD":"243","CF":"236","CG":"242","CH":"41","CI":"225","CK":"682","CL":"56","CM":"237","CN":"86","CO":"57","CR":"506","CU":"53","CV":"238","CW":"599","CX":"61","CY":"357","CZ":"420","DE":"49","DJ":"253","DK":"45","DM":"1","DO":"1","DZ":"213","EC":"593","EE":"372","EG":"20","EH":"212","ER":"291","ES":"34","ET":"251","FI":"358","FJ":"679","FK":"500","FM":"691","FO":"298","FR":"33","GA":"241","GB":"44","GD":"1","GE":"995","GF":"594","GG":"44","GH":"233","GI":"350","GL":"299","GM":"220","GN":"224","GP":"590","GQ":"240","GR":"30","GT":"502","GU":"1","GW":"245","GY":"592","HK":"852","HN":"504","HR":"385","HT":"509","HU":"36","ID":"62","IE":"353","IL":"972","IM":"44","IN":"91","IO":"246","IQ":"964","IR":"98","IS":"354","IT":"39","JE":"44","JM":"1","JO":"962","JP":"81","KE":"254","KG":"996","KH":"855","KI":"686","KM":"269","KN":"1","KP":"850","KR":"82","KW":"965","KY":"1","KZ":"7","LA":"856","LB":"961","LC":"1","LI":"423","LK":"94","LR":"231","LS":"266","LT":"370","LU":"352","LV":"371","LY":"218","MA":"212","MC":"377","MD":"373","ME":"382","MF":"590","MG":"261","MH":"692","MK":"389","ML":"223","MM":"95","MN":"976","MO":"853","MP":"1","MQ":"596","MR":"222","MS":"1","MT":"356","MU":"230","MV":"960","MW":"265","MX":"52","MY":"60","MZ":"258","NA":"264","NC":"687","NE":"227","NF":"672","NG":"234","NI":"505","NL":"31","NO":"47","NP":"977","NR":"674","NU":"683","NZ":"64","OM":"968","PA":"507","PE":"51","PF":"689","PG":"675","PH":"63","PK":"92","PL":"48","PM":"508","PR":"1","PS":"970","PT":"351","PW":"680","PY":"595","QA":"974","RE":"262","RO":"40","RS":"381","RU":"7","RW":"250","SA":"966","SB":"677","SC":"248","SD":"249","SE":"46","SG":"65","SH":"290","SI":"386","SJ":"47","SK":"421","SL":"232","SM":"378","SN":"221","SO":"252","SR":"597","SS":"211","ST":"239","SV":"503","SX":"1","SY":"963","SZ":"268","TA":"290","TC":"1","TD":"235","TG":"228","TH":"66","TJ":"992","TK":"690","TL":"670","TM":"993","TN":"216","TO":"676","TR":"90","TT":"1","TV":"688","TW":"886","TZ":"255","UA":"380","UG":"256","US":"1","UY":"598","UZ":"998","VA":"39","VC":"1","VE":"58","VG":"1","VI":"1","VN":"84","VU":"678","WF":"681","WS":"685","XK":"383","YE":"967","YT":"262","ZA":"27","ZM":"260","ZW":"263"};
const trunkPrefixes={"AE":"0","AF":"0","AG":"1","AI":"1","AL":"0","AM":"0","AR":"0","AS":"1","AT":"0","AU":"0","AX":"0","AZ":"0","BA":"0","BB":"1","BD":"0","BE":"0","BG":"0","BL":"0","BM":"1","BO":"0","BR":"0","BS":"1","BY":"8","CA":"1","CC":"0","CD":"0","CH":"0","CN":"0","CO":"0","CU":"0","CX":"0","DE":"0","DM":"1","DO":"1","DZ":"0","EC":"0","EG":"0","EH":"0","ER":"0","ET":"0","FI":"0","FR":"0","GB":"0","GD":"1","GE":"0","GF":"0","GG":"0","GH":"0","GP":"0","GU":"1","HR":"0","HU":"06","ID":"0","IE":"0","IL":"0","IM":"0","IN":"0","IQ":"0","IR":"0","JE":"0","JM":"1","JO":"0","JP":"0","KE":"0","KG":"0","KH":"0","KI":"0","KN":"1","KP":"0","KR":"0","KY":"1","KZ":"8","LA":"0","LB":"0","LC":"1","LI":"0","LK":"0","LR":"0","LT":"0","LY":"0","MA":"0","MC":"0","MD":"0","ME":"0","MF":"0","MG":"0","MH":"1","MK":"0","MM":"0","MN":"0","MP":"1","MQ":"0","MS":"1","MW":"0","MY":"0","NA":"0","NG":"0","NL":"0","NP":"0","NZ":"0","PE":"0","PH":"0","PK":"0","PM":"0","PR":"1","PS":"0","PY":"0","RE":"0","RO":"0","RS":"0","RU":"8","RW":"0","SA":"0","SD":"0","SE":"0","SI":"0","SK":"0","SL":"0","SO":"0","SS":"0","SX":"1","SY":"0","TC":"1","TH":"0","TM":"8","TR":"0","TT":"1","TW":"0","TZ":"0","UA":"0","UG":"0","US":"1","UY":"0","VC":"1","VE":"0","VG":"1","VI":"1","VN":"0","XK":"0","YE":"0","YT":"0","ZA":"0","ZM":"0","ZW":"0"};
const phoneCountries=Object.keys(dialHints);
function countryEntries(){let names;try{names=new Intl.DisplayNames(["fr"],{type:"region"});}catch{}
 return phoneCountries.map(code=>({code,name:names?names.of(code):code})).sort((a,b)=>a.name.localeCompare(b.name,"fr"));}
function fillPhoneCountries(select,search=""){if(!select)return;const chosen=select.value||"",q=String(search).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
 // Reset only options, never the existing selected country during an in-progress search.
 if(typeof select.replaceChildren==="function"){select.replaceChildren();const blank=document.createElement("option");blank.value="";blank.textContent="Choisir un pays ou territoire";select.append(blank);}
 for(const entry of countryEntries()){const label=String.fromCodePoint(...Array.from(entry.code,c=>127397+c.charCodeAt(0)))+" "+entry.name+" (+"+dialHints[entry.code]+") · "+entry.code,needle=label.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();if(q&&!needle.includes(q)&&entry.code!==chosen)continue;const option=document.createElement("option");option.value=entry.code;option.textContent=label;select.append(option);}
 if(chosen)select.value=chosen;
}
function internationalPhone(value,country){
 const raw=String(value||"").replace(/[\s().-]/g,""),dial=dialHints[country];
 if(!raw)return "";
 if(!dial)return null;
 let number=raw.startsWith("00")?"+"+raw.slice(2):raw;
 if(!number.startsWith("+")){
  if(!/^[0-9]+$/.test(number))return null;
  const trunk=trunkPrefixes[country];
  if(trunk==="0"&&number.startsWith("0"))number=number.slice(1);
  else if(trunk==="06"&&number.startsWith("06"))number=number.slice(2);
  else if((trunk==="1"||trunk==="8")&&number.length===11&&number.startsWith(trunk))number=number.slice(1);
  number="+"+dial+number;
 }
 return /^\+[1-9][0-9]{7,14}$/.test(number)&&number.startsWith("+"+dial)&&number.length>dial.length+5?number:null;
}
function render(info,account,run,sb){
 remove();
 const d=dialog=document.createElement("dialog");d.id="afProfessionalSetup";d.className="af-professional-setup";d.setAttribute("aria-labelledby","afProfessionalTitle");
 d.innerHTML='<header class="af-pro-head"><div class="af-pro-brand"><img src="/assets/afrimail/ribbon-symbol-d302ad86ed2e9b07.png" alt="" width="42" height="42" class="af-pro-brand-logo"><span>AfriMail</span></div><h2 id="afProfessionalTitle">Votre adresse professionnelle</h2><p>Sans adresse professionnelle AfriFlow, l’accès à l’espace membre reste fermé. Créez-la ici : la liaison Lark pourra se faire ensuite, elle n’est pas exigée pour entrer.</p></header><form><div class="af-pro-body"><label class="af-pro-field"><span>Choisissez votre identifiant</span><span class="af-pro-address"><input name="prefix" required maxlength="40" minlength="3" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="prenom.nom"><span class="af-pro-domain">@afriflow.cc.cd</span></span></label><div class="af-pro-preview" aria-live="polite"><span>VOTRE NOUVELLE ADRESSE</span><strong data-preview></strong></div><label class="af-pro-field"><span>Votre fonction principale</span><input name="job" required maxlength="120" minlength="2" autocomplete="organization-title" placeholder="Votre fonction principale"></label><div class="af-pro-contact"><span class="af-pro-section-title">COORDONNÉES PERSONNELLES</span><label class="af-pro-field"><span>Mail personnel vérifié</span><input name="personal" type="email" readonly autocomplete="email"></label><label class="af-pro-field"><span>Pays du numéro</span><input name="phoneSearch" type="search" autocomplete="off" placeholder="Rechercher un pays, un code ou un indicatif" aria-label="Rechercher un pays ou un indicatif"><select name="phoneCountry" autocomplete="tel-country-code"><option value="">Choisir un pays ou territoire</option></select></label><label class="af-pro-field"><span>Numéro de contact <small>(facultatif)</small></span><span class="af-pro-phone"><span data-phone-dial aria-label="Indicatif">+</span><input name="phone" type="tel" inputmode="tel" autocomplete="tel-national" maxlength="24" placeholder="Numéro national"></span></label><p class="af-pro-private-note">Ces informations restent privées. Les notifications SMS et WhatsApp nécessiteront votre accord.</p></div><label class="af-pro-consent"><input name="consent" type="checkbox" required><span>Je confirme cette demande et conserve mon adresse actuelle comme moyen de connexion et de récupération.</span></label><div class="af-pro-info"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg><p><strong>Activation requise.</strong> Dès que votre adresse @afriflow.cc.cd existe, vous pouvez entrer, même si elle n’est pas encore reliée à Lark. Votre adresse personnelle reste seulement pour la connexion et la récupération.</p></div><p data-status role="status" aria-live="polite"></p></div><div class="af-mail-compose-actions af-pro-actions"><button type="submit" class="p">Confirmer mon adresse <span aria-hidden="true">→</span></button><button type="button" data-signout>Se déconnecter</button></div></form>';
 document.body.append(d);
 const form=d.querySelector("form"),prefix=form.elements.prefix,job=form.elements.job,consent=form.elements.consent,status=d.querySelector("[data-status]"),submit=form.querySelector("[type=submit]"),personal=form.elements.personal,phone=form.elements.phone,phoneCountry=form.elements.phoneCountry,phoneSearch=form.elements.phoneSearch;
 if(personal)personal.value=account;fillPhoneCountries(phoneCountry);
 if(phoneSearch&&phoneCountry)phoneSearch.addEventListener("input",()=>fillPhoneCountries(phoneCountry,phoneSearch.value));
 if(phone&&phoneCountry)phoneCountry.addEventListener("change",()=>{const hint=dialHints[phoneCountry.value];const dial=d.querySelector("[data-phone-dial]");if(dial)dial.textContent=hint?"+"+hint:"+";phone.placeholder="Votre numéro national";});
 prefix.value="";prefix.placeholder="prenom.nom";job.value=String(info.declaredFunction||"").slice(0,120);
 function refresh(){d.querySelector("[data-preview]").textContent=validPrefix(prefix.value.trim().toLowerCase())?prefix.value.trim().toLowerCase()+"@afriflow.cc.cd":"";}
 prefix.addEventListener("input",refresh);refresh();
 const live=()=>dialog===d&&run===generation&&account===owner()&&window.__sb===sb&&eligible();
 d.addEventListener("cancel",e=>e.preventDefault());
 d.querySelector("[data-signout]").onclick=()=>{if(live())window.logout?.();};
 if(window.USER_ROLE==="admin"){
   const emergency=document.createElement("button");emergency.type="button";emergency.textContent="Continuer sans configurer (administrateur)";
   emergency.onclick=()=>{if(live())settle(run,true);};form.querySelector(".af-mail-compose-actions").append(emergency);
 }
 form.addEventListener("submit",async e=>{
   e.preventDefault();if(!live()||submit.disabled)return;
   const p=prefix.value.trim().toLowerCase(),f=job.value.trim();
   if(!validPrefix(p)||f.length<2||f.length>120||!consent.checked){status.textContent="Vérifiez votre préfixe, votre fonction et la confirmation.";return;}
   const country=String(phoneCountry?.value||""),number=internationalPhone(phone?.value,country);
   if(number===null){status.textContent="Sélectionnez le pays correspondant et vérifiez le numéro.";return;}
   let saved=false;submit.disabled=true;status.textContent="Enregistrement de votre demande…";
   try{
     const r=await sb.rpc("af_professional_onboarding_reserve_contact",{p_prefix:p,p_function:f,p_consent:true,p_phone:number||null,p_country:number?country:null});
     if(!live())return;
     if(r.error||!r.data||r.data.prefix!==p||r.data.memberConfirmed!==true){status.textContent="Adresse non disponible ou demande invalide. Choisissez un autre préfixe.";return;}
     if(r.data.existingPrefix===p)applyPrimary(account,p+"@afriflow.cc.cd");
     else rememberReservation(account,p,r.data.status);
     saved=true;status.textContent="Adresse choisie et confirmée. Votre boîte reste en attente de création et validation.";form.querySelectorAll("input,button").forEach(el=>el.disabled=true);submit.hidden=true;
     const next=document.createElement("button");next.type="button";next.textContent="Accéder à AfriFlow";next.className="p";next.onclick=()=>{if(live())settle(run,true);};form.querySelector(".af-mail-compose-actions").append(next);
     if(r.data.existingPrefix!==p&&r.data.status==="pending")startProvision(account,sb,r.data.memberConfirmed,state=>{if(live())status.textContent=state==="needs_connection"?"Adresse confirmée. Ouvrez AfriMail pour vérifier et relier votre propre boîte.":"Adresse confirmée. Ouvrez AfriMail pour vérifier son état.";});
   }catch{if(live())status.textContent="Service temporairement indisponible. Réessayez.";}
   finally{if(live()&&!saved)submit.disabled=false;}
 });
 d.showModal();prefix.focus();
}
// A failed status check must never silently let a member into the workspace.
function renderCheck(request,failed){
 remove();const d=dialog=document.createElement("dialog");d.id="afProfessionalSetup";d.className="af-professional-setup";d.setAttribute("aria-labelledby","afProfessionalTitle");
 d.innerHTML='<header class="af-pro-head"><div class="af-pro-brand"><img src="/assets/afrimail/ribbon-symbol-d302ad86ed2e9b07.png" alt="" width="42" height="42" class="af-pro-brand-logo"><span>AfriMail</span></div><h2 id="afProfessionalTitle">Vérification de votre adresse professionnelle</h2></header><div class="af-pro-body"><p role="status">'+(failed?'La vérification a échoué. Vérifiez votre connexion, puis réessayez.':'Nous vérifions votre identité professionnelle avant d’ouvrir votre espace.')+'</p></div><div class="af-pro-actions"><button type="button" class="p" data-retry '+(failed?'':'hidden')+'>Réessayer</button><button type="button" data-signout>Se déconnecter</button></div>';
 d.addEventListener("cancel",e=>e.preventDefault());
 const live=()=>dialog===d&&current(request.run,request.account,request.sb);
 d.querySelector("[data-signout]").onclick=()=>{if(live())window.logout?.();};
 d.querySelector("[data-retry]").onclick=()=>{if(live())void check(request);};
 // A native dialog must be connected to the document before showModal().
 document.body.append(d);
 d.showModal();
}
async function check(request){
 const {account,run,sb}=request;if(request.checking||!current(run,account,sb))return;
 request.checking=true;request.decided=false;let timer;
 const introGate=afterIntro();
 introGate.then(()=>{if(request.checking&&!request.decided&&current(run,account,sb)&&!dialog)renderCheck(request,false);});
 try{
  if(!sb?.rpc)throw new Error("Unavailable");
  const operation=sb.rpc("af_professional_onboarding_status");
  const r=window.setTimeout?await Promise.race([operation,new Promise((_,reject)=>{timer=window.setTimeout(()=>reject(new Error("Timeout")),15000);})]):await operation;
  if(!current(run,account,sb))return;
  if(r.error||!r.data||r.data.eligible!==true||typeof r.data.required!=="boolean")throw new Error("Status unavailable");
  // Rule (Ayikoe): an existing professional address opens the member space,
  // even before it is linked to Lark. Only having no address blocks entry.
  if(r.data.existingPrefix&&validPrefix(r.data.existingPrefix)){applyPrimary(account,r.data.existingPrefix+"@afriflow.cc.cd");settle(run,true);return;}
  if(r.data.required&&r.data.memberConfirmationRequired===true){request.decided=true;await introGate;if(current(run,account,sb))render(r.data,account,run,sb);return;}
  if(r.data.prefix&&validPrefix(r.data.prefix)){
   rememberReservation(account,r.data.prefix,r.data.status);
   if(r.data.status==="pending")startProvision(account,sb,r.data.memberConfirmed);
   if(["destination_changed","mailbox_unverified"].includes(r.data.status)&&window.toast)introGate.then(()=>window.toast(r.data.status==="destination_changed"?"Adresse de connexion modifiée : faites vérifier votre demande professionnelle par l’administrateur.":"Boîte professionnelle à vérifier par l’administrateur."));
   settle(run,true);return;
  }
  if(!r.data.required&&window.USER_ROLE==="admin"){settle(run,true);return;}
  // No professional address yet: activation screen, no entry (after intro).
  request.decided=true;await introGate;if(current(run,account,sb))render(r.data,account,run,sb);
 }catch{if(current(run,account,sb)){if(window.USER_ROLE==="admin")settle(run,true);else{request.decided=true;await introGate;if(current(run,account,sb))renderCheck(request,true);}}}
 finally{if(timer)window.clearTimeout(timer);request.checking=false;}
}
function inspect(){
 const account=owner(),sb=window.__sb;
 if(!eligible()){
  if(pending)settle(pending.run,false);
  ++generation;checkedOwner=primaryOwner=primaryAddress=reservationOwner="";reservationInfo=null;provisionAttempt=null;checkedSb=null;remove();return Promise.resolve(true);
 }
 if(account===checkedOwner&&sb===checkedSb)return Promise.resolve(true);
 if(pending?.account===account&&pending.sb===sb)return pending.promise;
 if(pending)settle(pending.run,false);
 checkedOwner=primaryOwner=primaryAddress=reservationOwner="";reservationInfo=null;provisionAttempt=null;checkedSb=null;
 const request={account,sb,run:++generation,checking:false};
 request.promise=new Promise(resolve=>{request.resolve=resolve;});pending=request;
 void check(request);return request.promise;
}
window.addEventListener("afriflow:verified-role",inspect);
window.addEventListener("online",()=>{if(pending&&!pending.checking&&dialog?.querySelector("[data-retry]"))void check(pending);else void inspect();});
window.addEventListener("afriflow:startup-ready",inspect);
window.addEventListener("pageshow",inspect);
if(window.loggedUserEmail)void inspect();
})();
