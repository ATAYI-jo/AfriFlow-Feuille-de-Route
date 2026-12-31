/* AfriFlow shareholder management: authenticated, own data only, simulation. */
(function(root){
  "use strict";
  const esc=val=>String(val??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const money=n=>new Intl.NumberFormat("fr-FR").format(n)+" FCFA";
  const pct=bps=>new Intl.NumberFormat("fr-FR",{maximumFractionDigits:2}).format(bps/100)+" %";
  function preview(d){
    const counted=(d.absences||[]).filter(x=>x.confirmed).concat((d.sanctions||[]).filter(x=>!x.reversed));
    const pending=(d.absences||[]).filter(x=>x.status==="unverified_absence");
    const cap=counted.length?Math.min(...counted.map(x=>Number(x.cap_bps)),10000):0;
    const confirmed=Math.min(cap,counted.reduce((n,x)=>n+Number(x.basis_points),0));
    const projectedRows=counted.concat(pending);
    const projectedCap=projectedRows.length?Math.min(...projectedRows.map(x=>Number(x.cap_bps)),10000):0;
    return {confirmed,provisional:Math.min(projectedCap,projectedRows.reduce((n,x)=>n+Number(x.basis_points),0)),pending:pending.length};
  }
  if(typeof module==="object"&&module.exports){module.exports={preview};return;}
  const user=()=>String(root.loggedUserEmail||"").toLowerCase();
  const api=async(action,payload={})=>{
    if(!root.__sb||!user())throw Error("Connectez-vous.");
    const start=user(),r=await root.__sb.rpc("af_shareholder_governance",{p_action:action,p_payload:payload});
    if(user()!==start)throw Error("Session modifiée.");
    if(r.error)throw Error(r.error.message||"Accès refusé.");
    return r.data;
  };
  const labels={justification_open:"Délai de justification",excused:"Excusé",justification_received:"Justificatif reçu",under_review:"En vérification",confirmed_absence:"Absence confirmée",verified:"Présence vérifiée",present:"Présent",pointage_received:"Pointage enregistré",unverified_absence:"Absence à confirmer"};
  const field=(label,name,val,type="number",extra="")=>`<label>${label}<input name="${name}" type="${type}" value="${esc(val)}" ${extra}></label>`;
  const today=()=>new Date().toISOString().slice(0,10);
  const periodHTML=()=>'<div class="afg-grid"><label>Du<input type="date" data-afg-from value="'+today().slice(0,4)+'-01-01"></label><label>Au<input type="date" data-afg-to value="'+today()+'"></label></div>';
  const readPeriod=box=>({from:box.querySelector("[data-afg-from]").value,to:box.querySelector("[data-afg-to]").value});
  function summary(d,canReverse=false,reviewOnly=false){
    const p=d.participation, c=preview(d), items=d.installments||[];
    return `<div class="afg-tiles">${p?`<article><small>Mes parts</small><strong>${esc(p.shares)}</strong><span>${pct(p.shares/p.total_shares*10000)} du capital</span></article><article><small>Souscription</small><strong>${money(p.subscription_xof)}</strong><span>Registre du ${esc(p.source_date)}</span></article>`:reviewOnly?"":"<article><strong>Participation non renseignée</strong><span>Les chiffres doivent être enregistrés à partir du registre vérifié.</span></article>"}<article><small>Sanctions confirmées (simulation)</small><strong>${pct(c.confirmed)}</strong><span>Aucune retenue réelle</span></article><article><small>Impact potentiel avec absences à confirmer</small><strong>${pct(c.provisional)}</strong><span>${c.pending} absence(s) à vérifier</span></article></div>
    ${p?`<h3>Tranches et versements</h3>${items.length?'<div class="afg-scroll"><table><thead><tr><th>Tranche</th><th>Échéance</th><th>Prévu</th><th>Versé</th><th>Reste</th></tr></thead><tbody>'+items.map(x=>`<tr><td>${x.installment_no}</td><td>${esc(x.due_date)}</td><td>${money(x.amount_xof)}</td><td>${money(x.paid_xof)}</td><td>${money(x.amount_xof-x.paid_xof)}</td></tr>`).join("")+'</tbody></table></div>':"<p>Aucune tranche enregistrée.</p>"}`:""}
    <h3>Historique des présences et sanctions</h3>
    ${(d.absences||[]).map(x=>`<div class="afg-row"><span><b>${esc(x.title||"Réunion")}</b><small>${esc(new Date(x.start).toLocaleDateString("fr-FR"))} · ${esc(labels[x.status]||x.status)}</small></span><b>${pct(x.basis_points)}${x.confirmed?"":" (prévision)"}</b></div>`).join("")}
    ${(d.sanctions||[]).map(x=>`<div class="afg-row"><span><b>${esc(x.reason)}</b><small>${esc(new Date(x.created_at).toLocaleDateString("fr-FR"))} · ${x.reversed?"Annulée : "+esc(x.reversal_reason):"Sanction du censeur"}</small></span><b>${pct(x.reversed?0:x.basis_points)}</b>${canReverse&&!x.reversed?`<button type="button" data-afg-reverse="${esc(x.id)}">Annuler la sanction</button>`:""}</div>`).join("")}
    ${!(d.absences||[]).length&&!(d.sanctions||[]).length?"<p>Aucun événement enregistré pour cette période.</p>":""}
    <label>Montant hypothétique des bénéfices (FCFA)<input type="number" min="0" step="1" data-afg-simulate data-bps="${c.confirmed}" data-project="${c.provisional}" placeholder="Facultatif"></label><output data-afg-estimate></output><p class="afg-note">Le calcul ne modifie ni les parts, ni les dividendes, ni les versements. Les absences non vérifiées et les justificatifs en attente ne sont pas des sanctions définitives.</p>`;
  }
  function finances(d){
    const p=d.participation||{},items=d.installments||[];
    return `<details class="afg-details"><summary>Modifier les parts et les tranches vérifiées</summary>
      <form data-afg-finance><div class="afg-grid">${field("Nombre de parts","shares",p.shares,"number","required min=0 step=1")}
      ${field("Montant souscrit (FCFA)","subscription_xof",p.subscription_xof,"number","required min=0 step=1")}
      ${field("Total des parts du capital","total_shares",p.total_shares,"number","required min=1 step=1")}
      ${field("Capital total (FCFA)","total_capital_xof",p.total_capital_xof,"number","required min=0 step=1")}
      ${field("Date du registre","source_date",p.source_date,"date","required")}
      ${field("Référence du registre vérifié","source_revision",p.source_revision,"text","required maxlength=200")}</div>
      <div data-afg-tranches>${items.map(tranche).join("")}</div><button type="button" data-afg-add>Ajouter une tranche</button>
      <label class="afg-check"><input name="confirm" type="checkbox" required> Je confirme que ces données sont conformes au registre et aux justificatifs réels.</label>
      <button type="submit" class="p">Enregistrer les informations vérifiées</button></form></details>`;
  }
  function tranche(x={}){return `<fieldset class="afg-tranche"><legend>Tranche</legend><div class="afg-grid">${field("Échéance","due_date",x.due_date,"date","required")}
  ${field("Montant prévu (FCFA)","amount_xof",x.amount_xof,"number","required min=1 step=1")}${field("Montant réellement versé","paid_xof",x.paid_xof??0,"number","required min=0 step=1")}
  ${field("Justificatif de versement","payment_reference",x.payment_reference,"text","maxlength=200")}</div><button type="button" data-afg-remove>Retirer cette tranche du formulaire</button></fieldset>`;}
  let modal=null;
  function close(){if(modal){modal.close();modal.remove();modal=null;}}
  async function open(mode){
    close();
    const owner=user(), dialog=document.createElement("dialog");modal=dialog;dialog.className="afg-dialog";
    dialog.innerHTML=`<div class="afg-head"><h2>${mode==="admin"?"Gestion des actionnaires":mode==="review"?"Sanctions":"Mes parts et sanctions"}</h2><button type="button" data-afg-close aria-label="Fermer">Fermer</button></div><div class="afg-body" aria-live="polite">Chargement…</div>`;
    document.body.append(dialog);dialog.showModal();dialog.querySelector("[data-afg-close]").onclick=close;
    dialog.addEventListener("cancel",e=>{e.preventDefault();close();});
    const body=dialog.querySelector(".afg-body"),live=()=>modal===dialog&&user()===owner;
    body.addEventListener("input",e=>{if(!e.target.matches("[data-afg-simulate]"))return;const el=e.target,out=body.querySelector("[data-afg-estimate]"),v=Number(el.value);out.textContent=el.value&&Number.isSafeInteger(v)&&v>=0?"Retenue simulée : "+money(Math.floor(v*Number(el.dataset.bps)/10000))+" · scénario maximal à confirmer : "+money(Math.floor(v*Number(el.dataset.project)/10000)):"";});
    const showError=e=>{if(live())body.textContent=e.message||"Chargement indisponible."};
    try {
      if(mode==="self"){body.innerHTML=periodHTML()+'<div data-afg-self>Chargement…</div>';const slot=body.querySelector("[data-afg-self]");let rev=0;async function selfRefresh(){const n=++rev;try{const d=await api("self",readPeriod(body));if(live()&&n===rev)slot.innerHTML=summary(d);}catch(e){if(live()&&n===rev)slot.textContent=e.message;}}body.querySelectorAll("input[type=date]").forEach(x=>x.onchange=selfRefresh);await selfRefresh();return;}
      const data=await api("members");if(!live())return;if(mode==="admin"&&!data.admin)throw Error("Accès réservé à l’administrateur.");
      const r=data.rule||{};
      body.innerHTML=(mode==="admin"?`<details class="afg-details" open><summary>Barème des sanctions (simulation)</summary>
      <form data-afg-rule><div class="afg-grid">${field("Absence injustifiée (%)","absence",r.absence_bps==null?"":r.absence_bps/100,"number","required min=0 max=100 step=0.01")}
      ${field("Sanction du censeur (%)","manual",r.manual_bps==null?"":r.manual_bps/100,"number","required min=0 max=100 step=0.01")}
      ${field("Plafond (%)","cap",r.cap_bps==null?"":r.cap_bps/100,"number","required min=0 max=100 step=0.01")}
      ${field("Délai de justification (heures)","hours",r.justification_hours??48,"number","required min=24 max=720 step=1")}
      ${field("Motif / référence de la décision","reason","","text","required minlength=10 maxlength=2000")}</div><button type="submit" class="p">Enregistrer le barème prévisionnel</button></form><p class="afg-note">Les changements s’appliquent aux événements futurs ; aucune retenue réelle.</p></details>`:"")
      +periodHTML()+`<label>Rechercher un membre<input type="search" data-afg-search placeholder="Nom du membre"></label><label>Membre<select data-afg-member><option value="">Sélectionner</option>${data.members.map(m=>`<option value="${esc(m.id)}">${esc(m.name)}</option>`).join("")}</select></label><div data-afg-detail></div><p data-afg-error role="alert"></p>`;
      const select=body.querySelector("[data-afg-member]"),detail=body.querySelector("[data-afg-detail]"),error=body.querySelector("[data-afg-error]");let generation=0;
      const report=e=>{if(live())error.textContent=e.message||"Opération impossible."};
      body.querySelector("[data-afg-search]").oninput=e=>{const q=e.target.value.toLocaleLowerCase("fr");Array.from(select.options).forEach(o=>o.hidden=!!o.value&&!o.text.toLocaleLowerCase("fr").includes(q));};
      async function refresh(){
        const id=select.value, gen=++generation;if(!id){detail.replaceChildren();return;}detail.textContent="Chargement…";
        try{const d=await api(mode==="admin"?"member":"review",{owner_id:id,...readPeriod(body)});if(!live()||gen!==generation)return;
          detail.innerHTML=summary(d,mode==="admin",mode==="review")+(mode==="admin"?finances(d):"")+ (d.rule?.id?`<form data-afg-sanction class="afg-details"><h3>Enregistrer une sanction</h3><label>Motif précis<textarea name="reason" minlength="10" maxlength="2000" required></textarea></label><button class="p" type="submit">Sanctionner (simulation)</button></form>`:"<p>Le barème doit être défini dans l’administration.</p>");
          detail.querySelectorAll("[data-afg-reverse]").forEach(b=>b.onclick=async()=>{const reason=prompt("Motif d’annulation (10 caractères minimum)");if(!reason||reason.trim().length<10)return;b.disabled=true;try{await api("reverse",{owner_id:id,id:b.dataset.afgReverse,reason});if(live())refresh();}catch(e){b.disabled=false;report(e);}});
          const f=detail.querySelector("[data-afg-finance]");if(f){
            f.onclick=e=>{if(e.target.matches("[data-afg-add]"))f.querySelector("[data-afg-tranches]").insertAdjacentHTML("beforeend",tranche());if(e.target.matches("[data-afg-remove]"))e.target.closest("fieldset").remove();};
            f.onsubmit=async e=>{e.preventDefault();let payload={owner_id:id,previous_revision:d.participation?.source_revision||"",audit_revision:d.audit_revision??"",confirm:"verified_registry",installments:[]};for(const key of ["shares","subscription_xof","total_shares","total_capital_xof","source_date","source_revision"])payload[key]=f.elements[key].value;
              f.querySelectorAll(".afg-tranche").forEach((row,i)=>{let item={installment_no:i+1};["due_date","amount_xof","paid_xof","payment_reference"].forEach(k=>item[k]=row.querySelector('[name="'+k+'"]').value);payload.installments.push(item);});
              if(!confirm("Enregistrer les données financières vérifiées pour ce membre ? L’historique sera conservé."))return;
              const btn=f.querySelector('[type=submit]');btn.disabled=true;try{await api("save_finance",payload);if(live())refresh();}catch(e){btn.disabled=false;report(e);}};
          }
          const s=detail.querySelector("[data-afg-sanction]");if(s){const requestId=crypto.randomUUID();s.onsubmit=async e=>{e.preventDefault();if(!confirm("Enregistrer cette sanction prévisionnelle ? Aucune retenue réelle."))return;const btn=s.querySelector('[type=submit]');btn.disabled=true;try{await api("sanction",{id:requestId,owner_id:id,reason:s.elements.reason.value});if(live())refresh();}catch(e){btn.disabled=false;report(e);}};}
        }catch(e){if(live()&&gen===generation){detail.replaceChildren();report(e);}}
      }
      select.onchange=refresh;body.querySelectorAll("[data-afg-from],[data-afg-to]").forEach(x=>x.onchange=refresh);
      const settings=body.querySelector("[data-afg-rule]");if(settings)settings.onsubmit=async e=>{e.preventDefault();if(!confirm("Enregistrer uniquement le nouveau barème prévisionnel, sans retenue financière ?"))return;
      const b=settings.querySelector("[type=submit]");b.disabled=true;try{await api("configure",{absence_bps:Math.round(+settings.elements.absence.value*100),manual_bps:Math.round(+settings.elements.manual.value*100),cap_bps:Math.round(+settings.elements.cap.value*100),justification_hours:+settings.elements.hours.value,reason:settings.elements.reason.value});if(live())open(mode);}catch(e){b.disabled=false;report(e);}};
    }catch(e){showError(e);}
  }
  root.AfriGovernance={open,close};
  document.addEventListener("click",event=>{const b=event.target.closest("[data-afg-open]");if(!b)return;event.preventDefault();event.stopPropagation();open(b.dataset.afgOpen);});
  root.addEventListener("afriflow:auth-ready",close);
  root.addEventListener("afriflow:auth-changed",close);
  root.addEventListener("afriflow:navigate",close);
})(typeof window==="undefined"?globalThis:window);
