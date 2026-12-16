// Interface des réunions internes. Aucun secret LiveKit dans le navigateur.
(function(){
"use strict";
let loading;
function sdk(){
  if(window.LivekitClient)return Promise.resolve(window.LivekitClient);
  if(!loading)loading=new Promise((resolve,reject)=>{
    const script=document.createElement("script");
    script.src="https://cdn.jsdelivr.net/npm/livekit-client@2.15.6/dist/livekit-client.umd.min.js";
    script.onload=()=>window.LivekitClient?resolve(window.LivekitClient):script.onerror();
    script.onerror=()=>{loading=null;script.remove();reject(new Error("Le module vidéo ne se charge pas. Vérifiez la connexion."))};
    document.head.append(script);
  });
  return loading;
}
async function open({meeting,visio,serverNow},account){
  if(!visio?.token)throw new Error("Visio indisponible. Le pointage a été conservé.");
  const {Room,RoomEvent:E,Track}=await sdk();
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
  </style>
  <main><header><img src="./logo.png" alt=""><b></b><strong></strong><button id="leave">Quitter</button></header>
  <section></section><aside hidden><div role="log"></div><form><input aria-label="Message" maxlength="500" required placeholder="Écrire au groupe"><button>Envoyer</button></form></aside>
  <output role="status">Connexion…</output><footer><button id="mic">Micro</button><button id="camera">Caméra</button><button id="share">Partager l’écran</button><button id="hand">Lever la main</button><button id="chat">Discussion</button><button id="sound" hidden>Activer le son</button></footer></main>`;
  const q=s=>root.querySelector(s), grid=q("section"),status=q("output"),panel=q("aside"),log=q('[role="log"]');
  q("strong").textContent=meeting.title;
  q("b").textContent=meeting.mode==="audio"?"AfriFlow Audio":"AfriFlow Visio";
  q("#camera").hidden=meeting.mode==="audio";
  q("#share").hidden=meeting.mode==="audio"||!navigator.mediaDevices?.getDisplayMedia;
  const hands=new Set(),deadline=performance.now()+meeting.start*1+meeting.dur*60000-serverNow;
  let closed=false;
  function leave(){
    if(closed)return;
    closed=true;clearInterval(timer);window.removeEventListener("pagehide",leave);
    room.disconnect();dialog.close();dialog.remove();
  }
  const timer=setInterval(()=>{
    if(performance.now()>deadline||String(window.loggedUserEmail||"").toLowerCase()!==account)leave();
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
          tile.append(document.createElement("div"));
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
  room.on(E.DataReceived,(bytes,p,kind,topic)=>{
    if(!p||topic!=="af-visio"||bytes.length>4096)return;
    try{
      const data=JSON.parse(new TextDecoder().decode(bytes));
      if(typeof data.hand==="boolean"){data.hand?hands.add(p.identity):hands.delete(p.identity);draw()}
      else if(typeof data.text==="string")message(p.name||"Membre",data.text.slice(0,500));
    }catch{}
  });
  for(const event of [E.ParticipantConnected,E.ParticipantDisconnected,E.TrackSubscribed,E.TrackUnsubscribed,E.TrackMuted,E.TrackUnmuted,E.LocalTrackPublished,E.LocalTrackUnpublished,E.ActiveSpeakersChanged,E.Reconnected])room.on(event,draw);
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