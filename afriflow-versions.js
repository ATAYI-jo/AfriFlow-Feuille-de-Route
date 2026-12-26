/* AfriFlow — a successful start is a receipt, not a read receipt for individual features. */
(function(){
  "use strict";
  const label=document.getElementById("afBuildLabel");
  const seed=label?.textContent.match(/\b[a-f0-9]{8}\b/)?.[0];
  if(!seed)return;
  // Include shared, versioned bundles even if the page label was not bumped.
  // Exclude optional role-specific assets inserted dynamically.
  let code=0;
  const assets=["afriflow-core.js","afriflow-workspace.js","afriflow-profile.js","market.js","updates.js","afriflow-versions.js","afriflow-holder-card.js","afriflow-member-card.js","afriflow-snow.js","modules/collaboration/meetings.js","modules/auth/account-management.js","afriflow-holder-card.css","afriflow-member-card.css"];
  const signature=seed+assets.map(path=>{
    const key=path.endsWith(".js")?"src":"href";
    return document.querySelector('['+key+'^="./'+path+'?v="]')?.getAttribute(key)||"";
  }).join("|");
  for(const c of signature)code=(Math.imul(code,31)+c.charCodeAt(0))>>>0;
  const release=code.toString(16).padStart(8,"0");
  label.textContent="AfriFlow · "+release;
  label.title="Version transmise à l’administration pour les actionnaires avec le type d’appareil et la date du signal.";
  let last="",at=0,busy=false;
  const admin=()=>window.USER_ROLE==="admin"&&!!window.loggedUserEmail;
  const member=()=>window.afriMarketSession?.access_mode==="shareholder_approved"&&!!window.loggedUserEmail;
  function installation(owner){
    const key="af_build_install_v1:"+owner;
    try{
      let token=localStorage.getItem(key);
      if(!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(token)){
        token=crypto.randomUUID();
        localStorage.setItem(key,token);
      }
      return token;
    }catch(_){return null;}
  }
  async function report(){
    const sb=window.__sb,owner=window.afriMarketSession?.user_id;
    if(!member()||!owner||!sb||busy||document.hidden||!navigator.onLine||
       (last===owner&&Date.now()-at<300000))return;
    if(!window.AfriProfileOpen||!window.AfriMarket||!window.AfriHolderCard||!window.AfriMemberCardSharing)return;
    const token=installation(owner);
    if(!token)return;
    busy=true;
    try{
      const session=(await sb.auth.getSession()).data?.session;
      if(session?.user?.id!==owner||sb!==window.__sb||window.afriMarketSession?.user_id!==owner||!member())return;
      const mobile=/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
      const result=await sb.rpc("af_report_build",{p_installation:token,p_build:release,p_device:mobile?"mobile":"desktop"});
      if(result.data===true&&!result.error){last=owner;at=Date.now();}
    }catch(_){}finally{busy=false;}
  }
  for(const ev of ["pageshow","online","afriflow:startup-ready","afriflow:verified-role"])window.addEventListener(ev,report);
  document.addEventListener("visibilitychange",report);
  setInterval(report,60000);
  report();

  const date=value=>new Date(value).toLocaleString("fr-FR",{dateStyle:"short",timeStyle:"short"});
  function node(tag,text,parent){
    const el=document.createElement(tag);el.textContent=text;parent.append(el);return el;
  }
  function mount(host,users){
    if(!admin()||!host.isConnected)return;
    const owner=window.loggedUserEmail;
    const members=users.filter(u=>u.access_mode==="shareholder_approved");
    const box=document.createElement("section");box.className="af-versions";
    host.prepend(box);
    node("h3","Mises à jour des actionnaires",box);
    const status=node("p","Vérification en cours…",box);status.setAttribute("role","status");
    const bar=node("div","",box);bar.className="av-tools";
    const search=node("input","",bar);search.type="search";search.placeholder="Nom ou e-mail";search.setAttribute("aria-label","Rechercher un actionnaire");
    const filter=node("select","",bar);filter.setAttribute("aria-label","Filtrer les confirmations");
    const states=["Tous","À jour","Mise à jour partielle","Autre version","Sans confirmation"];
    states.forEach((s,i)=>filter.add(new Option(s,i)));
    const reload=node("button","Actualiser le suivi",bar);reload.type="button";
    const list=node("div","",box);list.className="av-list";
    node("small","Dernier signal par installation sur 90 jours, dans ton fuseau horaire. Une absence de signal ne prouve pas un échec. La confirmation concerne le chargement de la version, pas l’ouverture de la carte.",box);
    let records=[],ready=false,loading=false;
    const valid=()=>box.isConnected&&admin()&&window.loggedUserEmail===owner;
    function draw(){
      if(!valid()||!ready)return;
      const q=search.value.toLowerCase().trim();
      list.replaceChildren();
      for(const {u,rows,state} of records){
        if(+filter.value&&state!==+filter.value)continue;
        if(![u.name,u.email].join(" ").toLowerCase().includes(q))continue;
        const item=node("article","",list);
        const line=node("div","",item);line.className="av-line";
        const id=node("div","",line);
        node("strong",u.name||u.email||"Actionnaire",id);
        if(u.name&&u.email)node("small",u.email,id);
        const badge=node("b",states[state],line);badge.dataset.state=state;
        for(const row of rows){
          const d=node("div","",item);d.className="av-device";
          node("strong",(row.device==="mobile"?"Mobile":"Ordinateur")+" · "+row.build,d);
          node("span","Reçue le "+date(row.first_seen)+" · Dernier signal le "+date(row.last_seen),d);
        }
        if(u.email&&u.email.toLowerCase()!==owner.toLowerCase()){
          const invite=node("button","Préparer un partage d’écran",item);invite.type="button";
          invite.onclick=()=>{
            if(!valid())return;
            if(!window.AfriOpenCensor?.({supportEmail:u.email}))
              status.textContent="Planification AfriMeet indisponible pour ce compte.";
          };
        }
      }
      if(!list.children.length)node("p","Aucun actionnaire pour cette sélection.",list);
    }
    search.oninput=filter.onchange=draw;
    async function refresh(){
      if(loading||!valid())return;
      loading=true;reload.disabled=true;
      try{
        const result=await window.__sb.rpc("af_admin_builds");
        if(!valid())return;
        if(result.error||!Array.isArray(result.data))throw Error();
        const byUser=new Map();
        for(const r of result.data){
          if(!byUser.has(r.user_id))byUser.set(r.user_id,[]);
          byUser.get(r.user_id).push(r);
        }
        records=members.map(u=>{
          const rows=byUser.get(u.user_id)||[];
          const current=rows.filter(r=>r.build===release).length;
          return {u,rows,state:!rows.length?4:current===rows.length?1:current?2:3};
        });
        const n=i=>records.filter(r=>r.state===i).length;
        status.textContent="Version de cet espace · "+release+" — "+n(1)+"/"+members.length+" à jour · "+n(2)+" partielle(s) · "+n(3)+" autre version · "+n(4)+" sans confirmation";
        ready=true;draw();
      }catch(_){
        ready=false;records=[];list.replaceChildren();status.textContent="Suivi indisponible. Réessaie dans un instant.";
      }finally{loading=false;reload.disabled=false;}
    }
    reload.onclick=refresh;
    refresh();
    window.addEventListener("afriflow-update-ready",warn);
    function warn(){
      if(valid()&&!box.querySelector(".av-warning"))node("p","Mise à jour disponible. Les statuts sont comparés à la version actuellement ouverte.",box).className="av-warning";
    }
    function dispose(){
      clearInterval(timer);box.remove();
      window.removeEventListener("afriflow:verified-role",reset);
      window.removeEventListener("afriflow-update-ready",warn);
    }
    const timer=setInterval(()=>{
      if(!valid()){dispose();return;}
      if(!document.hidden&&box.getClientRects().length&&!box.contains(document.activeElement))refresh();
    },60000);
    function reset(){if(!valid())dispose();}
    window.addEventListener("afriflow:verified-role",reset);
  }
  window.AfriVersions={mount};
})();
