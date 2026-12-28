(function(){
  "use strict";
  window.AfriMemberCardSharing=function mount(section,card,call){
    const find=key=>section.querySelector("[data-qr-"+key+"]");
    const qr=card.querySelector("[data-af-card-qr]");
    if(!qr || !find("issue"))return;
    const label=card.querySelector("[data-af-card-qr-label]");
    const issue=find("issue"), revoke=find("revoke"), consent=find("consent"), status=find("status"), link=find("link");
    let working=false, active=false, expiryTimer;
    // No scannable placeholder: only the existing server-issued, consented QR.
    const prompt=document.createElement("button");
    prompt.type="button";
    prompt.setAttribute("data-qr-open", "");
    prompt.textContent="Activer mon QR code";
    prompt.addEventListener("click",()=>{
      const details=section.querySelector("details");
      if(details)details.open=true;
      consent.focus();
      consent.scrollIntoView({block:"center",behavior:"instant"});
    });
    const clear=(reason="inactive")=>{
      window.clearTimeout(expiryTimer);
      qr.replaceChildren();
      if(reason!=="active"){
        prompt.textContent=reason==="expired"?"Renouveler mon QR code":"Activer mon QR code";
        qr.append(prompt);
      }
      label.textContent=reason==="expired"?"Lien expiré":"QR de vérification inactif";
      link.removeAttribute("href");
      link.hidden=true;
    };
    const sync=()=>{
      issue.textContent=active?"Générer un nouveau QR":"Générer le QR";
      issue.disabled=working||!consent.checked;
      revoke.disabled=working||!active;
      prompt.disabled=working;
    };
    const consoleStatus=(text)=>{status.textContent=text;};
    consent.addEventListener("change",sync);
    async function run(action){
      if(working)return;
      working=true;sync();
      try{
        const data=await call({action,...(action==="issue"?{consent:consent.checked}:{})});
        if(action==="status"&&data.active!==true){
          active=false;clear();
          consoleStatus("Aucun lien de vérification partagé.");
        }else if(action==="revoke"){
          active=false;clear();consent.checked=false;
          consoleStatus("Le lien a été désactivé.");
        }else if(action==="issue"||action==="status"){
          const url=new URL(data.url);
          const until=Date.parse(data.expiresAt);
          if(url.origin!==location.origin||url.pathname!=="/verifier-carte-membre"||url.search||
             !/^#[0-9a-f]{48}$/.test(url.hash)||typeof data.qrSvg!=="string"||!data.qrSvg.startsWith("<svg")||
             !Number.isFinite(until)||until<=Date.now())throw Error("QR indisponible.");
          active=true;clear("active");
          const img=new Image();
          img.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(data.qrSvg);
          img.alt="QR de vérification du statut AfriFlow";
          qr.append(img);
          label.textContent="Vérifier le statut dans AfriFlow";
          link.href=url.href;
          link.hidden=false;
          consoleStatus("Seuls les actionnaires approuvés et connectés peuvent vérifier la carte jusqu’à la désactivation ou l’expiration du lien.");
          const expire=()=>{
            const remaining=until-Date.now();
            if(remaining>0){expiryTimer=window.setTimeout(expire,Math.min(2147483647,remaining));return;}
            clear("expired");active=false;consent.checked=false;sync();consoleStatus("Le lien a expiré.");
          };
          expire();
          if(action==="issue" && card.classList.contains("flipped"))card.focus();
        }
      }catch(e){
        if(!active)clear();
        consoleStatus(e?.message||"Le service de vérification est indisponible.");
      }
      finally{working=false;sync();}
    }
    issue.addEventListener("click",()=>run("issue"));
    revoke.addEventListener("click",()=>run("revoke"));
    clear();sync();run("status");
  };
})();
