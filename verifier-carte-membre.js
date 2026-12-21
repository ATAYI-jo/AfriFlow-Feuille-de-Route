(function(){
  "use strict";
  const q=id=>document.getElementById(id);
  const status=q("afScanStatus"), result=q("afScanResult"), notice=q("afScanNotice"), auth=q("afScanAuth");
  let attempt=0, token="";
  function readFragment(){
    token=location.hash.slice(1);
    if(location.hash)history.replaceState(null,"",location.pathname);
  }
  function signIn(){
    status.textContent="Connecte-toi avec un compte actionnaire approuvé, puis reviens ici.";
    auth.hidden=false;
  }
  async function verify(){
    const current=++attempt;
    result.hidden=true;
    notice.hidden=true;
    auth.hidden=true;
    for(const id of ["afScanName","afScanMemberStatus"])q(id).textContent="";
    status.textContent="Vérification en cours…";
    if(!/^[a-f0-9]{48}$/.test(token)){
      status.textContent="Lien invalide. Scanne à nouveau le QR code.";
      return;
    }
    try{
      if(typeof window.afCardReadSession!=="function")throw Error();
      const bearer=await window.afCardReadSession();
      if(current!==attempt)return;
      if(!bearer){signIn();return;}
      const response=await fetch("./api/member-card-verify",{method:"POST",credentials:"omit",cache:"no-store",referrerPolicy:"no-referrer",
        headers:{"Content-Type":"application/json","Authorization":"Bearer "+bearer},body:JSON.stringify({action:"verify",token})});
      if(current!==attempt)return;
      if(response.status===401){signIn();return;}
      if(response.status===403){status.textContent="Vérification réservée aux actionnaires approuvés.";auth.hidden=false;return;}
      if(response.status===404){status.textContent="Ce lien est invalide, expiré ou a été désactivé.";return;}
      if(response.status===429){status.textContent="Trop de tentatives. Réessaie dans une minute.";return;}
      if(!response.ok)throw Error();
      const data=await response.json();
      if(current!==attempt)return;
      if(typeof data.name!=="string"||!data.name.trim()||data.name.length>400||
         data.status!=="shareholder_approved")throw Error();
      q("afScanName").textContent=data.name;
      q("afScanMemberStatus").textContent="Actionnaire approuvé";
      notice.hidden=false;
      result.hidden=false;
      status.textContent="Carte vérifiée";
    }catch{if(current===attempt)status.textContent="La vérification est momentanément indisponible. Réessaie plus tard.";}
  }
  q("afScanRetry").addEventListener("click",verify);
  window.addEventListener("hashchange",()=>{readFragment();verify();});
  window.addEventListener("pageshow",event=>{if(event.persisted)verify();});
  window.afCardOnSessionChange?.(verify);
  readFragment();
  verify();
})();
