'use strict';
const byId=id=>document.getElementById(id);
const api=window.AfriSharePicker;
const sources=byId('sources'), share=byId('share'), selection=byId('selection');
const icons={
 screen:'<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M12 17v4M8 21h8"/>',
 window:'<rect x="5" y="5" width="16" height="15" rx="2"/><path d="M5 10h16M9 7.5h.01M12 7.5h.01"/>',
 check:'<path d="m5 12 4 4 10-10"/>'
};
function icon(kind){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');for(const [k,v] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))svg.setAttribute(k,v);svg.innerHTML=icons[kind];return svg;}
let revision=0, selected=null, kind='screen', pending=false;
function cancel(){api.cancel();}
byId('cancel').onclick=cancel;byId('close').onclick=cancel;
document.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();cancel();}});
function renderSelection(){
 share.disabled=!selected||pending;
 selection.textContent=selected?'Sélection : '+selected.name:'Aucune source sélectionnée';
 for(const item of sources.querySelectorAll('button.source')) item.setAttribute('aria-pressed',String(item.dataset.source===selected?.id));
}
function choose(item){if(pending)return;selected=item;renderSelection();}
function card(item,index){
 const b=document.createElement('button');b.type='button';b.className='source';b.dataset.source=item.id;b.setAttribute('aria-pressed','false');
 const picture=document.createElement('span');picture.className='source-graphic';picture.append(icon(kind));
 const body=document.createElement('span');body.className='source-copy';const name=document.createElement('strong');name.textContent=item.name;name.title=item.name;
 const type=document.createElement('small');type.textContent=kind==='screen'?'Écran '+(index+1):'Fenêtre d’application';
 body.append(name,type);const check=document.createElement('span');check.className='source-check';check.append(icon('check'));b.append(picture,body,check);b.onclick=()=>choose(item);return b;
}
function empty(text){const p=document.createElement('p');p.className='empty';p.textContent=text;sources.replaceChildren(p);}
async function load(next){
 const run=++revision;kind=next;selected=null;pending=true;renderSelection();
 byId('screen').setAttribute('aria-pressed',String(kind==='screen'));byId('window').setAttribute('aria-pressed',String(kind==='window'));byId('source-title').textContent=kind==='screen'?'Écrans disponibles':'Fenêtres disponibles';byId('source-count').textContent='Chargement…';empty('Recherche des sources…');
 try{
  const result=await api.list(kind);if(run!==revision)return;
  const items=Array.isArray(result)?result:[];sources.replaceChildren(...items.map(card));
  byId('source-count').textContent=items.length+' source'+(items.length!==1?'s':'');if(!items.length)empty('Aucune source disponible. Choisis l’autre onglet ou annule.');
 }catch{if(run!==revision)return;byId('source-count').textContent='Indisponible';empty('Impossible de charger les sources. Choisis à nouveau un onglet.');}
 finally{if(run===revision){pending=false;renderSelection();}}
}
byId('screen').onclick=()=>load('screen');byId('window').onclick=()=>load('window');
share.onclick=async()=>{if(!selected||pending)return;pending=true;renderSelection();try{const ok=await api.choose(kind,selected.id);if(!ok){pending=false;selected=null;renderSelection();load(kind);}}catch{pending=false;selected=null;renderSelection();empty('La source n’est plus disponible. Choisis à nouveau un onglet.');}};
load('screen');
