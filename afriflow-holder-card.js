(function(){
  "use strict";
  window.AfriHolderCard=function(host,info){
    if(!host||!info||!window.AfriMemberCardSharing)return;
    const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
    const displayName=()=>info.name||"Membre AfriFlow";
    const identityOnly=info.capsule===true&&["Administrateur","Collaborateur"].includes(info.identityRole);
    const memberPoste=()=>({poste:info.job||(identityOnly?info.identityRole:"Actionnaire")});
    const icon=()=>"";
    const backFieldsHTML=()=>{
      const since=info.since?new Date(info.since):null;
      return (since&&!isNaN(since)?'<div class="afv2-mc-row"><span class="afv2-mc-label">Membre depuis</span><div class="afv2-mc-value">'+esc(since.toLocaleDateString("fr-FR"))+'</div></div>':"")+
        '<p class="afv2-mc-backnote">'+(identityOnly?'Carte interne. Elle confirme uniquement votre identité dans votre espace AfriFlow.':'Vérification réservée aux actionnaires approuvés et connectés. Active ton QR pour partager ta carte.')+'</p>';
    };
    const memberPhotoHTML=()=>{
      const image=(window.AfriAvatar?.isTrustedSource(info.photo)||/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/i.test(info.photo||""))
        ? '<img class="afv2-mc-img" alt="" src="'+esc(info.photo)+'">'
        : '<span class="afv2-mc-img afv-initials" aria-hidden="true">'+esc(displayName().trim().split(/\s+/).slice(0,2).map(s=>s[0]).join("").toUpperCase())+'</span>';
      return '<div class="afv2-mc-photo-stack"><button type="button" class="afv2-mc-photo afv-photo-btn" data-holder-photo aria-label="Modifier ma photo de profil">'+image+'<span class="afv-photo-label">Modifier ma photo</span></button></div>';
    };
  function motifHTML(verso) {
    return '<svg class="afv-motif" viewBox="0 0 700 441" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
      '<g opacity=".55"><circle cx="648" cy="42" r="54" fill="#f7a102" opacity=".28"/>' +
      '<circle cx="648" cy="42" r="34" fill="#f58200" opacity=".30"/>' +
      '<circle cx="648" cy="42" r="17" fill="#ef6501" opacity=".34"/></g>' +
      '<g transform="translate(548 118)" opacity=".5" fill="#206e1f">' +
      '<path d="M0 34c22-26 52-34 82-26-14 4-24 12-30 24 12-4 24-4 34 2-18 8-34 20-44 36-4-14-16-24-32-28 8 12 10 24 6 36-8-16-20-28-36-34 10-2 18-6 20-10z"/>' +
      '<circle cx="58" cy="22" r="4" fill="#f4fff8"/></g>' +
      (verso ? '' : '<g transform="translate(618 330)" opacity=".52">' +
      '<g fill="#e45c39"><ellipse cx="0" cy="-42" rx="24" ry="46"/><ellipse cx="40" cy="-14" rx="24" ry="46" transform="rotate(72 40 -14)"/>' +
      '<ellipse cx="25" cy="34" rx="24" ry="46" transform="rotate(144 25 34)"/><ellipse cx="-25" cy="34" rx="24" ry="46" transform="rotate(216 -25 34)"/>' +
      '<ellipse cx="-40" cy="-14" rx="24" ry="46" transform="rotate(288 -40 -14)"/></g>' +
      '<circle r="17" fill="#f8c206"/><path d="M0 0c14-20 30-32 48-38" stroke="#f7a102" stroke-width="6" fill="none" stroke-linecap="round"/>' +
      '<circle cx="50" cy="-39" r="7" fill="#f7a102"/></g>') +
      '<g transform="translate(28 356)" opacity=".42"><g fill="#68b91c">' +
      '<ellipse cx="0" cy="-26" rx="15" ry="29"/><ellipse cx="25" cy="-8" rx="15" ry="29" transform="rotate(72 25 -8)"/>' +
      '<ellipse cx="15" cy="21" rx="15" ry="29" transform="rotate(144 15 21)"/><ellipse cx="-15" cy="21" rx="15" ry="29" transform="rotate(216 -15 21)"/>' +
      '<ellipse cx="-25" cy="-8" rx="15" ry="29" transform="rotate(288 -25 -8)"/></g><circle r="11" fill="#f8c206"/></g>' +
      '<g fill="none" stroke-linecap="round" opacity=".5">' +
      '<path d="M-20 402c60-26 110 18 170-6s110 18 170-6 110 18 170-6 110 18 170-6 60 10 90 0" stroke="#277924" stroke-width="9"/>' +
      '<path d="M-20 424c60-26 110 18 170-6s110 18 170-6 110 18 170-6 110 18 170-6 60 10 90 0" stroke="#f58200" stroke-width="7"/>' +
      '</g></svg><span class="afv-frise" aria-hidden="true"></span>';
  }
  function cardFrontHTML() {
    var poste = memberPoste(), name = esc(displayName());
    return motifHTML() + '<div class="afv2-mc-head"><span class="afv2-mc-logo"><img src="logo.svg" alt="Logo AfriFlow"></span>' +
      '<div class="afv2-mc-brand"><b>AfriFlow</b><span>'+(identityOnly?'Espace professionnel':'Espace actionnaire')+'</span></div>' +
      '<div class="afv2-mc-title"><b>CARTE DE MEMBRE</b><span>'+(identityOnly?esc(info.identityRole):'Actionnaire approuvé')+'</span></div></div>' +
      '<div class="afv2-mc-body">' + memberPhotoHTML() +
      '<div class="afv2-mc-fields">' +
      '<div class="afv2-mc-row"><span class="afv2-mc-label">Nom</span><div class="afv2-mc-name' + (name.length > 16 ? ' long' : '') + '">' + name + '</div></div>' +
      '<div class="afv2-mc-row"><span class="afv2-mc-label">Poste</span><div class="afv2-mc-poste">' +
      esc(poste ? poste.poste : "Membre AfriFlow") +
      (poste && poste.detail ? '<small>' + esc(poste.detail) + '</small>' : '') +
      '</div></div>' +
      '</div></div>' +
      '<div class="afv2-mc-foot"><span class="afv2-mc-slogan">Du territoire africain vers le monde</span></div>';
  }
  function memberCardHTML() {
    var poste = memberPoste(), name = esc(displayName());
    return '<section class="afv2-cardzone" aria-label="Ma carte de membre AfriFlow">' +
      '<div class="afv2-cardwrap"><div class="afv2-card" data-holder-card-face role="button" tabindex="0" aria-pressed="false" ' +
      'aria-label="Carte de membre AfriFlow. Toucher pour voir le verso">' +
      '<div class="afv2-card-inner">' +
      '<div class="afv2-face afv2-front">' + cardFrontHTML() +
      '<span class="afv2-hand" aria-hidden="true">' + icon("hand", 30) + '</span>' +
      '</div>' +
      '<div class="afv2-face afv2-back" aria-hidden="true" inert>' + motifHTML(true) +
      '<img class="afv2-mc-watermark" src="logo.svg" alt="" aria-hidden="true">' +
      '<div class="afv2-mc-stripe" aria-hidden="true"></div>' +
       '<div class="afv2-mc-backbody"><div class="afv2-mc-qr"><div data-af-card-qr></div>' +
      '<b data-af-card-qr-label>QR de vérification inactif</b></div>' +
      '<div class="afv2-mc-backfields" data-afv-backfields>' + backFieldsHTML() +
      '</div></div>' +
      '<div class="afv2-mc-mentions"><p>Carte personnelle et incessible. ' +
      '<strong>Elle ne constitue pas un titre de propriété.</strong> ' +
      'En cas de perte, contacter AfriFlow.</p>' +
      '<p class="afv2-mc-mentionfoot">Du territoire africain vers le monde</p></div>' +
      '</div>' +
      '</div></div></div>' +
      '<div class="afv2-cardactions">' +
      '<button type="button" class="primary" data-holder-goto="attestation">Voir mon attestation</button>' +
      '<button type="button" data-holder-goto="infos">Modifier mes informations</button></div>' +
      '<p class="afv2-cardnote">Touche la carte pour la retourner.</p>' +
      '<div data-af-card-sharing aria-label="Partager la vérification du statut">' +
      '<details><summary>Partager ma carte membre</summary>' +
      '<label><input type="checkbox" data-qr-consent> Je partage mon nom et mon statut d’actionnaire approuvé avec les actionnaires approuvés et connectés qui scannent ce QR.</label><br>' +
      '<button type="button" data-qr-issue disabled>Générer le QR</button>' +
      '<button type="button" data-qr-revoke disabled>Désactiver le lien</button>' +
      '<a data-qr-link hidden target="_blank" rel="noopener noreferrer">Ouvrir la fiche de vérification</a>' +
      '<p data-qr-status role="status"></p></details></div>' +
      '</section>';
  }
    // A single, non-interactive face inside the menu's existing profile button.
    if(info.compact===true){
      const face=document.createElement("div");
      face.className="afv2-face afv2-front";
      face.innerHTML=cardFrontHTML();
      const photo=face.querySelector("[data-holder-photo]");
      const portrait=document.createElement("span");
      portrait.className="afv2-mc-photo";
      portrait.append(photo.firstElementChild);
      photo.replaceWith(portrait);
      if(info.preview)face.querySelector(".afv2-mc-title b").textContent="APERÇU · CARTE";
      const frame=document.createElement("div");
      frame.className="afv2-cardwrap";
      const card=document.createElement("div");card.className="afv2-card";
      const inner=document.createElement("div");inner.className="afv2-card-inner";
      inner.append(face);card.append(inner);frame.append(card);
      host.replaceChildren(frame);
      return;
    }
    host.innerHTML=memberCardHTML();
    const card=host.querySelector("[data-holder-card-face]");
    if(info.preview===true){
      host.querySelector("[data-af-card-sharing]")?.remove();
      host.querySelector("[data-af-card-qr-label]").textContent="QR privé · aperçu";
      host.querySelector(".afv2-mc-backnote").textContent="Seul le titulaire peut activer et partager son QR de vérification.";
      host.querySelector(".afv2-cardactions")?.remove();
      const photo=host.querySelector("[data-holder-photo]");
      photo.disabled=true;photo.setAttribute("aria-label","Portrait masqué");
      photo.querySelector(".afv-photo-label")?.remove();
      host.querySelector(".afv2-mc-title b").textContent="APERÇU · CARTE DE MEMBRE";
    }else if(identityOnly){
      host.querySelector("[data-af-card-sharing]")?.remove();
      host.querySelector("[data-af-card-qr-label]").textContent="Carte interne · sans QR de certification";
    }else window.AfriMemberCardSharing(host.querySelector("[data-af-card-sharing]"),card,async body=>{
      if(!window.__sb)throw Error("Connexion indisponible.");
      const result=await window.__sb.functions.invoke("afriflow-member-card",{body});
      if(!result.error)return result.data;
      let detail=null;try{detail=await result.error.context.json();}catch{}
      throw Error(detail?.error||"Vérification indisponible.");
    });
      var front=card.querySelector(".afv2-front"),back=card.querySelector(".afv2-back");
      var toggle = function () {
        var flipped=card.classList.toggle("flipped");
        card.setAttribute("aria-pressed",String(flipped));
        card.setAttribute("aria-label",flipped?"Carte de membre AfriFlow. Toucher pour voir le recto":"Carte de membre AfriFlow. Toucher pour voir le verso");
        if(front){front.toggleAttribute("inert",flipped);front.setAttribute("aria-hidden",String(flipped));}
        if(back){back.toggleAttribute("inert",!flipped);back.setAttribute("aria-hidden",String(!flipped));}
      };
      card.addEventListener("click",function(e){
        if(e.target instanceof Element && e.target.closest("button,a,input,select,textarea,[data-afv-retry]"))return;
        toggle();
      });
      card.addEventListener("keydown", function (e) {
        if(e.target!==card)return;
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); }
      });
    if(info.preview===true)return;
    if(info.capsule===true){
      host.querySelector(".afv2-cardactions")?.remove();
      host.querySelector(".afv2-cardnote")?.remove();
      const sharing=host.querySelector("[data-af-card-sharing]");
      if(sharing)sharing.hidden=true;
      const photo=host.querySelector("[data-holder-photo]");
      if(photo){const portrait=document.createElement("span");portrait.className="afv2-mc-photo";portrait.append(photo.firstElementChild);photo.replaceWith(portrait);}
      host._afCapsuleProfile=info.goProfile;
      if(!host._afCapsuleProfileBound){host._afCapsuleProfileBound=true;host.addEventListener("click",event=>{
        if(event.target.closest?.("[data-qr-open]")){event.preventDefault();event.stopPropagation();host._afCapsuleProfile?.();}
      },{capture:true});}
      return;
    }
    host.querySelector("[data-holder-photo]").addEventListener("click",()=>info.photoInput?.click());
    host.querySelector("[data-holder-goto=attestation]").addEventListener("click",()=>info.attestation?.scrollIntoView({block:"start"}));
    host.querySelector("[data-holder-goto=infos]").addEventListener("click",()=>info.firstField?.focus());
  };
})();
