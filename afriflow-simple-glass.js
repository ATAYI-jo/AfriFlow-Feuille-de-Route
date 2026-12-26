/* AfriFlow Simple Liquid Glass 6.0.0. Only decorative public backgrounds are
 * sampled; no profile, messages, documents or other user DOM is captured. */
(() => {
  "use strict";
  const media = ['(prefers-reduced-motion: reduce)','(prefers-reduced-transparency: reduce)','(forced-colors: active)','(prefers-contrast: more)'].map(q => matchMedia(q));
  const surfaces=new Map(), slowViews=new Set();
  let epoch=0,lastChange=0,lastView='';
  let source, loader, timer, busy=false, suspended=false, frameCheck=false, slow=0, lastTheme='', retries=0, lastSize='', patternImage;
  const selector='nav.afm-customer-dock,.afm-head,.afm-searchform,.afm-quote-trigger,#side,#side .side-h,#menuBtn,#afHomeTheme,#afHomeUrgent,#afPwaInstallBtn,#viewHost .toolbar';
  function ready(){
    const intro=document.querySelector('#intro:not(.out)');
    if(intro && !document.documentElement.matches('.no-intro,.af-intro-finished')){
      const s=getComputedStyle(intro),r=intro.getBoundingClientRect();
      if(s.display!=='none'&&s.visibility!=='hidden'&&Number(s.opacity)>0&&r.width>0&&r.height>0)return false;
    }
    return true;
  }
  function viewKey(){return document.body.classList.contains('af-market-mode')?'market':document.querySelector('#side.on')?'menu':visible(document.querySelector('#viewHost .toolbar'))?'workspace':'home';}
  function changed(){epoch++;lastChange=performance.now();slow=0;}
  function allowed(){
    return !suspended&&!slowViews.has(viewKey())&&!document.hidden&&!media.some(m=>m.matches)&&!navigator.connection?.saveData&&navigator.deviceMemory!==1&&new URLSearchParams(location.search).get('glass')!=='css';
  }
  function visible(el){
    if(!el||!el.isConnected||el.closest('[hidden],[aria-hidden="true"]'))return false;
    const r=el.getBoundingClientRect(),s=getComputedStyle(el);
    return s.display!=='none'&&s.visibility==='visible'&&Number(s.opacity)>0&&r.width>=30&&r.height>=30&&r.width*r.height<=480000&&r.right>0&&r.left<innerWidth&&r.bottom>0&&r.top<innerHeight;
  }
  function candidates(){
    const market=document.body.classList.contains('af-market-mode');
    const side=document.querySelector('#side.on');
    const main=market
      ?[...document.querySelectorAll('nav.afm-customer-dock,.afm-head')].filter(visible)
      :[side,side?.querySelector('.side-h'),document.querySelector('#viewHost .toolbar'),document.querySelector('#afHomeTheme')].filter(visible).slice(0,side?1:2);
    const buttons=market
      ?[...document.querySelectorAll('.afm-searchform,.afm-quote-trigger')].filter(visible)
      :[document.querySelector('#menuBtn'),document.querySelector('#afHomeUrgent'),document.querySelector('#afPwaInstallBtn')].filter(visible);
    // Keep at most three visible optical surfaces, no nested lenses.
    const all=[];
    for(const el of [...main,...buttons])if(!all.some(other=>other.contains(el)||el.contains(other)))all.push(el);
    return all.slice(0,3);
  }
  function theme(){
    const market=document.body.classList.contains('af-market-mode');
    const explicit=document.documentElement.dataset.theme;
    const dark=market?!!document.querySelector('#market-view .afm-night')||explicit==='dark':explicit==='dark'||(explicit!=='light'&&(document.body.matches('.dark,.af-night,.afv-night')||matchMedia('(prefers-color-scheme:dark)').matches));
    return (market?'market':'home')+(dark?'-dark':'-light');
  }
  // A local canvas is a direct WebGL source, avoiding HTML capture and expensive
  // serialization of the live document. Its pixels are exclusively public decor.
  function paintSource(){
    if(!source)return;
    const w=Math.min(1600,Math.max(1,innerWidth)),h=Math.min(1200,Math.max(1,innerHeight));
    source.width=w;source.height=h;
    const ctx=source.getContext('2d'),dark=lastTheme.endsWith('-dark');
    if(!ctx)return;
    if(lastTheme.startsWith('market')){
      ctx.fillStyle=dark?'#294438':'#e6d5aa';ctx.fillRect(0,0,w,h);
      if(patternImage?.complete&&patternImage.naturalWidth){
        const tile=document.createElement('canvas');tile.width=220;tile.height=Math.max(1,Math.round(220*patternImage.naturalHeight/patternImage.naturalWidth));
        const tc=tile.getContext('2d');tc.drawImage(patternImage,0,0,tile.width,tile.height);
        const pattern=ctx.createPattern(tile,'repeat');if(pattern&&typeof pattern.setTransform==='function'&&typeof DOMMatrix==='function')pattern.setTransform(new DOMMatrix().translate((w-220)/2,0));ctx.fillStyle=pattern;ctx.fillRect(0,0,w,h);
      }
      ctx.fillStyle=dark?'#183b2c88':'#f9f0dd26';ctx.fillRect(0,0,w,h);
    }else{
      const decor=document.querySelector('#afBg');
      const style=decor?getComputedStyle(decor):null;
      const top=style?.getPropertyValue('--aT').trim()||(dark?'#183a3d':'#78b6d2');
      const bottom=style?.getPropertyValue('--aB').trim()||(dark?'#45615b':'#d8ece6');
      const g=ctx.createLinearGradient(0,0,0,h);g.addColorStop(0,top);g.addColorStop(.64,bottom);g.addColorStop(1,dark?'#16352d':'#4b8c5c');
      ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
      for(let j=0;j<2;j++){ctx.beginPath();ctx.moveTo(0,h);for(let x=0;x<=w+45;x+=45){ctx.lineTo(x,h*(.45+j*.13)+Math.sin(x/w*Math.PI*4+j)*h*.06);}ctx.lineTo(w,h);ctx.fillStyle=dark?(j?'#213c36':'#425b66'):(j?'#5e9271':'#9abebe');ctx.fill();}
      if(dark){ctx.fillStyle='#15362945';ctx.fillRect(0,0,w,h);}
    }
    for(const {lens} of surfaces.values())lens.refreshBackdrop?.().catch(()=>{});
  }
  function ensureSource(){
    if(!source){
      source=document.createElement('canvas');source.id='af-simple-source';source.setAttribute('aria-hidden','true');
      document.body.prepend(source);
    }
    if(!patternImage){patternImage=new Image();patternImage.onload=()=>{if(lastTheme.startsWith('market'))paintSource();};patternImage.src='./assets/storefront/pagne-010a02575755160a.webp';}
    const next=theme(),size=innerWidth+'x'+innerHeight;
    if(next!==lastTheme||size!==lastSize||!source.width){
      lastTheme=next;lastSize=size;source.dataset.scene=next;paintSource();
    }
  }
  function remove(el){
    const h=surfaces.get(el);
    if(h){h.observer.disconnect();clearTimeout(h.timeout);h.lens.remove();surfaces.delete(el);changed();}
    el.removeAttribute('data-af-simple-active');el.removeAttribute('data-af-simple-position');el.removeAttribute('data-af-simple-host');el.removeAttribute('data-af-simple-kind');
  }
  function clear(){
    for(const el of [...surfaces.keys()])remove(el);
    source?.remove();source=undefined;lastTheme='';lastSize='';
  }
  function add(el){
    const s=getComputedStyle(el),r=el.getBoundingClientRect(),large=r.height>220,compact=r.width<130&&r.height<80;
    el.setAttribute('data-af-simple-kind',large?'panel':compact?'compact':'bar');
    const lens=document.createElement('liquid-glass');
    lens.className='af-simple-lens';lens.setAttribute('aria-hidden','true');lens.setAttribute('role','presentation');
    const radius=parseFloat(s.borderTopLeftRadius)||Math.min(24,r.height/2);
    const attrs={renderer:'webgl','backdrop-selector':'#af-simple-source','lens-profile':'player',radius:String(Math.max(8,Math.min(radius,48))),
      strength:large?'.07':compact?'.22':'.14',scale:large?'40':compact?'90':'62',dispersion:'1',blur:large?'2.2':'1.6',frost:'.02',saturation:'116','max-scale':compact?'1.5':'1',reveal:'immediate'};
    for(const [k,v] of Object.entries(attrs))lens.setAttribute(k,v);
    if(s.position==='static')el.setAttribute('data-af-simple-position','');
    el.setAttribute('data-af-simple-host','');
    const apply=()=>{
      if(!el.isConnected)return;
      if(lens.dataset.glassStrategy==='webgl'||lens.dataset.glassStrategy==='svg'){
        if(!el.hasAttribute('data-af-simple-active')){el.setAttribute('data-af-simple-active','');changed();setTimeout(checkFrames,4000);}
      }else el.removeAttribute('data-af-simple-active');
    };
    const observer=new MutationObserver(apply);observer.observe(lens,{attributes:true,attributeFilter:['data-glass-strategy']});
    const timeout=setTimeout(()=>{if(!el.hasAttribute('data-af-simple-active'))remove(el);},16000);
    surfaces.set(el,{lens,observer,timeout});changed();el.prepend(lens);apply();
  }
  function checkFrames(){
    if(frameCheck||!surfaces.size||!allowed()||!document.querySelector('[data-af-simple-active]'))return;
    if(performance.now()-lastChange<3500)return;
    frameCheck=true;
    const sampledEpoch=epoch,key=viewKey();
    let start=0,n=0;
    function tick(t){
      // Never blame the renderer for view switches or startup work.
      if(!allowed()||!surfaces.size||epoch!==sampledEpoch||viewKey()!==key){frameCheck=false;return;}
      if(!start)start=t;else n++;
      if(t-start<1200){requestAnimationFrame(tick);return;}
      frameCheck=false;
      if(n*1000/(t-start)<15){slow++;if(slow>=2){slowViews.add(key);clear();document.documentElement.dataset.afSimpleStatus='v4-slow';return;}setTimeout(checkFrames,650);}
      else slow=0;
    }
    requestAnimationFrame(tick);
  }
  function schedule(){if(timer)return;timer=setTimeout(()=>{timer=undefined;refresh();},200);}
  async function refresh(){
    if(busy){schedule();return;}
    const key=viewKey();if(key!==lastView){lastView=key;changed();}
    if(!allowed()){clear();return;}
    if(!ready()){if(++retries<60)schedule();return;}
    const wanted=candidates();
    if(!wanted.length){clear();return;}
    busy=true;
    try{
      if(!loader){
        if(!window.WebGLRenderingContext&&!window.WebGL2RenderingContext){suspended=true;document.documentElement.dataset.afSimpleStatus='v4-unsupported';return;}
        loader=import('./vendor/simple-liquid-glass/web-component.esm.js');
      }
      await loader;
      if(!allowed()||!ready())return;
      ensureSource();
      for(const el of [...surfaces.keys()])if(!wanted.includes(el)||!surfaces.get(el).lens.isConnected)remove(el);
      for(const el of wanted)if(visible(el)&&!surfaces.has(el))add(el);
      document.documentElement.dataset.afSimpleStatus='ready';
      setTimeout(checkFrames,4000);
    }catch{clear();suspended=true;document.documentElement.dataset.afSimpleStatus='v4-error';}
    finally{busy=false;}
  }
  function start(){
    new MutationObserver(records=>{
      if(records.some(r=>r.type==='attributes'&&([document.body,document.documentElement].includes(r.target)||r.target.matches?.(selector)||['intro','view-home','viewHost','market-view'].includes(r.target.id))||
        r.type==='childList'&&[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&!n.matches?.('liquid-glass,#af-simple-source')&&(n.matches?.(selector)||n.querySelector?.(selector)))))schedule();
    }).observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['class','hidden','aria-expanded','data-theme']});
    media.forEach(m=>m.addEventListener('change',schedule));
    addEventListener('resize',schedule,{passive:true});addEventListener('scroll',checkFrames,{passive:true});
    document.addEventListener('visibilitychange',schedule);window.addEventListener('afriflow:startup-ready',schedule);
    document.querySelector('#intro')?.addEventListener('transitionend',schedule);schedule();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
