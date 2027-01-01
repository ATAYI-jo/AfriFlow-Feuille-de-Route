(() => {
  const player=document.getElementById('afHomeLogoPlayer');
  const brand=player?.closest('.brand');
  const img=player?.querySelector('img');
  const sources=Array.from(player?.querySelectorAll('source')||[]);
  if(!brand||!img||sources.length!==2)return;
  const preference=matchMedia('(prefers-reduced-motion: reduce)');
  const compact=matchMedia('(max-width: 640px), (pointer: coarse)');
  let playing=false,timer=null,active=null,onLoad=null,onError=null;
  const stop=()=>{
    playing=false;active=null;clearTimeout(timer);timer=null;
    if(onLoad)img.removeEventListener('load',onLoad);if(onError)img.removeEventListener('error',onError);onLoad=onError=null;
    sources.forEach(source=>{source.media='not all';});
    player.removeAttribute('data-playing');
    player.setAttribute('aria-label','Logo AfriFlow : lancer l’animation');
  };
  const begin=()=>{
    if(playing){stop();return;} // Second click immediately restores SVG.
    const useHd=sources[0].dataset.afvHd==='1';
    active=useHd||compact.matches?sources[0]:sources[1];
    const duration=active===sources[0]&&!useHd?8833:11792;
    playing=true;player.setAttribute('data-playing','true');
    player.setAttribute('aria-label','Logo AfriFlow : arrêter l’animation');
    sources.forEach(source=>{source.media=source===active?'all':'not all';});
    // WebP assets loop; return to the original SVG after one complete cycle.
    const selected=()=>img.currentSrc&&active&&new URL(active.srcset,document.baseURI).href===img.currentSrc;
    const loaded=()=>{if(playing&&selected()){if(onLoad)img.removeEventListener('load',onLoad);onLoad=null;clearTimeout(timer);timer=setTimeout(stop,duration);}};
    onLoad=loaded;onError=()=>{if(playing)stop();};
    img.addEventListener('load',onLoad);img.addEventListener('error',onError);
    // Bounded fallback for a network failure or a missing load event.
    timer=setTimeout(()=>{if(playing)stop();},duration+15000);
    requestAnimationFrame(()=>{if(playing&&img.complete&&selected())loaded();});
  };
  const actionable='a,button,input,select,textarea,[contenteditable=true],[role=button]';
  brand.addEventListener('click',e=>{
    const control=e.target.closest?.(actionable);
    if(control&&control!==player)return;
    begin();
  });
  player.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();if(!e.repeat)begin();}});
  preference.addEventListener?.('change',stop);
  stop();
})();
