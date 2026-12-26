/* Glass-HQ 0.1.2, local synthetic-scene edition. No live DOM capture. */
(() => {
  "use strict";
  const media = ['(prefers-reduced-motion: reduce)','(prefers-reduced-transparency: reduce)','(forced-colors: active)','(prefers-contrast: more)'].map(q => matchMedia(q));
  const surfaces = new Map(), frozen = new Map();
  let api, currentAppearance, timer, busy=false, disabled=false, samples=0, sampling=false;
  const introVisible=()=>{const el=document.querySelector("#intro:not(.out)");if(!el||document.documentElement.matches(".no-intro,.af-intro-finished"))return false;const s=getComputedStyle(el),r=el.getBoundingClientRect();return s.display!=="none"&&s.visibility!=="hidden"&&Number(s.opacity)>0&&r.width>0&&r.height>0;};
  const startupBusy=()=>document.documentElement.classList.contains("af-startup-pending")||introVisible();
  const cssFallback = () => media.some(m=>m.matches)||document.hidden||startupBusy()||navigator.connection?.saveData||navigator.deviceMemory<2||new URLSearchParams(location.search).get("glass")==="css";
  function visible(el) {
    if (!el || !el.isConnected || el.closest('[hidden],[aria-hidden="true"]')) return false;
    const r=el.getBoundingClientRect(), c=getComputedStyle(el);
    return c.visibility==="visible" && c.display!=="none" && +c.opacity>0 && r.width>=34 && r.height>=32 &&
      r.right>0&&r.left<innerWidth&&r.bottom>0&&r.top<innerHeight && r.width*r.height<=230000;
  }
  function candidates() {
    const menu=document.querySelector('#side.on, #side.open, #side[aria-expanded="true"]');
    const dock=[...document.querySelectorAll('nav.afm-customer-dock')].find(visible);
    // One expensive surface at a time; a visible small button is permitted alongside.
    const main=[menu,menu?.querySelector(".side-h"),dock,document.querySelector(".afm-head"),document.querySelector("#viewHost .toolbar"),document.querySelector("#afHomeTheme"),document.querySelector("#afHomeUrgent")].find(visible);
    const button=[document.querySelector('#menuBtn'),document.querySelector('#afHomeUrgent'),document.querySelector('#afPwaInstallBtn'),document.querySelector('.afm-searchform button'),document.querySelector('.afm-quote-trigger')].find(e=>visible(e)&&!main?.contains(e));
    return [main,button].filter(Boolean);
  }
  const opts = el => ({radius:Math.max(12,parseFloat(getComputedStyle(el).borderTopLeftRadius)||22),material:"clear",
    appearance:document.body.matches('.dark,.af-night,.afv-night')||el.closest('.afm-night')||document.documentElement.dataset.theme==="dark"?"dark":"light",interactive:false,tint:"rgba(245,250,232,.12)"});
  function clear(el) {let h=surfaces.get(el); if(h){try{h.remove();}catch{}surfaces.delete(el);}el.removeAttribute('data-af-glass-hq');}
  function stop() {for(const el of surfaces.keys())clear(el);}
  function clearFrozen(el){const f=frozen.get(el);if(!f)return;f.layer.remove();el.removeAttribute('data-af-glass-hq');el.removeAttribute('data-lg-surface');el.removeAttribute('data-lg-tone');frozen.delete(el);}
  function freezeSurfaces(){
    for(const el of [...surfaces.keys()]){
      const layer=el.querySelector(':scope > [data-lg-layer]'),canvas=layer?.querySelector('canvas'),rect=el.getBoundingClientRect();
      if(!canvas||canvas.hidden||canvas.width<2||canvas.height<2){clear(el);continue;}
      try{
        const clone=layer.cloneNode(true),copy=clone.querySelector('canvas');
        copy.width=canvas.width;copy.height=canvas.height;
        copy.getContext('2d').drawImage(canvas,0,0);
        const tone=el.getAttribute('data-lg-tone');
        clear(el);el.prepend(clone);el.setAttribute('data-lg-surface','');
        if(tone)el.setAttribute('data-lg-tone',tone);
        el.setAttribute('data-af-glass-hq','static');
        frozen.set(el,{layer:clone,w:rect.width,h:rect.height,appearance:opts(el).appearance});
      }catch{clear(el);}
    }
  }
  function guardPerformance() {
    if(sampling||!surfaces.size||disabled)return;
    sampling=true;
    let last=0,start=0,n=0;
    function frame(t){
      if(!surfaces.size||document.hidden){sampling=false;return;}
      if(!start)start=t;else n++;
      last=t;
      if(t-start<1000){requestAnimationFrame(frame);return;}
      sampling=false;
      const fps=n*1000/(last-start);
      if(fps<15){samples++;if(samples>=2){disabled=true;freezeSurfaces();document.documentElement.dataset.afGlassHqFallback=frozen.size?"static-slow":"slow";return;}setTimeout(guardPerformance,250);}
      else samples=0;
    }
    requestAnimationFrame(frame);
  }
  async function refresh() {
    if (busy) {schedule();return;}
    if(document.hidden){stop();return;}
    if(cssFallback()){stop();for(const el of frozen.keys())clearFrozen(el);if(!disabled&&startupBusy()&&!document.hidden) schedule();return;}
    if(disabled){for(const [el,f] of frozen){const r=el.getBoundingClientRect();if(!visible(el)||!f.layer.isConnected||Math.abs(r.width-f.w)>2||Math.abs(r.height-f.h)>2||opts(el).appearance!==f.appearance)clearFrozen(el);}return;}
    const wanted=candidates();
    for(const el of surfaces.keys())if(!wanted.includes(el)||!el.querySelector('canvas[data-lg-ignore], [data-lg-ignore] canvas'))clear(el);
    if (!wanted.length)return;
    busy=true;
    try {
      if(!api){
        if(!window.OffscreenCanvas||!window.WebGL2RenderingContext){disabled=true;document.documentElement.dataset.afGlassHqFallback="unsupported";return;}
        const gl=document.createElement('canvas').getContext('webgl2');
        if(!gl){disabled=true;document.documentElement.dataset.afGlassHqFallback="unsupported";return;}
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        // Let the actual rendered frame rate decide, not the startup animation.
        if(cssFallback())return;
        api=await import('./vendor/glass-hq/index.js');
      }
      if(disabled||cssFallback())return;
      const appearance=opts(wanted[0]).appearance;
      if(currentAppearance!==appearance){currentAppearance=appearance;api.setGlassBackdrop(appearance==="dark"?"#173228":"#ecf4e3");for(const [el,h] of surfaces)h.update(opts(el));}
      const toRender=surfaces.size?wanted:wanted.slice(0,1);
      for(const el of toRender) if(visible(el)&&!surfaces.has(el)) surfaces.set(el,api.glass(el,opts(el)));
      if(!surfaces.size)return;
      const rendered=await Promise.race([api.glassDrawn().then(()=>true),new Promise(r=>setTimeout(()=>r(false),12000))]);
      if(!rendered){disabled=true;stop();document.documentElement.dataset.afGlassHqFallback="render";return;}
      for(const el of surfaces.keys())el.setAttribute('data-af-glass-hq','');
      delete document.documentElement.dataset.afGlassHqFallback;
      guardPerformance();
      if(wanted.some(el=>!surfaces.has(el))) schedule();
    }catch{disabled=true;stop();document.documentElement.dataset.afGlassHqFallback="error";}
    finally{busy=false;}
  }
  function schedule(){if(timer)return;timer=setTimeout(()=>{timer=undefined;refresh();},450);}
  function start(){
    new MutationObserver(records=>{if(records.some(r=>r.type==='childList'&&[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&!n.hasAttribute('data-lg-ignore')&&(n.matches?.('nav.afm-customer-dock,.afm-head,.afm-searchform,.afm-quote-trigger,#side,#menuBtn,.toolbar,#afHomeTheme,#afHomeUrgent,#afPwaInstallBtn,.af-home-tools')||n.querySelector?.('nav.afm-customer-dock,.afm-head,.afm-searchform,.afm-quote-trigger,#side,#menuBtn,.toolbar,#afHomeTheme,#afHomeUrgent,#afPwaInstallBtn,.af-home-tools')))||r.type==='attributes'&&['side','menuBtn','market-view','viewHost','view-home','intro','afHomeTheme','afHomeUrgent','afPwaInstallBtn'].includes(r.target.id)||r.type==='attributes'&&[document.body,document.documentElement].includes(r.target)))schedule();}).observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['class','hidden','aria-expanded','data-theme']});
    media.forEach(m=>m.addEventListener('change',schedule));
    const intro=document.querySelector('#intro');intro?.addEventListener('transitionend',schedule);intro?.addEventListener('animationend',schedule);addEventListener('load',schedule,{once:true});
    addEventListener('resize',schedule,{passive:true});addEventListener('scroll',guardPerformance,{passive:true});document.addEventListener('visibilitychange',schedule);window.addEventListener("afriflow:startup-ready",schedule);
    schedule();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
