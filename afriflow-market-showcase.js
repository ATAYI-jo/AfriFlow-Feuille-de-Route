/* AfriFlow market showcase: independent from catalogue and payments. */
(function(){
"use strict";
const roots=".afm-sourcing, .afm-public-shell", title=".afm-market-intro h1, .afm-market-intro h2";
const media=matchMedia("(prefers-reduced-motion: reduce)");
const phases=["slogan","logo","product"], times=[4000,1900,3100];
const instances=new Map();
let userPaused=false, scheduled=false, nextProduct=0;
function node(tag, name){ const n=document.createElement(tag); if(name)n.className=name; return n; }
function cards(root) {
 const result=[], seen=new Set();
 root.querySelectorAll(".afm-grid > .afm-card").forEach(card=>{
  if(card.hidden||card.getClientRects().length===0)return;
  const name=card.querySelector("h3")?.textContent.trim();
  const img=card.querySelector(".afm-img img.afm-photo, .afm-img > img, .afm-img picture img");
  const src=img?.currentSrc||img?.getAttribute("src");
  if(!name||!src||/\/logo\.svg(?:\?|$)/i.test(src)||seen.has(name))return;
  seen.add(name);result.push({name,src});
 });
 return result;
}
function mount(root,heading){
 const parent=heading.parentNode;
 const wrap=node("div","afm-showcase-heading"); wrap.dataset.phase="slogan";
 heading.before(wrap); wrap.append(heading);
 const overlay=node("div","afm-showcase-overlay");overlay.setAttribute("aria-hidden","true");wrap.append(overlay);
 const logo=node("img","afm-showcase-logo");logo.src="./logo.svg?v=2";logo.alt="";logo.hidden=true;overlay.append(logo);
 const product=node("div","afm-showcase-product");product.hidden=true;
 const photo=node("img","");photo.alt="";photo.decoding="async";const caption=node("span","");
 product.append(photo,caption);overlay.append(product);
 const button=node("button","afm-showcase-toggle");button.type="button";parent.append(button);
 let timer=0, step=0, inView=true;
 const state={heading,refresh,dispose,labels};
 function labels(){
  const en=(root.lang||document.documentElement.lang).toLowerCase().startsWith("en");
  button.hidden=media.matches;
  button.textContent=userPaused?(en?"Resume":"Reprendre"):"Pause";
  button.setAttribute("aria-label",userPaused?(en?"Resume the banner animation":"Reprendre l’animation du bandeau"):(en?"Pause the banner animation":"Mettre l’animation du bandeau en pause"));
 }
 function draw(phase){
  if(phase==="product"){
   const products=cards(root);
   if(!products.length){phase="slogan";}else{
    const selected=products[nextProduct++%products.length];
    photo.src=selected.src;caption.textContent=selected.name;
   }
  }
  wrap.dataset.phase=phase;logo.hidden=phase!=="logo";product.hidden=phase!=="product";
 }
 function tick(){
  if(!heading.isConnected||media.matches||userPaused||!inView||document.hidden){refresh();return;}
  step=(step+1)%phases.length;draw(phases[step]);timer=setTimeout(tick,times[step]);
 }
 function refresh(){
  clearTimeout(timer);step=0;labels();draw("slogan");
  if(!media.matches&&!userPaused&&inView&&!document.hidden)timer=setTimeout(tick,times[0]);
 }
 button.addEventListener("click",()=>{userPaused=!userPaused;instances.forEach(i=>i.refresh());});
 photo.addEventListener("error",()=>{if(wrap.dataset.phase==="product")draw("slogan");});
 const observer=typeof IntersectionObserver==="function"?new IntersectionObserver(es=>{
  const v=es[0].isIntersecting;if(inView!==v){inView=v;refresh();}
 }):null;
 if(observer)observer.observe(wrap);
 function dispose(){
  clearTimeout(timer);observer?.disconnect();
  if(heading.isConnected){wrap.before(heading);wrap.remove();button.remove();}
 }
 refresh();return state;
}
function scan(){
 scheduled=false;
 for(const [root,i] of instances){
  if(!root.isConnected||!i.heading.isConnected){i.dispose();instances.delete(root);}
 }
 document.querySelectorAll(roots).forEach(root=>{
  if(instances.has(root))return;
  const h=root.querySelector(title);if(h)instances.set(root,mount(root,h));
 });
}
new MutationObserver(records=>{
 if(scheduled||!records.some(r=>Array.from(r.addedNodes).concat(Array.from(r.removedNodes)).some(n=>n.nodeType===1&&(n.matches(roots)||n.matches(".afm-market-intro")||n.querySelector(roots+", .afm-market-intro")))))return;
 scheduled=true;requestAnimationFrame(scan);
}).observe(document.body,{childList:true,subtree:true});
document.addEventListener("visibilitychange",()=>instances.forEach(i=>i.refresh()));
if(typeof media.addEventListener==="function")media.addEventListener("change",()=>instances.forEach(i=>i.refresh()));
document.addEventListener("click",e=>{if(e.target instanceof Element&&e.target.closest("[data-afm-lang]"))setTimeout(()=>instances.forEach(i=>i.labels()),0);});
scan();
})();
