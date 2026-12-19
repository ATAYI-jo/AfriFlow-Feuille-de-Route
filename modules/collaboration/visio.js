// Interface des réunions internes. Aucun secret LiveKit dans le navigateur.
(function(){
"use strict";
let loading;
function sdk(){
  if(window.LivekitClient)return Promise.resolve(window.LivekitClient);
  if(!loading)loading=new Promise((resolve,reject)=>{
    const script=document.createElement("script");
    script.src="https://cdn.jsdelivr.net/npm/livekit-client@2.15.6/dist/livekit-client.umd.min.js";
    window.afPin(script,script.src);
    script.onload=()=>window.LivekitClient?resolve(window.LivekitClient):script.onerror();
    script.onerror=()=>{loading=null;script.remove();reject(new Error("Le module vidéo ne se charge pas. Vérifiez la connexion."))};
    document.head.append(script);
  });
  return loading;
}
async function open({meeting,visio,serverNow},account){
  if(!visio?.token)throw new Error("Visio indisponible. Le pointage a été conservé.");
  const {Room,RoomEvent:E,Track}=await sdk();
  if(String(window.loggedUserEmail||"").toLowerCase()!==account)throw new Error("Session modifiée.");
  if(document.getElementById("afVisio"))throw new Error("Une réunion est déjà ouverte.");
  const room=new Room({adaptiveStream:true,dynacast:true});
  const local=room.localParticipant;
  const dialog=document.createElement("dialog");
  dialog.id="afVisio";dialog.style.cssText="margin:0;padding:0;inset:0;border:none;width:100%;height:100dvh;max-width:none;max-height:none";
  const root=dialog.appendChild(document.createElement("div")).attachShadow({mode:"open"});
  root.innerHTML=`
  <style>
  :host{display:block;position:fixed;inset:0;width:100%;height:100dvh;max-width:none;max-height:none;border:0;padding:0;margin:0;color:#16392f;background:linear-gradient(145deg,#f8fcf8,#cbe5db);font:15px system-ui}
  *{box-sizing:border-box}
  main{height:100%;display:flex;flex-direction:column;gap:12px;padding:max(12px,env(safe-area-inset-top)) 12px max(12px,env(safe-area-inset-bottom))}
  header,footer,form{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
  header,footer,aside{background:#ffffffbf;border:1px solid white;backdrop-filter:blur(16px);border-radius:20px;padding:10px}
  header img{width:44px;height:44px;object-fit:contain}
  strong,input{flex:1;min-width:0}strong{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  section{flex:1;min-height:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,310px),1fr));grid-auto-rows:minmax(170px,1fr);overflow:auto;gap:10px}
  article{position:relative;background:#103b33;color:white;border-radius:20px;overflow:hidden;display:grid;place-items:center}
  article.talk{box-shadow:inset 0 0 0 4px #f4bc4e}
  article.talk:after{content:"";position:absolute;inset:0;border:4px solid #f4bc4e;border-radius:inherit;pointer-events:none}
  article div{position:absolute;bottom:8px;left:8px;right:8px;display:flex;align-items:center;gap:6px;flex-wrap:wrap}
  span{background:#07221edb;padding:6px 10px;border-radius:12px;overflow-wrap:anywhere;max-width:100%}
  video{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}
  .share{grid-column:1/-1;min-height:44dvh;grid-row:1}
  button,input{font:inherit;font-size:16px;border:1px solid #c5dcd3;border-radius:16px;padding:10px;background:white;color:inherit}
  article button{color:#14392f;font-size:13px;padding:6px}
  button{cursor:pointer}button[aria-pressed=true]{background:#126451;color:white}
  #leave{background:#ab3026;color:white}footer{justify-content:center}
  aside{max-height:34dvh;overflow:auto;overflow-wrap:anywhere}form{position:sticky;bottom:0}
  output:empty{display:none}output{color:#81291f}p{margin:6px 0}
  @media(max-width:600px){main{gap:6px}footer{gap:4px;padding:6px}button{font-size:14px;padding:9px}header b{font-size:13px}}
  main{background:radial-gradient(ellipse at 10% 100%,#e0eee2,transparent 58%),linear-gradient(120deg,#f6f7ee,#c6e4da);font-family:"Segoe UI",system-ui,sans-serif}
  header{padding:10px 18px;gap:14px}header b{font-size:17px;letter-spacing:-.4px}header strong{padding-left:16px;border-left:1px solid #aac2b9;color:#446359;font-size:15px;font-weight:500}
  #count{font-size:13px;font-weight:600}#time{font-variant-numeric:tabular-nums;font-size:13px}
  article{background:radial-gradient(ellipse at 10% 0%,#235a4a,transparent 85%),#0e302b;isolation:isolate}
  article:nth-child(even){background:linear-gradient(125deg,#2c4b50,#102c37)}
  article div{bottom:14px;left:14px}
  .initials{position:absolute;background:linear-gradient(150deg,#fff3ca,#e3b764);color:#322805;font-size:clamp(22px,3vw,34px);border-radius:50%;width:clamp(66px,8vw,104px);aspect-ratio:1;display:grid;place-items:center;box-shadow:0 0 0 8px #ffffff12;z-index:-1}
  video{z-index:0}article div{z-index:1}
  footer{align-self:center;gap:6px;max-width:100%;box-shadow:0 6px 22px #14372910}
  footer button{font-weight:500;font-size:14px;border:0;background:transparent;display:flex;align-items:center;gap:6px;min-height:44px}
  button:hover{filter:brightness(.93);box-shadow:inset 0 0 0 1px #8cae9c}
  button:focus-visible{outline:3px solid #cd9627}
  [hidden]{display:none!important}
  #poll{border-radius:16px;background:#fff;padding:12px;max-height:30dvh;overflow:auto}
  #poll button{margin:4px;font-size:14px}#poll p{overflow-wrap:anywhere}
  @media(min-width:1000px){section:has(article:nth-child(3)):not(:has(article:nth-child(5))){grid-template-columns:repeat(2,1fr)}article:first-child:nth-last-child(3){grid-row:span 2}}
  @media(max-width:680px){
    header{padding:6px 10px;gap:7px}header img{width:32px;height:32px}header b{font-size:14px}
    header strong{order:6;flex:0 0 100%;padding:0;border:0;font-size:13px}
    #count{margin-left:auto}#leave{font-size:13px}
    section{grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-rows:minmax(145px,1fr)}
    article:first-child:nth-last-child(odd),article:first-child:nth-last-child(2),article:nth-child(2):last-child{grid-column:1/-1}
    article div{left:6px;bottom:6px;gap:3px;font-size:12px}article button{font-size:11px;padding:4px}
    footer{width:100%;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:2px}
    footer button{font-size:12px;justify-content:center;line-height:1.15;padding:6px;min-height:42px}
    #time{display:none}aside{max-height:28dvh}main{padding-inline:8px}
  }
  header .am-globe{display:block;width:60px;height:36px;overflow:hidden;flex-shrink:0}
  header .am-globe img{width:100%;height:auto;display:block}
  header .am-name{font-size:20px;line-height:1;color:#246d25;font-weight:800;letter-spacing:-.6px}
  .am-name i{font-style:normal;color:#e76e00}
  .am-name small{display:block;font-size:10px;font-weight:600;letter-spacing:0;text-align:right;margin-top:3px}
  @media(prefers-reduced-motion:reduce){header .am-globe img{height:100%;object-fit:contain}}
  @media(max-width:680px){header .am-globe{width:44px;height:26px}header .am-name{font-size:16px}header .am-name small{font-size:9px}}
  </style>
  <main><header><picture class="am-globe"><source media="(prefers-reduced-motion:no-preference)" srcset="./afriflow-accueil-anime.webp?v=pause3"><img src="./logo.svg?v=2" alt=""></picture><b class="am-name" aria-label="AfriMeet by AfriFlow">Afri<i>Meet</i><small>by AfriFlow</small></b><strong></strong><small id="count"></small><small id="time"></small><button id="leave">Quitter</button></header>
  <section></section><div id="poll" hidden aria-live="polite"></div><aside hidden><div role="log"></div><form><input aria-label="Message" maxlength="500" required placeholder="Écrire au groupe"><button>Envoyer</button></form></aside>
  <output role="status">Connexion…</output><footer><button id="mic">Micro</button><button id="camera">Caméra</button><button id="share">Partager l’écran</button><button id="hand">Lever la main</button><button id="chat">Discussion</button><button id="vote" hidden>Sondage</button><button id="sound" hidden>Activer le son</button></footer></main>`;
  const q=s=>root.querySelector(s), grid=q("section"),status=q("output"),panel=q("aside"),log=q('[role="log"]');
  q("strong").textContent=meeting.title;
  if(meeting.mode==="audio")q(".am-name small").textContent="Audio · by AfriFlow";
  q("#camera").hidden=meeting.mode==="audio";
  q("#share").hidden=meeting.mode==="audio"||!navigator.mediaDevices?.getDisplayMedia;
  const hands=new Set(),deadline=performance.now()+meeting.start*1+meeting.dur*60000-serverNow;
  let closed=false;
  const entered=performance.now();
  function clock(){
    const elapsed=Math.floor((performance.now()-entered)/1000);
    q("#time").textContent=String(Math.floor(elapsed/60)).padStart(2,"0")+":"+String(elapsed%60).padStart(2,"0");
  }
  clock();
  function leave(){
    if(closed)return;
    closed=true;clearInterval(timer);window.removeEventListener("pagehide",leave);
    room.disconnect();dialog.close();dialog.remove();
  }
  const timer=setInterval(()=>{
    clock();if(performance.now()>deadline||String(window.loggedUserEmail||"").toLowerCase()!==account)leave();
  },1000);
  window.addEventListener("pagehide",leave);
  dialog.oncancel=leave;q("#leave").onclick=leave;
  document.body.append(dialog);dialog.showModal();
  function button(el,run){
    el.onclick=async()=>{
      el.disabled=true;status.textContent="";
      try{await run()}catch{status.textContent="Action impossible. Vérifiez les autorisations et la connexion."}
      finally{el.disabled=false}
    };
  }
  function controls(){
    for(const [id,active] of [["mic",local.isMicrophoneEnabled],["camera",local.isCameraEnabled],["share",local.isScreenShareEnabled],["hand",hands.has(local.identity)],["chat",!panel.hidden]])
      q("#"+id).setAttribute("aria-pressed",String(!!active));
    q("#mic").textContent=local.isMicrophoneEnabled?"Couper le micro":"Activer le micro";
    q("#camera").textContent=local.isCameraEnabled?"Couper la caméra":"Activer la caméra";
    q("#hand").textContent=hands.has(local.identity)?"Baisser la main":"Lever la main";
    q("#sound").hidden=room.canPlaybackAudio;
  }
  function moderate(bar,p,label,action,sid){
    const b=document.createElement("button");b.textContent=label;bar.append(b);
    button(b,async()=>{
      if(action==="remove"&&!confirm("Retirer ce membre de l’appel ?"))return;
      const r=await window.__sb.functions.invoke("afriflow-meeting-checkin",{body:{meetingId:meeting.id,action,identity:p.identity,sid}});
      if(r.error)throw r.error;
    });
  }
  function draw(){
    if(closed)return;
    controls();
    const count=room.remoteParticipants.size+1;
    q("#count").textContent=count+(count>1?" membres":" membre");
    const previous=new Set(grid.children);
    for(const p of [local,...room.remoteParticipants.values()]){
      const tracks=[...p.trackPublications.values()].filter(t=>t.track&&!t.isMuted);
      for(const screen of [false,true]){
        const video=tracks.find(t=>t.source===(screen?Track.Source.ScreenShare:Track.Source.Camera));
        if(screen&&!video)continue;
        const key=p.sid+":"+screen;
        let tile=[...previous].find(el=>el.dataset.key===key);
        if(!tile){
          tile=document.createElement("article");tile.dataset.key=key;grid.append(tile);
          const initials=document.createElement("b");initials.className="initials";
          initials.textContent=(p.name||"Membre").trim().split(/\s+/).slice(0,2).map(x=>x[0]).join("").toUpperCase();
          tile.append(initials,document.createElement("div"));
        }
        previous.delete(tile);
        tile.className=screen?"share":p.isSpeaking?"talk":"";
        const bar=tile.querySelector("div"),name=document.createElement("span");
        const mic=tracks.find(t=>t.source===Track.Source.Microphone);
        name.textContent=(p===local?"Vous":p.name||"Membre")+(screen?" · Écran":(mic?"":" · Micro coupé")+(hands.has(p.identity)?" · Main levée":""));
        bar.replaceChildren(name);
        if(!screen&&visio.moderator&&p!==local){
          if(mic)moderate(bar,p,"Couper le micro","mute",mic.trackSid);
          moderate(bar,p,"Retirer","remove");
        }
        const wanted=tracks.filter(t=>t===video||(!screen&&p!==local&&t.kind===Track.Kind.Audio));
        for(const node of tile.querySelectorAll("video,audio")){
          if(!wanted.some(t=>t.track===node.mediaTrack)){node.mediaTrack.detach(node);node.remove()}
        }
        for(const t of wanted){
          if([...tile.children].some(el=>el.mediaTrack===t.track))continue;
          const el=t.track.attach();el.mediaTrack=t.track;el.playsInline=true;el.muted=p===local;tile.prepend(el);
        }
      }
    }
    for(const tile of previous){for(const node of tile.querySelectorAll("video,audio"))node.mediaTrack.detach(node);tile.remove()}
  }
  function message(name,value){
    const p=document.createElement("p");p.textContent=name+" · "+value;log.append(p);
    if(log.children.length>100)log.firstChild.remove();
    panel.scrollTop=panel.scrollHeight;
    if(panel.hidden)q("#chat").textContent="Discussion •";
  }
  const send=data=>local.publishData(new TextEncoder().encode(JSON.stringify(data)),{reliable:true,topic:"af-visio"});
  // Sondage consultatif en direct. Le rôle vient des métadonnées signées du serveur.
  const poll=q("#poll"),choices=["Oui","Non","Abstention"];
  let current=null;
  q("#vote").hidden=!visio.moderator;
  function paintPoll(){
    poll.hidden=false;
    const title=document.createElement("p");
    title.textContent=current.question+(current.done?" · Clôturé":" · Vote visible par le groupe");
    poll.replaceChildren(title);
    choices.forEach((value,i)=>{
      const b=document.createElement("button");
      b.textContent=value+" · "+[...current.votes.values()].filter(v=>v===i).length;
      b.disabled=current.done;b.setAttribute("aria-pressed",String(current.votes.get(local.identity)===i));
      button(b,async()=>{
        const active=current;
        await send({answer:i,id:active.id});
        if(active===current&&!current.done){current.votes.set(local.identity,i);paintPoll()}
      });
      poll.append(b);
    });
    if(current.done||current.owner===local.identity){
      const close=document.createElement("button");close.textContent=current.done?"Masquer":"Clôturer";
      button(close,async()=>{
        if(current.done){poll.hidden=true;return}
        await send({end:current.id});current.done=true;paintPoll()
      });poll.append(close);
    }
  }
  button(q("#vote"),()=>{
    if(current&&!current.done){paintPoll();return}
    const input=document.createElement("input"),start=document.createElement("button"),cancel=document.createElement("button");
    input.maxLength=160;input.placeholder="Question à soumettre au groupe";input.setAttribute("aria-label","Question du sondage");
    start.textContent="Lancer";cancel.textContent="Annuler";
    button(cancel,()=>poll.hidden=true);
    button(start,async()=>{
      const question=input.value.trim();if(!question)return;
      const id=crypto.randomUUID();await send({question,id});
      current={question,id,owner:local.identity,votes:new Map()};paintPoll()
    });
    poll.hidden=false;poll.replaceChildren(input,start,cancel);input.focus();
  });
  room.on(E.DataReceived,(bytes,p,kind,topic)=>{
    if(!p||topic!=="af-visio"||bytes.length>4096)return;
    try{
      const data=JSON.parse(new TextDecoder().decode(bytes));
      if(data.question&&typeof data.question==="string"&&typeof data.id==="string"&&JSON.parse(p.metadata||"{}").moderator===true){
        current={question:data.question.slice(0,160),id:data.id,owner:p.identity,votes:new Map()};paintPoll()
      }else if(current&&!current.done&&data.end===current.id&&p.identity===current.owner){
        current.done=true;paintPoll()
      }else if(current&&!current.done&&data.id===current.id&&[0,1,2].includes(data.answer)){
        current.votes.set(p.identity,data.answer);paintPoll()
      }else if(typeof data.hand==="boolean"){data.hand?hands.add(p.identity):hands.delete(p.identity);draw()}
      else if(typeof data.text==="string")message(p.name||"Membre",data.text.slice(0,500));
    }catch{}
  });
  for(const event of [E.ParticipantConnected,E.ParticipantDisconnected,E.TrackSubscribed,E.TrackUnsubscribed,E.TrackMuted,E.TrackUnmuted,E.LocalTrackPublished,E.LocalTrackUnpublished,E.ActiveSpeakersChanged,E.Reconnected])room.on(event,draw);
  room.on(E.ParticipantDisconnected,p=>{
    hands.delete(p.identity);
    if(current&&!current.done&&p.identity===current.owner){current.done=true;paintPoll()}
  });
  room.on(E.Reconnecting,()=>status.textContent="Connexion interrompue. Reconnexion en cours…");
  room.on(E.Reconnected,()=>status.textContent="");
  room.on(E.AudioPlaybackStatusChanged,controls);
  room.on(E.Disconnected,leave);
  button(q("#sound"),()=>room.startAudio());
  button(q("#mic"),()=>local.setMicrophoneEnabled(!local.isMicrophoneEnabled));
  button(q("#camera"),()=>local.setCameraEnabled(!local.isCameraEnabled));
  button(q("#share"),()=>local.setScreenShareEnabled(!local.isScreenShareEnabled));
  button(q("#hand"),async()=>{const hand=!hands.has(local.identity);await send({hand});hand?hands.add(local.identity):hands.delete(local.identity);draw()});
  button(q("#chat"),()=>{panel.hidden=!panel.hidden;q("#chat").textContent="Discussion";controls();if(!panel.hidden)q("input").focus()});
  q("form").onsubmit=async e=>{
    e.preventDefault();const input=q("input"),text=input.value.trim();if(!text)return;
    try{await send({text});message("Vous",text);input.value=""}catch{status.textContent="Message non envoyé."}
  };
  try{await room.connect(visio.url,visio.token);if(closed){await room.disconnect();return}status.textContent="";draw()}
  catch{leave();throw new Error("Connexion à la salle impossible. Votre pointage reste enregistré.")}
}
window.AfriVisio={open};
})();