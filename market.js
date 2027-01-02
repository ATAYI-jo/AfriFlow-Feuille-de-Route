(function () {
  'use strict';
  var promptEvent = null;
  var area = document.getElementById('afPwaInstallArea');
  var button = document.getElementById('afPwaInstallBtn');
  var help = document.getElementById('afPwaHelp');
  var helpText = document.getElementById('afPwaHelpText');
  var close = document.getElementById('afPwaHelpClose');
  var installOptions = document.getElementById('afMarketInstallOptions');
  var installLead = document.getElementById('afMarketInstallLead');
  var installBrowser = document.getElementById('afMarketInstallBrowser');
  var installAndroid = document.getElementById('afMarketInstallAndroid');
  var installWindows = document.getElementById('afMarketInstallWindows');
  var installIos = document.getElementById('afMarketInstallIos');
  var installStatus = document.getElementById('afMarketInstallStatus');
  var marketTrigger = null;
  var returnFocus = null;
  var english = false;
  var releaseState = 'loading';
  if (!area || !button || !help || !helpText || !close) return;
  function isStandalone() {
    return window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true ||
      typeof window.AfriFlowNative?.openTeams === 'function' ||
      typeof window.AfriFlowAndroid?.postMessage === 'function' ||
      /AfriFlow/i.test(navigator.userAgent || '');
  }
  function available() { return !isStandalone(); }
  window.AfriFlowInstall = {available: available};
  function updateVisibility() {
    // Hide the invitation only in the app, not in an ordinary browser tab.
    area.hidden = !available();
    document.querySelectorAll('[data-af-market-install]').forEach(function (trigger) {
      trigger.hidden = area.hidden;
    });
    installBrowser.hidden = !promptEvent;
    if (area.hidden) {
      var panel = document.getElementById('afDownloadPanel');
      if (panel) panel.hidden = true;
      button.setAttribute('aria-expanded', 'false');
    }
  }
  function finishDialog(restore) {
    var focusTarget = returnFocus;
    help.hidden = true;
    marketTrigger = null;
    returnFocus = null;
    if (restore && focusTarget && focusTarget.isConnected && !focusTarget.hidden) focusTarget.focus();
  }
  function copyDownload(source, target) {
    target.hidden = source.hidden;
    if (source.href && !source.hidden) target.href = source.href;
    else target.removeAttribute('href');
  }
  function marketText(fr, en) { return english ? en : fr; }
  function refreshMarketOptions() {
    copyDownload(androidLink, installAndroid);
    copyDownload(windowsLink, installWindows);
    installBrowser.hidden = !promptEvent;
    installStatus.textContent = releaseState === 'loading'
      ? marketText('Recherche des versions disponibles…', 'Checking available releases…')
      : releaseState === 'available'
      ? marketText('Android et Windows : versions de test, connexion Internet nécessaire.', 'Android and Windows: test versions require internet access.')
      : marketText('Les fichiers Android et Windows ne sont pas disponibles pour le moment.', 'Android and Windows downloads are currently unavailable.');
  }
  function showMarketIos() {
    var expanded = installIos.getAttribute('aria-expanded') === 'true';
    installIos.setAttribute('aria-expanded', String(!expanded));
    helpText.hidden = expanded;
    helpText.innerHTML = marketText(
      '<p>Dans <strong>Safari</strong>, touche <strong>Partager</strong>, puis <strong>Sur l’écran d’accueil</strong>. Active <strong>Ouvrir comme app web</strong> si proposé, puis touche <strong>Ajouter</strong>.</p>',
      '<p>In <strong>Safari</strong>, tap <strong>Share</strong>, then <strong>Add to Home Screen</strong>. Turn on <strong>Open as Web App</strong> if offered, then tap <strong>Add</strong>.</p>');
    if (!expanded) helpText.scrollIntoView({block:'nearest'});
  }
  function openMarketDialog(trigger) {
    if (!available()) return;
    english = trigger.lang === 'en';
    marketTrigger = returnFocus = trigger;
    help.lang = english ? 'en' : 'fr';
    document.getElementById('afPwaHelpTitle').textContent = marketText('Installer AfriFlow','Install AfriFlow');
    close.setAttribute('aria-label',marketText('Fermer la fenêtre','Close dialog'));
    installLead.textContent = marketText('Choisis ton appareil.','Choose your device.');
    installBrowser.textContent = marketText('Installer dans ce navigateur','Install in this browser');
    installIos.textContent = marketText('iPhone / iPad (Safari)','iPhone / iPad (Safari)');
    installIos.setAttribute('aria-expanded','false');
    helpText.hidden = true;
    installOptions.hidden = false;
    refreshMarketOptions();
    help.hidden = false;
    close.focus();
  }
  function openHelp() {
    marketTrigger = null;
    returnFocus = iosButton;
    help.lang = 'fr';
    close.setAttribute('aria-label','Fermer les instructions');
    document.getElementById('afPwaHelpTitle').textContent = 'Installer AfriFlow';
    installOptions.hidden = true;
    helpText.hidden = false;
    var ua = navigator.userAgent || '';
    var ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    var safari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
    if (ios) {
      helpText.innerHTML = safari
        ? '<p>Sur iPhone ou iPad, l’installation se fait depuis Safari :</p><ol><li>Appuyez sur <strong>Partager</strong> (carré avec flèche vers le haut).</li><li>Choisissez <strong>Sur l’écran d’accueil</strong>.</li><li>Activez <strong>Ouvrir comme app web</strong> si proposé, puis appuyez sur <strong>Ajouter</strong>.</li></ol>'
        : '<p>Sur iPhone ou iPad, ouvrez cette page dans <strong>Safari</strong>, puis utilisez <strong>Partager → Sur l’écran d’accueil → Ajouter</strong>.</p>';
    } else {
      helpText.innerHTML = '<p>Ouvrez le menu du navigateur et choisissez <strong>Installer l’application</strong> ou <strong>Ajouter à l’écran d’accueil</strong>, si disponible.</p><p>Si cette option n’apparaît pas, l’installation n’est peut-être pas prise en charge dans ce navigateur.</p>';
    }
    help.hidden = false;
    close.focus();
  }
  window.addEventListener('beforeinstallprompt', function (event) {
    event.preventDefault();
    promptEvent = event;
    updateVisibility();
  });
  window.addEventListener('appinstalled', function () {
    promptEvent = null;
    finishDialog(true);
    updateVisibility();
  });
  var panel = document.getElementById('afDownloadPanel');
  var iosButton = document.getElementById('afDownloadIos');
  var androidLink = document.getElementById('afDownloadAndroid');
  var windowsLink = document.getElementById('afDownloadWindows');
  var status = document.getElementById('afDownloadStatus');
  button.addEventListener('click', function () {
    if (!available()) return;
    panel.hidden = !panel.hidden;
    button.setAttribute('aria-expanded', String(!panel.hidden));
  });
  iosButton.addEventListener('click', openHelp);
  installIos.addEventListener('click', showMarketIos);
  document.getElementById('market-view').addEventListener('click', function (event) {
    var trigger = event.target.closest('[data-af-market-install]');
    if (trigger) openMarketDialog(trigger);
  });
  installBrowser.addEventListener('click', async function () {
    if (!promptEvent) return;
    var request = promptEvent;
    promptEvent = null;
    installBrowser.hidden = true;
    try {
      await request.prompt();
      var choice = await request.userChoice;
      if (choice && choice.outcome === 'accepted') {
        finishDialog(true);
        updateVisibility();
      } else if (marketTrigger) close.focus();
    } catch (ignore) {
      if (marketTrigger) close.focus();
    }
  });
  // Only show download buttons when actual release assets exist.
  fetch('https://api.github.com/repos/ATAYI-jo/AfriFlow-Feuille-de-Route/releases/latest', {
    headers: { Accept: 'application/vnd.github+json' }
  }).then(function (response) {
    if (!response.ok) throw new Error('No published release');
    return response.json();
  }).then(function (release) {
    var assets = release.assets || [];
    function setAsset(link, name) {
      var asset = assets.find(function (a) { return a.name === name && a.size > 0; });
      var url = asset && typeof asset.browser_download_url === 'string' ? asset.browser_download_url : '';
      var releasePrefix = 'https://github.com/ATAYI-jo/AfriFlow-Feuille-de-Route/releases/download/';
      if (url.startsWith(releasePrefix) && url.endsWith('/' + name) && /^[^/?#]+$/.test(url.slice(releasePrefix.length, -(name.length + 1)))) {
        link.href = url;
        link.hidden = false;
        return true;
      }
      return false;
    }
    var a = setAsset(androidLink, 'AfriFloW-Android-test.apk');
    var w = setAsset(windowsLink, 'AfriFloW-Windows-Setup.exe');
    releaseState = (a || w) ? 'available' : 'unavailable';
    refreshMarketOptions();
    status.textContent = (a || w)
      ? 'Versions expérimentales : l’installation demande une confirmation. Certaines fonctions, notamment la connexion externe, peuvent ne pas fonctionner.'
      : 'Fichiers en cours de préparation : aucun téléchargement disponible pour le moment.';
  }).catch(function () {
    releaseState = 'unavailable';
    refreshMarketOptions();
    status.textContent = 'Les installateurs Android et Windows ne sont pas encore publiés. Réessayez plus tard.';
  });
  close.addEventListener('click', function () { finishDialog(true); });
  help.addEventListener('click', function (event) { if (event.target === help) finishDialog(true); });
  document.addEventListener('keydown', function (event) {
    if (help.hidden) return;
    if (event.key === 'Escape') { finishDialog(true); event.preventDefault(); return; }
    if (event.key !== 'Tab') return;
    var items = Array.from(help.querySelectorAll('button:not([disabled]),a[href]')).filter(function (item) {return item.getClientRects().length > 0;});
    if (!items.length) return;
    var first = items[0], last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) {event.preventDefault();last.focus();}
    else if (!event.shiftKey && document.activeElement === last) {event.preventDefault();first.focus();}
  });
  var mode = window.matchMedia('(display-mode: standalone)');
  if (mode.addEventListener) mode.addEventListener('change', updateVisibility);
  window.addEventListener('afriflow-update-ready', updateVisibility);
  updateVisibility();
}());;

/* AfriFlow Market — place de marché publique (mise en page inspirée d'Alibaba). */
(function () {
  "use strict";
  var DEF_TITLE = "AfriFlow – De l’Afrique vers le monde", HERO_KEY = "pub:markethero", HERO_LS = "afriflow_markethero_v1", EXT = ["jpg", "jpeg", "webp", "png"];
  // Optional storefront storage. Cart, explicit favourites, login and notification permissions stay separate.
  const privacy = (() => {
    const key='af_cookie_choices_v1', visits='af_store_visits_v1', ttl=180*86400000;
    const prefs=['af_market_lang','afriflow_market_currency'];
    const baseFlags=['preferences','statistics','recommendations'];
    const flags=[...baseFlags,'audience'];
    const metricsKey='af_shop_counts_v1';
    const ads={id:'',labels:{generate_lead:'',add_to_cart:'',begin_checkout:''}};
    const configured=/^AW-[0-9]{6,15}$/.test(ads.id);
    if(configured)flags.push('ads','remarketing');
    const memory=new Map();
    function read(){
      try{
        const v=JSON.parse(localStorage.getItem(key));
        if(v && Number.isFinite(v.until) && v.until>Date.now() && v.until<=Date.now()+ttl &&
           baseFlags.every(k=>typeof v[k]==='boolean')) return v;
      }catch(_){}
      return null;
    }
    let choice=read(), counted=false, host, root, dialog;
    const allowed=k=>!!choice && choice.until>Date.now() && choice[k]===true;
    let loaded=false, lastActive=0, activityTimer, expiryTimer;
    function tag(){(window.dataLayer=window.dataLayer||[]).push(arguments);}
    function syncAds(){
      if(!configured)return;
      const measure=allowed('ads'),personal=allowed('remarketing');
      const permit=measure||personal;
      if(!loaded&&!permit)return;
      const denied={analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'};
      if(!loaded)tag('consent','default',denied);
      tag('consent','update',permit?{...denied,ad_storage:'granted',ad_user_data:'granted',ad_personalization:personal?'granted':'denied'}:denied);
      if(!permit){
        for(const c of document.cookie.split(';')){
          const name=c.trim().split('=')[0];
          if(/^_gcl_[a-z0-9_]+$/i.test(name))document.cookie=name+'=; Max-Age=0; Path=/; Secure; SameSite=Lax';
        }
        return;
      }
      if(loaded)return;
      loaded=true;
      tag('js',new Date());
      tag('config',ads.id,{send_page_view:false,page_location:location.origin+'/',page_referrer:'',cookie_domain:'none'});
      const script=document.createElement('script');
      script.async=true;script.referrerPolicy='no-referrer';
      script.src='https://www.googletagmanager.com/gtag/js?id='+ads.id;
      document.head.append(script);
    }
    function counts(){
      try{const x=JSON.parse(localStorage.getItem(metricsKey));if(x?.until>Date.now()&&x.until<=Date.now()+30*86400000)return x;}catch(_){}
      return {until:Date.now()+30*86400000};
    }
    function track(event,amount=1){
      if(!document.body.classList.contains('af-market-mode')||!publicMode()||inCustomerPreview())return;
      if(allowed('audience')){
        try{
          const x=counts();
          x[event]=(Number(x[event])||0)+amount;
          if(event==='visit'){
            x.screen=innerWidth<768?'mobile':'large';
            x.origin=!document.referrer?'direct':new URL(document.referrer).origin===location.origin?'internal':'external';
          }
          localStorage.setItem(metricsKey,JSON.stringify(x));
        }catch(_){}
      }
      if(!configured||!loaded)return;
      const label=ads.labels[event];
      if(allowed('ads')&&label&&/^[a-zA-Z0-9_-]+$/.test(label))tag('event','conversion',{send_to:ads.id+'/'+label});
      if(allowed('remarketing')&&['view_item','add_to_cart','begin_checkout'].includes(event))tag('event',event,{send_to:ads.id});
    }
    let visited=false;
    function visit(){if(!visited&&allowed('audience')&&document.body.classList.contains('af-market-mode')&&publicMode()&&!inCustomerPreview()){visited=true;track('visit');}}
    function active(){if(allowed('audience'))lastActive=Date.now();}
    function reconcile(){
      syncAds();
      clearTimeout(expiryTimer);
      if(choice)expiryTimer=setTimeout(()=>{choice=read();reconcile();},Math.min(86400000,Math.max(1,choice.until-Date.now()+1)));
      if(!allowed('audience')){
        clearInterval(activityTimer);activityTimer=null;lastActive=0;visited=false;
        try{localStorage.removeItem(metricsKey);}catch(_){}
      }else if(!activityTimer){
        active();queueMicrotask(visit);
        activityTimer=setInterval(()=>{if(!document.hidden&&Date.now()-lastActive<30000)track('seconds',5);},5000);
      }
      try{
        if(!allowed('preferences'))prefs.forEach(k=>localStorage.removeItem(k));
        if(!allowed('statistics')){localStorage.removeItem(visits);counted=false;}
        else if(!counted){
          localStorage.setItem(visits,String((parseInt(localStorage.getItem(visits),10)||0)+1));
          counted=true;
        }
      }catch(_){}
    }
    function get(k,fallback){
      if(memory.has(k))return memory.get(k);
      try{if(!prefs.includes(k)||allowed('preferences'))return localStorage.getItem(k)||fallback;}catch(_){}
      return fallback;
    }
    function set(k,value){
      if(prefs.includes(k))memory.set(k,value);
      try{if(!prefs.includes(k)||allowed('preferences'))localStorage.setItem(k,value);}catch(_){}
    }
    const desktopMotion=matchMedia('(min-width: 769px) and (pointer: fine)');
    let frameJob,closeJob,responding=false,folding=false,entryAnimation=null;
    const sheets=['26beb0697af3d140','f4851313323fb2b2'].map(hash=>{
      const img=new Image();img.dataset.file='./assets/storefront/mamie-'+hash+'.webp';return img;
    });
    const moviePaths={"intro":"assets/storefront/mamie-bf0da77f96923e5b.webm","accept":"assets/storefront/mamie-20bb457275ff2016.webm","deny":"assets/storefront/mamie-b2c1c09ddb298a46.webm"};
    let movies,playing,refreshAfterClose=false;
    function stopMotion(){
      cancelAnimationFrame(frameJob);clearTimeout(closeJob);
      if(entryAnimation){entryAnimation.cancel();entryAnimation=null;}
      if(playing){
        playing.onended=playing.onerror=null;
        playing.pause();playing=null;
      }
    }
    function foldClose(){
      if(!dialog?.open||folding)return;
      if(!responding||matchMedia('(prefers-reduced-motion: reduce)').matches||!dialog.animate){dialog.close();return;}
      folding=true;stopMotion();
      const page=document.documentElement;page.classList.add('af-cookie-folding');
      const target=document.getElementById('afCookieShortcut'),r=dialog.getBoundingClientRect(),t=target?.getBoundingClientRect();
      if(!t?.width||!t.height||!r.width||!r.height){dialog.close();return;}
      const dx=t.left+t.width/2-(r.left+r.width/2),dy=t.top+t.height/2-(r.top+r.height/2),sx=t.width/r.width,sy=t.height/r.height;
      dialog.classList.add('af-cookie-folding');
      const animation=dialog.animate([
        {transform:'translate(0,0) scale(1)',opacity:1,borderRadius:getComputedStyle(dialog).borderRadius},
        {transform:`translate(${dx*.33}px,${dy*.33}px) scale(.65)`,opacity:.95,offset:.46,borderRadius:'35px'},
        {transform:`translate(${dx}px,${dy}px) scale(${sx},${sy})`,opacity:0,borderRadius:'50%'}
      ],{duration:570,easing:'cubic-bezier(.42,0,.2,1)',fill:'forwards'});
      animation.finished.catch(()=>{}).then(()=>{if(dialog.open)dialog.close();animation.cancel();});
      closeJob=setTimeout(()=>{if(dialog.open)dialog.close();animation.cancel();},850);
    }
    function motion(kind){
      stopMotion();
      const stage=root.getElementById('mamie'),canvas=stage.querySelector('canvas'),intro=kind==='intro';
      const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
      if(!intro&&reduce){foldClose();return;}
      if(intro){
        stage.hidden=false;canvas.hidden=false;
        if(movies)Object.values(movies).forEach(v=>v.hidden=true);
      }
      if(intro&&desktopMotion.matches&&!reduce&&!movies&&document.createElement('video').canPlayType('video/webm; codecs="vp9"')){
        movies={};
        for(const [key,path] of Object.entries(moviePaths)){
          const v=document.createElement('video');
          v.hidden=true;v.muted=true;v.playsInline=true;v.preload='auto';
          v.disablePictureInPicture=true;v.src='./'+path;stage.append(v);movies[key]=v;
        }
      }
      const fallback=()=>{
        if(movies)Object.values(movies).forEach(v=>v.hidden=true);
        canvas.hidden=false;
        for(const img of sheets)if(!img.src)img.src=img.dataset.file;
        const sprite=sheets[kind==='deny'?1:0],ctx=canvas.getContext('2d');
        if(!intro&&!sprite.naturalWidth){foldClose();return;}
        let start;
        function paint(now){
          if(!dialog.open)return;
          if(!sprite.naturalWidth){if(!sprite.complete)frameJob=requestAnimationFrame(paint);else stage.hidden=true;return;}
          start??=now;
          const t=reduce?1:Math.min(1,(now-start)/(intro?1250:2160));
          const frame=Math.round(33*t);
          const n=intro?Math.round(16*(1-t)):kind==='accept'?(frame<9?frame:frame+12):Math.round(45*t);
          ctx.drawImage(sprite,n%8*240,Math.floor(n/8)*240,240,240,0,0,240,240);
          if(t<1)frameJob=requestAnimationFrame(paint);
        }
        frameJob=requestAnimationFrame(paint);
        if(!intro)closeJob=setTimeout(()=>foldClose(),2470);
      };
      if(!movies||reduce||!desktopMotion.matches||movies[kind].error){fallback();return;}
      const v=playing=movies[kind];
      const fail=()=>{if(playing===v){stopMotion();fallback();}};
      v.onerror=fail;
      v.onended=()=>{
        clearTimeout(closeJob);
        if(!intro)closeJob=setTimeout(()=>foldClose(),280);
      };
      closeJob=setTimeout(()=>intro?fail():foldClose(),4000);
      v.currentTime=0;
      v.hidden=false;
      v.play().then(()=>{
        if(playing!==v)return;
        canvas.hidden=true;
        Object.values(movies).forEach(other=>other.hidden=other!==v);
      }).catch(fail);
    }
    function save(all){
      if(responding)return;
      choice={until:Date.now()+ttl};
      for(const k of flags)choice[k]=all??root.getElementById(k).checked;
      try{localStorage.setItem(key,JSON.stringify(choice));}catch(_){}
      reconcile();
      if(choice.preferences)memory.forEach((value,k)=>set(k,value));
      if(all===undefined)foldClose();
      else{
        responding=true;
        dialog.style.height=dialog.getBoundingClientRect().height+'px';
        root.getElementById('intro').hidden=true;
        root.getElementById('done').hidden=false;
        root.getElementById('finish').focus();
        motion(all?'accept':'deny');
      }
      if(responding)refreshAfterClose=true;
      else refreshStore();
    }
    function refreshStore(){
      if(document.body.classList.contains('af-market-mode') && publicMode() && mobileStoreView==='home' && !catalogNarrowed())render();
    }
    function panel(details){
      root.getElementById('intro').hidden=details;
      root.getElementById('options').hidden=!details;
      root.getElementById('mamie').hidden=details;
      dialog.setAttribute('aria-labelledby',details?'detailsTitle':'title');
      dialog.scrollTop=0;
      if(dialog.open)root.getElementById(details?'detailsTitle':'title').focus();
    }
    function open(fromShortcut=false){
      const source=fromShortcut?document.getElementById('afCookieShortcut')?.getBoundingClientRect():null;
      if(!root){
        host=document.createElement('div');
        host.id='afCookieSettings';
        root=host.attachShadow({mode:'open'});
        document.body.append(host);
        root.innerHTML=`<style>*{box-sizing:border-box}[hidden]{display:none!important}dialog{font:15px Montserrat,system-ui,sans-serif;color-scheme:light;overscroll-behavior:contain;max-width:96vw;overflow:auto}dialog{padding:0;border:1px solid #ffffffeb;border-radius:32px;color:inherit;width:min(92vw,510px);background:linear-gradient(125deg,#fffffff7,#e9fff5ed 62%,#fff5ddf5);box-shadow:0 25px 85px #001c2180;text-align:center;max-height:94dvh}
dialog:before{content:'';position:absolute;inset:0;background:url(data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxMDAiIGhlaWdodD0iMTAwIj48cGF0aCBkPSJNNTAgMEwxMDAgNTAgNTAgMTAwIDAgNTBaIiBmaWxsPSIjZGY4NzMzIi8+PHBhdGggZD0iTTUwIDEwTDc4IDUwIDUwIDkwIDIyIDUwWiIgZmlsbD0iIzAyNjQ0ZSIvPjxjaXJjbGUgY3g9IjUwIiBjeT0iNTAiIHI9IjE0IiBmaWxsPSIjZmZkYzgxIi8+PC9zdmc+Cg==) center/72px;opacity:.13;mask-image:linear-gradient(#000,transparent 46%);pointer-events:none}
dialog::backdrop{background:#011911a6;backdrop-filter:blur(4px);transition:background .57s,backdrop-filter .57s}dialog.af-cookie-folding::backdrop{background:transparent!important;backdrop-filter:none!important}
section{position:relative;padding:15px 40px 30px}
svg{height:min(32dvh,248px);max-width:100%;display:block;margin:auto}
h1{font-size:25px;letter-spacing:-.8px;margin:12px 0}
p{line-height:1.55;margin:0 auto 21px;color:#324d43;text-wrap:pretty}
button{color:#075b42;font:700 14px Montserrat;cursor:pointer;background:none;border:none;padding:13px;border-radius:30px}
.row{display:flex;gap:10px} .row button{flex:1;background:#ffffffa8;border:1.5px solid #147455;padding:14px 0}
.row button:last-child,#save,#open{background:#076344;color:white}#more{text-decoration:underline;text-underline-offset:4px;margin-top:5px}
small{display:block;font-size:11px;color:#486459;margin-top:8px}
label{display:flex;justify-content:space-between;padding:15px;border-bottom:1px solid #bed8ce}input{accent-color:#076344;width:20px;height:20px}#save{margin:20px 0}#open{position:fixed;bottom:15px;left:15px}
@media(max-width:550px){section{padding:14px 18px 22px}h1{font-size:21px}p{font-size:14px}button{font-size:13px}header b,aside div:last-child{display:none}header{gap:15px}article{font-size:28px}aside div{font-size:45px}svg{height:min(30dvh,218px)}}
#mamie canvas,#mamie video{display:block;position:absolute;inset:0;width:100%;height:100%}#mamie{position:relative;overflow:hidden;aspect-ratio:1;display:block;width:min(30dvh,235px,100%);height:auto;margin:5px auto 16px;border-radius:24% 24% 12% 12%}
.row button:last-child{background:#ffffffa8;color:#075b42}
button{font-family:Montserrat,system-ui,sans-serif;min-height:44px}
button:focus-visible{outline:2px solid #19755b;outline-offset:3px}
h1:focus{outline:none}label{align-items:center;text-align:left;gap:12px;padding:11px 0}label small{margin:3px 0 0;font-size:12px}input{flex:none}
#back{display:block;margin:auto}#finish{background:#076344;color:white}
@media(min-width:769px) and (pointer:fine){dialog::backdrop{backdrop-filter:none;background:#143c33}#mamie{contain:paint;transform:translateZ(0)}}
@media(max-width:550px){#mamie{max-width:205px}}
@media(max-height:650px){#mamie{width:20dvh}section{padding-block:10px}}
dialog{background:linear-gradient(125deg,#fff,#eefff6 62%,#fff8e9);color:#08251d}dialog:before{opacity:.07}dialog h1{color:#08251d}dialog,dialog *{-webkit-text-fill-color:currentColor}
dialog p,dialog small,dialog label{color:#142c24;font-weight:500}dialog small,dialog label small{font-size:13px;line-height:1.4}dialog .row button,dialog .row button:last-child{background:#fff;color:#003d2c;border-color:#076344}dialog #more,dialog #back{color:#003d2c}dialog #save,dialog #finish{color:#fff;background:#004833}
</style><dialog><section><div id="mamie" aria-hidden="true"><canvas width="240" height="240"></canvas></div>
<div id="done" hidden><h1 role="status">Choix pris en compte</h1><button id="finish">Continuer</button></div>
<div id="intro"><h1 id="title" tabindex="-1" autofocus>Et pour les cookies, que préférez-vous ?</h1>
<p>Avec votre accord, AfriFlow mémorise vos préférences, mesure vos visites et vos actions sur cet appareil et adapte la boutique à vos favoris.<span id="adsInfo" hidden> Google Ads peut mesurer les conversions et personnaliser les annonces.</span></p>
<div class="row"><button id="deny">Tout refuser</button><button id="accept">Tout accepter</button></div>
<button id="more">Personnaliser mes choix</button>
<small>Vous pouvez changer d’avis dans « Gérer mes cookies ».</small></div>
<div hidden id="options"><h1 id="detailsTitle" tabindex="-1">Mes préférences</h1>
<label><span>Essentiels<small>Connexion, panier, favoris et choix de cookies.</small></span><input type="checkbox" checked disabled></label>
<label><span>Préférences<small>Mémoriser la langue et la devise de la boutique.</small></span><input type="checkbox" id="preferences"></label>
<label><span>Visites sur cet appareil<span id="total"></span><small>Compteur local, sans envoi à un serveur.</small></span><input type="checkbox" id="statistics"></label>
<label><span>Recommandations<small>Afficher en premier les catégories de vos favoris.</small></span><input type="checkbox" id="recommendations"></label>
<label><span>Parcours sur cet appareil<small>Fiches, clics, panier, devis, temps actif, origine générale et format d’écran. Compteurs locaux sur 30 jours, sans envoi.<span id="summary"></span></small></span><input type="checkbox" id="audience"></label>
<div id="adsOptions" hidden><label><span>Conversions Google Ads<small>Partager avec Google les ajouts au panier, débuts de commande et demandes de devis pour mesurer les annonces.</small></span><input type="checkbox" id="ads"></label>
<label><span>Publicité personnalisée Google Ads<small>Partager avec Google les interactions avec la boutique pour le reciblage publicitaire.</small></span><input type="checkbox" id="remarketing"></label></div>
<small>Choix conservés 180 jours sur ce navigateur si le stockage est disponible.</small>
<button id="save">Valider mes choix</button><button id="back">Retour</button></div></section></dialog>`;
        dialog=root.querySelector('dialog');
        const on=(id,fn)=>root.getElementById(id).addEventListener('click',fn);
        on('finish',()=>foldClose());
        root.getElementById('adsInfo').hidden=root.getElementById('adsOptions').hidden=!configured;
        on('deny',()=>save(false));on('accept',()=>save(true));
        on('more',()=>panel(true));on('back',()=>panel(false));on('save',()=>save());
        dialog.addEventListener('cancel',e=>{e.preventDefault();if(!root.getElementById('options').hidden)panel(false);else dialog.close();});
        dialog.addEventListener('close',()=>{stopMotion();folding=false;dialog.classList.remove('af-cookie-folding');document.documentElement.classList.remove('af-choosing-cookies','af-cookie-folding');if(refreshAfterClose){refreshAfterClose=false;refreshStore();}});
      }
      if(dialog.open)return;
      responding=false;folding=false;
      dialog.style.height='';
      root.getElementById('done').hidden=true;
      const x=allowed('audience')?counts():null;
      root.getElementById('summary').textContent=x?' Fiches : '+(x.view_item||0)+' · Ajouts : '+(x.add_to_cart||0)+' · Devis : '+(x.generate_lead||0)+' · Temps actif : '+(x.seconds||0)+' s':'';
      for(const k of flags)root.getElementById(k).checked=allowed(k);
      try{root.getElementById('total').textContent=allowed('statistics')?' · '+(localStorage.getItem(visits)||0):'';}catch(_){}
      panel(false);
      document.documentElement.classList.add('af-choosing-cookies');
      dialog.showModal();
      motion('intro');
      if(source?.width&&source.height&&dialog.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
        const r=dialog.getBoundingClientRect();
        if(r.width&&r.height){
          const dx=source.left+source.width/2-(r.left+r.width/2),dy=source.top+source.height/2-(r.top+r.height/2);
          const a=entryAnimation=dialog.animate([
            {transform:`translate(${dx}px,${dy}px) scale(${source.width/r.width},${source.height/r.height})`,opacity:0,borderRadius:'50%'},
            {transform:`translate(${dx*.33}px,${dy*.33}px) scale(.65)`,opacity:.95,offset:.54,borderRadius:'35px'},
            {transform:'translate(0,0) scale(1)',opacity:1,borderRadius:getComputedStyle(dialog).borderRadius}
          ],{duration:570,easing:'cubic-bezier(.42,0,.2,1)'});
          a.finished.catch(()=>{}).then(()=>{if(entryAnimation===a)entryAnimation=null;});
        }
      }
    }
    if(document.getElementById('af-inline-policy')){
      reconcile();
      const style=document.createElement('style');
      style.textContent='html.af-choosing-cookies,html.af-choosing-cookies body{overflow:hidden!important} [data-af-cookies]{cursor:pointer;text-decoration:underline;text-underline-offset:3px;min-height:44px}';
      style.textContent+='@media(min-width:769px) and (pointer:fine){html.af-choosing-cookies:not(.af-cookie-folding) body > :not(#afCookieSettings){visibility:hidden!important}html.af-choosing-cookies body *{animation-play-state:paused!important}}#afCookieShortcut{display:none}html:is(:not(.af-choosing-cookies),.af-cookie-folding) body.af-market-mode:has(.afm-foot) #afCookieShortcut{display:grid;place-items:center;position:fixed;left:14px;bottom:calc(16px + env(safe-area-inset-bottom,0px));z-index:2147483647!important;width:52px;height:52px;appearance:none;padding:0;border:0!important;border-radius:50%;background:transparent!important;background-image:none!important;box-shadow:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;touch-action:manipulation;filter:none!important}#afCookieShortcut::before,#afCookieShortcut::after{content:none!important}#afCookieShortcut{perspective:240px}#afCookieShortcut .af-cookie-volume{position:relative;display:block;width:100%;height:100%;transform-style:preserve-3d;transform-origin:center;animation:afCookieWiggle 30s ease-in-out infinite;pointer-events:none}#afCookieShortcut img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;pointer-events:none;filter:url(#afCookieEdge) brightness(var(--af-cookie-light,1.08));transform:translateZ(calc(var(--af-cookie-layer,0)*var(--af-cookie-step,.8px)))}#afCookieShortcut img.af-cookie-slice{filter:url(#afCookieEdge) brightness(.70) saturate(.87)}html[data-theme="dark"] #afCookieShortcut,body:has(.afm-public-shell.afm-night) #afCookieShortcut{--af-cookie-light:.91}#afCookieShortcut:hover .af-cookie-volume,#afCookieShortcut:focus-visible .af-cookie-volume{animation-play-state:paused}@keyframes afCookieWiggle{0%,86.6667%{transform:rotateY(0deg)}93.3333%{transform:rotateY(360deg)}100%{transform:rotateY(720deg)}}@media(prefers-reduced-motion:reduce){#afCookieShortcut .af-cookie-volume{animation:none}}#afCookieShortcut:focus-visible{outline:3px solid #db8121;outline-offset:3px}@media(max-width:900px){html:is(:not(.af-choosing-cookies),.af-cookie-folding) body.af-market-mode:has(.afm-foot) #afCookieShortcut{bottom:calc(88px + env(safe-area-inset-bottom,0px))}}';
      const shortcut=document.createElement('button');
      shortcut.type='button';shortcut.id='afCookieShortcut';shortcut.dataset.afCookies='';
      shortcut.title='Gérer mes cookies';shortcut.setAttribute('aria-label',shortcut.title);
      shortcut.setAttribute('aria-haspopup','dialog');
      shortcut.innerHTML='<svg width="0" height="0" aria-hidden="true" style="position:absolute;pointer-events:none"><defs><filter id="afCookieEdge" x="-10%" y="-10%" width="120%" height="120%"><feMorphology in="SourceAlpha" operator="erode" radius="0.55" result="edge"/><feComposite in="SourceGraphic" in2="edge" operator="in"/></filter></defs></svg><span class="af-cookie-volume"><img alt="" draggable="false" style="--af-cookie-layer:4" src="data:image/webp;base64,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"></span>';
      const cookieVolume=shortcut.querySelector('.af-cookie-volume');const face=cookieVolume.querySelector('img');for(let z=-4;z<4;z++){const slice=face.cloneNode(false);slice.style.setProperty('--af-cookie-layer',String(z));if(z!==-4)slice.classList.add('af-cookie-slice');else slice.style.transform='translateZ(calc(-4*var(--af-cookie-step,.8px)))';cookieVolume.prepend(slice);}
      document.body.append(shortcut);
      document.head.append(style);
      document.addEventListener('click',e=>{
        const opener=e.target.closest?.('[data-af-cookies]');if(opener){e.preventDefault();open(opener.id==='afCookieShortcut');}
      },true);
      window.addEventListener('storage',e=>{
        if(e.key!==key && e.key!==null)return;
        choice=read();memory.clear();reconcile();
        if(dialog?.open)dialog.close();
      });
      const intro=document.getElementById('intro');
      const observer=new MutationObserver(start);
      function start(){
        if(!choice && intro && intro.getClientRects().length && !intro.classList.contains('out') &&
          !document.documentElement.matches('.no-intro,.af-intro-finished'))return;
        observer.disconnect();
        if(!choice)open();
      }
      observer.observe(document.documentElement,{attributes:true,attributeFilter:['class']});
      if(intro)observer.observe(intro,{attributes:true,attributeFilter:['class','style']});
      start();
    }
    for(const type of ['pointerdown','keydown','scroll'])document.addEventListener(type,active,{passive:true,capture:true});
    document.addEventListener('click',e=>{if(allowed('audience')&&e.target.closest?.('.afm-public-shell button,.afm-public-shell a'))track('click');},true);
    return {get,set,allowed,track,visit};
  })();
  function readHeroLocal() { try { return JSON.parse(localStorage.getItem(HERO_LS) || "{}") || {}; } catch (error) { return {}; } }
  /* Le bandeau est toujours repris depuis le serveur : aucune ancienne image locale ne réapparaît au rechargement. */
  var state = { products: [], adminProducts: [], category: "", term: "", catalogOrigin:"", catalogStock:false, catalogSort:"default", maxUnitPrice:"", wantedUnits:"", buyingMode:"", context: { kind: "public" }, timers: [], heroTimer: null, rotationTimer: null, rotationStep: 0, heroIdx: 0, imgs: {}, imgErr: {}, hero: {}, aiPolling: {}, partner: null, partnerAdmin: null, disputes: [], disputeFiles: [], disputesAdmin: [], adminDisputeFiles: [], cart: [], favorites: [], currency: { code: "", rates: {}, loading: false } };

  function el(id) { return document.getElementById(id); }
  function loadStored(key, fallback) { try { var value = JSON.parse(localStorage.getItem(key) || ""); return Array.isArray(value) ? value : fallback; } catch (error) { return fallback; } }
  function shopScope() { var email = state.context && state.context.kind === "authenticated" && window.loggedUserEmail; return email ? String(email).trim().toLowerCase().replace(/[^a-z0-9]/g, "_") : "visitor"; }
  function shopKey(name) { return "afriflow_market_" + name + "_v2_" + shopScope(); }
  function loadShop() { state.cart = loadStored(shopKey("cart"), []).filter(function(row){
    return row && row.id && Number.isSafeInteger(Number(row.quantity)) && Number(row.quantity)>0 && Number(row.quantity)<=1000000;
  }).map(function(row){return Object.assign({},row,{quantity:Number(row.quantity)})}); state.favorites = loadStored(shopKey("favorites"), []); }
  function persistShop() {
    var badge = document.querySelector("#afMarketCart b");
    if (badge) badge.textContent = cartCount();
    if(inCustomerPreview())return;
    try { localStorage.setItem(shopKey("cart"), JSON.stringify(state.cart)); localStorage.setItem(shopKey("favorites"), JSON.stringify(state.favorites)); } catch (error) {} }
  loadShop();
  function esc(value) { return String(value == null ? "" : value).replace(/[&<>"']/g, function (char) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]; }); }
  function icon(name) {
    var paths = {
      search: '<circle cx="11" cy="11" r="6"></circle><path d="m16 16 4 4"></path>',
      bag: '<path d="M6 8h12l1 12H5L6 8Z"></path><path d="M9 8a3 3 0 0 1 6 0"></path>',
      user: '<circle cx="12" cy="8" r="3.5"></circle><path d="M5 21a7 7 0 0 1 14 0"></path>',
      back: '<path d="m12 19-7-7 7-7"></path><path d="M5 12h14"></path>',
      heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.9-8.6a5.5 5.5 0 0 0-.1-7.8Z"></path>',
      logout: '<path d="M10 17l5-5-5-5"></path><path d="M15 12H3"></path><path d="M14 4h5v16h-5"></path>',
      grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"></rect><rect x="14" y="3" width="7" height="7" rx="1.5"></rect><rect x="3" y="14" width="7" height="7" rx="1.5"></rect><rect x="14" y="14" width="7" height="7" rx="1.5"></rect>',
      news: '<path d="M4 4h16v16H4z"></path><path d="M8 8h8M8 12h8M8 16h5"></path>',
      globe: '<circle cx="12" cy="12" r="9"></circle><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"></path>',
      categories: '<path d="M4 5h7v7H4zM14 5h6v6h-6zM4 15h7v5H4zM14 14h6v6h-6z"></path>',
      down: '<path d="m5 9 7 7 7-7"></path>',
      alert: '<path d="M10.3 3.9 2.6 17.2A2 2 0 0 0 4.3 20h15.4a2 2 0 0 0 1.7-2.8L13.7 3.9a2 2 0 0 0-3.4 0Z"></path><path d="M12 9v4M12 17h.01"></path>',
      camera: '<path d="M4 7h4l2-3h4l2 3h4v13H4z"></path><circle cx="12" cy="13" r="3"></circle>',
      video: '<rect x="3" y="6" width="14" height="12" rx="2"></rect><path d="m17 10 4-3v10l-4-3"></path>',
      bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"></path>',
      leaf: '<path d="M20 4C9 4 5 9 5 16c8 1 15-3 15-12Z"></path><path d="M4 20c3-6 6-8 11-11"></path>',
      home: '<path d="m3 10 9-7 9 7v11H3z"></path><path d="M9 21v-7h6v7"></path>',
      sparkle: '<path d="m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5Z"></path>'
    };
    return '<svg class="af-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + (paths[name] || paths.bag) + '</svg>';
  }
  var customerPreviewClient=null;
  function inCustomerPreview(){return state.context?.customerPreview===true;}
  function sb() { return inCustomerPreview()?customerPreviewClient:window.__sb; }
  function isAdmin() { return window.USER_ROLE === "admin"; }
  // The customer catalogue in an administrator preview deliberately uses an
  // anonymous client. Its visual account controls must still reflect the
  // separately verified AfriFlow session, not that anonymous catalogue client.
  function marketAccountSignedIn(){
    if(!window.loggedUserEmail)return false;
    if(inCustomerPreview())return isAdmin()&&window.AfriAdminMarketAuthorized?.()===true;
    return ["authenticated","workspace"].includes(state.context.kind)&&window.afriMarketSession?.access_mode!=="onboarding_required";
  }

  function notice(message) { if (window.toast) window.toast(message); else window.alert(message); }
  function okImg(d) { return typeof d === "string" && /^data:image\/(png|jpe?g|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(d); }
  function detectedCurrency() {
    var zone = "";
    try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (error) {}
    if (["Africa/Abidjan", "Africa/Bamako", "Africa/Bissau", "Africa/Conakry", "Africa/Dakar", "Africa/Lome", "Africa/Niamey", "Africa/Ouagadougou"].indexOf(zone) > -1) return "XOF";
    if (["Africa/Bangui", "Africa/Brazzaville", "Africa/Douala", "Africa/Kinshasa", "Africa/Libreville", "Africa/Malabo", "Africa/Ndjamena"].indexOf(zone) > -1) return "XAF";
    if (/^Europe\//.test(zone)) return "EUR";
    if (/^America\//.test(zone)) return "USD";
    return "XOF";
  }
  function preferredCurrency() {
    var saved = "";
    try { saved = String(privacy.get("afriflow_market_currency","") || "").toUpperCase(); } catch (error) {}
    return ["XOF", "XAF", "EUR", "USD", "GBP", "CHF", "CAD", "CNY", "JPY", "ZAR"].indexOf(saved) > -1 ? saved : detectedCurrency();
  }
  function currentCurrency() { return state.currency.code || preferredCurrency(); }
  function convertedPrice(value, currency) {
    var base = String(currency || "XOF").toUpperCase(), target = currentCurrency(), amount = Number(value);
    if(value==null||value==="")return NaN;
    if (!Number.isFinite(amount) || base === target) return amount;
    var rate = Number(state.currency.rates[base]);
    return Number.isFinite(rate) && rate > 0 ? amount * rate : ["XOF","XAF"].includes(base)&&target==="EUR"?amount/655.957:base==="EUR"&&["XOF","XAF"].includes(target)?amount*655.957:NaN;
  }
  function formatPrice(value, currency) {
    if (value == null || value === "") return "Sur demande";
    var target = currentCurrency(), amount = convertedPrice(value, currency);
    if(!Number.isFinite(amount)){if(!Number.isFinite(Number(value)))return "Tarif à confirmer";target=String(currency||"XOF").toUpperCase();amount=Number(value);}
    try { return new Intl.NumberFormat("fr-FR", { style: "currency", currency: target, maximumFractionDigits: target === "XOF" ? 0 : 2 }).format(amount); }
    catch (error) { return amount.toLocaleString("fr-FR") + " " + target; }
  }
  async function loadCurrencyRates() {
    var target = preferredCurrency(), before = state.currency.code + JSON.stringify(state.currency.rates);
    state.currency.code = target;
    if (!sb()) return;
    state.currency.loading = true;
    try {
      var result = await sb().functions.invoke("afriflow-currency", { body: { currency: target } });
      if (result.error || !result.data || result.data.error) throw new Error(result.data && result.data.error || "Taux indisponible");
      state.currency.rates = result.data.rates || {};
    } catch (error) { state.currency.rates = {}; }
    finally {
      state.currency.loading = false;
      if (before !== state.currency.code + JSON.stringify(state.currency.rates) && el("market-view")) render();
    }
  }
  function discountPercent(product) {
    if(product.price==null||product.price===""||product.compare_at_price==null||product.compare_at_price==="")return 0;
    var current = Number(product.price), previous = Number(product.compare_at_price);
    return Number.isFinite(current) && Number.isFinite(previous) && previous > current ? Math.round((1 - current / previous) * 100) : 0;
  }
  function salesFacts(product) {
    var facts = [];
    if (Number(product.minimum_order_quantity) > 1) facts.push("Minimum : " + Number(product.minimum_order_quantity) + " unités");
    if (product.origin_country) facts.push("Origine : " + product.origin_country);
    if (product.delivery_info) facts.push(product.delivery_info);
    return facts;
  }
  function inStock(product) { return product.is_in_stock !== false; }
  function isAnnouncement(product) { return product && product.listing_type === "announcement"; }
  function titleHtml(text) { return esc(text || DEF_TITLE).replace(/(Afri)(Flo[wW])/, "$1<span>$2</span>"); }
  function roleMode(profile) { return profile && profile.access_mode || "client"; }
  function shouldUseMarket(profile) { return ["client", "shareholder_pending", "partner_waiting", "partner_approved"].indexOf(roleMode(profile)) > -1; }
  function productById(id) { return state.products.filter(function (p) { return p.id === id; })[0] || state.adminProducts.filter(function (p) { return p.id === id; })[0]; }

  function hideWorkspace() {
    document.body.classList.add("af-market-mode");
    document.documentElement.classList.remove("af-role-checking");
    var auth = el("auth-screen"); if (auth&&!auth.classList.contains("off")) {auth.classList.add("off");if(window.cleanupCaptcha)window.cleanupCaptcha();}
  }
  function showWorkspace() {
    removeCustomerDock();
    disconnectMarketImageObserver();catalogRequest++;
    deliveryCountryDraft="";
    document.getElementById("afCustomerPreviewExit")?.remove();
    document.body.classList.remove("af-market-mode","af-customer-preview");
    var box = el("market-view"); if (box) box.innerHTML = "";
  }
  function clearTimers() { disconnectMarketImageObserver(); state.timers.forEach(function (t) { clearTimeout(t); }); state.timers = []; if (state.rotationTimer) { clearInterval(state.rotationTimer); state.rotationTimer = null; } clearHero(); }
  function clearHero() { if (state.heroTimer) { clearInterval(state.heroTimer); state.heroTimer = null; } }
  var rolePanel=false;
  function open(context) {
    window.AfriStartup?.layout?.("market");
    rolePanel=false;
    state.products=[];state.adminProducts=[];state.partner=null;state.disputes=[];state.disputeFiles=[];
    publicCatalogStatus="loading";
    state.context = context || { kind: "public" }; mobileStoreView=mobileStoreMedia.matches?(window.AfriStartup?.marketTab?.()||"home"):"home"; state.favoriteOnly=false; state.category="";state.term="";clearCatalogFilters(); loadShop(); state.currency.code = preferredCurrency(); hideWorkspace(); render(); loadCurrencyRates();
    if (!inCustomerPreview() && window.AfriHasLinkedMessage && window.AfriHasLinkedMessage()) {
      if (state.context.kind === "public") openAuth("login");
      if (state.context.kind === "authenticated") window.AfriOpenLinkedMessage();
    }
    if (window.AfriStartup) window.AfriStartup.routeReady();
    if(!publicMode())loadHero();
    loadCatalog();
  }
  function openPublic() { open({ kind: "public", market: { access_mode: "public" } }); }
  function previewDatabase(){
    if(customerPreviewClient)return customerPreviewClient;
    // The main SDK was initialized inside a private closure. Its URL and publishable
    // key are public configuration, NOT its access token or authenticated session.
    var configured=window.__sb,url=configured?.supabaseUrl,key=configured?.supabaseKey;
    if(!window.supabase?.createClient||typeof url!=="string"||!url.startsWith("https://")||
        typeof key!=="string"||!key.startsWith("sb_publishable_"))throw new Error("Configuration publique du catalogue indisponible.");
    customerPreviewClient=window.supabase.createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false,storageKey:"afriflow_customer_preview"}});
    return customerPreviewClient;
  }
  function openCustomerPreview(viewName, selection){
    if(!isAdmin()||!window.loggedUserEmail||window.AfriAdminMarketAuthorized?.()!==true)return false;
    try{previewDatabase();}catch(_){return false;}
    var toolbar=document.createElement("div");toolbar.id="afCustomerPreviewExit";
    toolbar.setAttribute("role","group");toolbar.setAttribute("aria-label","Navigation administrateur");
    function action(label,manage){
      var button=document.createElement("button");button.type="button";button.className="af-market-secondary";button.textContent=label;
      button.onclick=async function(){
        if(manage){
          var owner=String(window.loggedUserEmail||"").toLowerCase();
          if(!isAdmin()||!owner||button.disabled)return;
          button.disabled=true;button.setAttribute("aria-busy","true");
          var ready=await window.AfriAdminMarketLoad?.();
          if(!toolbar.isConnected||!isAdmin()||String(window.loggedUserEmail||"").toLowerCase()!==owner)return;
          button.disabled=false;button.removeAttribute("aria-busy");
          if(!ready||window.AfriAdminMarketAuthorized?.()!==true){notice("Gestion du catalogue indisponible. Réessayez.");return;}
        }
        if(el("afModal"))closeModal();clearTimers();state.context={kind:"public"};showWorkspace();
        if(manage&&isAdmin())window.AfriAdminMarketOpen?.();
      };
      toolbar.append(button);return button;
    }
    var manage=action("Gestion du catalogue",true);
    action("Quitter",false);
    var old=document.getElementById("afCustomerPreviewExit");if(old)old.remove();
    document.querySelector(".afm-sourcing .afm-close")?.click();
    var view=el("market-view");if(!view)return false;
    document.body.classList.add("af-customer-preview");view.style.removeProperty("display");view.removeAttribute("aria-hidden");
    state.products=[];publicCatalogStatus="loading";
    open({kind:"public",market:{access_mode:"public"},customerPreview:true,selection:selection});
    view.before(toolbar);
    if(typeof viewName==="string"&&viewName!=="home"&&mobileStoreMedia.matches)openMobileStore(viewName);
    else manage.focus({preventScroll:true});
    return true;
  }
  window.addEventListener("afriflow:verified-role",function(e){
    if(inCustomerPreview()&&e.detail?.role!=="admin"){if(el("afModal"))closeModal();clearTimers();state.context={kind:"public"};showWorkspace();}
  });
  function workspaceAvailable(){
    return !inCustomerPreview() && marketAccountSignedIn() &&
      (isAdmin() || ["shareholder_approved","collaborator"].includes(window.afriMarketSession?.access_mode));
  }
  function marketReturn(){
    if(!marketAccountSignedIn() || inCustomerPreview())return "";
    var member=workspaceAvailable();
    var partner=roleMode(state.context.market)==="partner_approved" &&
      window.afriMarketSession?.access_mode==="partner_approved";
    if(!member&&!partner)return "";
    return '<div class="af-market-return"><button type="button" '+(member?'id="afMarketBack"':'data-role-tools')+'>'+
      icon("back")+'<span>'+(member?mt("Retour à mon espace","Back to my workspace"):mt("Espace partenaire","Partner dashboard"))+'</span></button></div>';
  }
  function closeToWorkspace() {
    if(!workspaceAvailable())return notice(mt("Accès à cet espace indisponible.","Workspace access unavailable."));
    var home=document.querySelector('#navList .nv[data-id="home"]');
    if(!home)return notice(mt("Le menu se charge. Réessaie dans un instant.","The menu is loading. Try again shortly."));
    if(el("afModal"))closeModal();
    clearTimers();showWorkspace();
    home.click();
    el("menuBtn")?.focus({preventScroll:true});
  }
  function openAuth(mode) {
    var auth = el("auth-screen"); if (!auth) return;
    if (window.setAuthMode) window.setAuthMode(mode || "login");
    document.body.classList.add("af-auth-open");
    auth.classList.remove("off");
  }
  function closeAuth() { var auth = el("auth-screen"); if (auth) auth.classList.add("off"); if(window.cleanupCaptcha)window.cleanupCaptcha(); document.body.classList.remove("af-auth-open"); }
  function categoryList() { var seen = {}; state.products.forEach(function (product) { if (product.category) seen[product.category] = true; }); return Object.keys(seen).sort(); }
  function searchKey(value){return String(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("fr").replace(/[^\p{L}\p{N}]+/gu," ").trim();}
  function clearCatalogFilters(){state.catalogOrigin="";state.catalogStock=false;state.catalogSort="default";state.maxUnitPrice="";state.wantedUnits="";state.buyingMode="";}
  function catalogNarrowed(){return !!(state.favoriteOnly||state.category||state.term.trim()||state.catalogOrigin||state.catalogStock||state.catalogSort!=="default"||purchaseFiltered());}
  function purchaseFiltered(){return !!(state.maxUnitPrice||state.wantedUnits||state.buyingMode);}
  function hasUnitPrice(product){return Number.isFinite(Number(product.price))&&Number(product.price)>0;}
  function matchesPurchase(product){
    if(state.buyingMode==="direct"&&(!hasUnitPrice(product)||!inStock(product)))return false;
    if(state.buyingMode==="quote"&&(hasUnitPrice(product)||!inStock(product)))return false;
    if(state.maxUnitPrice){
      var unit=convertedPrice(product.price,product.currency);
      if(!hasUnitPrice(product)||!Number.isFinite(unit)||unit>Number(state.maxUnitPrice))return false;
    }
    return !state.wantedUnits||Math.max(1,Math.ceil(Number(product.minimum_order_quantity)||1))<=Number(state.wantedUnits);
  }
  function filteredProducts(){
    var words=searchKey(state.term).split(" ").filter(Boolean);
    var products=state.products.filter(function(p){
      if(isAnnouncement(p))return !purchaseFiltered()&&!!state.favoriteOnly&&state.favorites.indexOf(p.id)>-1;
      if(state.favoriteOnly&&state.favorites.indexOf(p.id)<0)return false;
      var hay=searchKey([p.name,p.description,p.category,p.origin_country].join(" "));
      return matchesPurchase(p)&&(!state.category||(publicMode()?publicCategory(p):p.category)===state.category)&&(!state.catalogOrigin||p.origin_country===state.catalogOrigin)&&(!state.catalogStock||inStock(p))&&words.every(function(word){return hay.indexOf(word)>-1;});
    });
    if(state.catalogSort==="priceAsc"||state.catalogSort==="priceDesc"){
      var direction=state.catalogSort==="priceAsc"?1:-1;
      products.sort(function(a,b){var x=convertedPrice(a.price,a.currency),y=convertedPrice(b.price,b.currency);return !Number.isFinite(x)?(!Number.isFinite(y)?0:1):!Number.isFinite(y)?-1:direction*(x-y);});
    }else if(state.catalogSort==="available")products.sort(function(a,b){return Number(inStock(b))-Number(inStock(a));});
    else if(state.catalogSort==="newest")products.sort(function(a,b){return String(b.created_at||"").localeCompare(String(a.created_at||""));});
    else if(words.length){
      var query=words.join(" ");
      function relevance(p){
        var title=searchKey(p.name);
        if(title===query)return 4;
        if(title.startsWith(query))return 3;
        if(title.includes(query))return 2;
        return words.every(function(word){return title.includes(word)})?1:0;
      }
      products.sort(function(a,b){return relevance(b)-relevance(a)});
    }
    return products;
  }
  function purchasingFiltersHtml(){
    return '<details class="af-buy-filters"'+(purchaseFiltered()?' open':'')+'><summary>Budget et conditions d’achat</summary><form id="afBuyFilters">'+
      '<label>Prix unitaire maximum ('+esc(currentCurrency())+')<input type="number" name="budget" step="any" min="0" inputmode="decimal" value="'+esc(state.maxUnitPrice)+'"></label>'+
      '<label>Quantité souhaitée<input type="number" name="units" step="1" min="1" max="1000000" inputmode="numeric" value="'+esc(state.wantedUnits)+'"></label>'+
      '<label>Mode d’achat<select name="mode"><option value="">Tous</option><option value="direct"'+(state.buyingMode==="direct"?' selected':'')+'>Achat direct</option><option value="quote"'+(state.buyingMode==="quote"?' selected':'')+'>Prix sur devis</option></select></label>'+
      '<button class="af-market-secondary" type="submit">Appliquer</button></form></details>';
  }
  function catalogFiltersHtml(){
    var commercial=state.products.filter(function(p){return !isAnnouncement(p);});
    function options(values,selected,all){return '<option value="">'+all+'</option>'+values.map(function(v){return '<option value="'+esc(v)+'"'+(v===selected?' selected':'')+'>'+esc(v)+'</option>';}).join("");}
    var origins=Array.from(new Set(commercial.map(function(p){return p.origin_country;}).filter(Boolean))).sort();
    var categories=publicMode()?publicCategories.map(function(k){return k[0]}):Array.from(new Set(commercial.map(function(p){return p.category;}).filter(Boolean))).sort();
    return '<section class="af-catalog-controls" aria-label="Filtrer les produits"><div class="af-catalog-controls-top"><b>Affiner les produits</b><button type="button" id="afCatalogReset" class="af-market-secondary">Réinitialiser</button></div><div class="af-catalog-filter-grid"><label>Catégorie<select id="afCatalogCategory">'+options(categories,state.category,"Toutes les catégories")+'</select></label><label>Origine<select id="afCatalogOrigin">'+options(origins,state.catalogOrigin,"Tous les pays")+'</select></label><label>Trier par<select id="afCatalogSort">'+[["default","Pertinence"],["available","Disponibles en premier"],["newest","Nouveautés"],["priceAsc","Prix croissant"],["priceDesc","Prix décroissant"]].map(function(o){return '<option value="'+o[0]+'"'+(o[0]===state.catalogSort?' selected':'')+'>'+o[1]+'</option>';}).join("")+'</select></label><label class="af-catalog-stock"><input type="checkbox" id="afCatalogStock"'+(state.catalogStock?' checked':'')+'> Disponibles uniquement</label></div>'+purchasingFiltersHtml()+'</section>';
  }

  /* ---------- Images : Dropbox (fonction serveur) puis dossier products/ du site ---------- */
  function slug(s) { return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, ""); }
  function probe(url) { return new Promise(function (ok) { var i = new Image(); i.onload = function () { ok(true); }; i.onerror = function () { ok(false); }; i.src = url; }); }
  async function staticImage(p) {
    var names = [slug(p.name), p.id].filter(Boolean);
    for (var n = 0; n < names.length; n++) for (var e = 0; e < EXT.length; e++) {
      var url = "products/" + names[n] + "." + EXT[e];
      if (await probe(url)) return url;
    }
    return "";
  }
  async function resolveImage(p, rotation) {
    if (sb()) {
      try {
        var r = await sb().functions.invoke("afriflow-market-media", { body: { productId: p.id, rotation: rotation || 0 } });
        if (!r.error && r.data && r.data.url) { delete state.imgErr[p.id]; return r.data.url; }
        state.imgErr[p.id] = r.error ? String(r.error.message || r.error) : "aucune image trouvée dans Dropbox";
      } catch (error) { state.imgErr[p.id] = String(error && error.message || error); }
    }
    var fallback = await staticImage(p);
    if (fallback) delete state.imgErr[p.id];
    else if (isAdmin()) console.warn("Image du produit « " + p.name + " » introuvable :", state.imgErr[p.id]);
    return fallback;
  }
  function fallbackHtml(p) {
    if((publicMode()||isAdmin()) && publicAssetUrl && p.name){
      var key=publicAssetKey(p);
      if(key!=="hero" && publicAssetUrl[key]) return '<span class="af-market-fallback afm-fallback-photo">'+publicPhoto(key,p.name)+'</span>';
    }
    if(publicMode()&&p.original_path==="/AfriFlow/Market/products/ananas.webp"){
      return '<span class="af-market-fallback afm-fallback-photo">'+publicPhoto("ananas",p.name)+'</span>';
    }
    var hint = isAdmin() && !publicMode() && state.imgErr[p.id] ? '<small class="af-fb-hint">Photo non chargée (visible par vous seul) : ' + esc(state.imgErr[p.id]) + "</small>" : "";
    return '<span class="af-market-fallback"><img class="af-fb-logo" src="logo.svg?v=2" alt=""><em>' + esc(p.name) + "</em>" + hint + "</span>";
  }
  function media(p) { var u = state.imgs[p.id]; return u ? '<img class="af-photo" loading="lazy" decoding="async" src="' + esc(u) + '" alt="' + esc(p.name) + '">' : fallbackHtml(p); }
  function announcementMedia(p) {
    if (p.original_path) return '<div class="af-product-media af-media" data-market-image="' + esc(p.id) + '" data-alt="' + esc(p.name) + '">' + media(p) + '<span class="af-promo">Annonce</span></div>';
    return '<div class="af-product-media af-announcement-placeholder"><img src="logo.svg?v=2" alt=""><span>Veille AfriFlow</span><small>Illustration en préparation</small></div>';
  }
  function fitMedia(box, image) {
    if (!box || !image || !image.naturalWidth || !image.naturalHeight) return;
    var ratio = Math.max(0.62, Math.min(1.75, image.naturalWidth / image.naturalHeight));
    box.style.setProperty("--media-ratio", ratio.toFixed(3));
  }
  function applyImage(id, url) {
    state.imgs[id] = url;
    document.querySelectorAll('[data-market-hero="' + id + '"]').forEach(function (slide) {
      var next = "url('" + String(url).replace(/'/g, "%27") + "')", previous = slide.style.getPropertyValue("--slide-img");
      if (previous && previous !== next && !matchMedia("(max-width: 700px), (prefers-reduced-motion: reduce)").matches) {
        slide.style.setProperty("--previous-slide-img", previous);
        slide.classList.add("af-image-crossfade");
        slide.style.setProperty("--slide-img", next);
        requestAnimationFrame(function () { requestAnimationFrame(function () { slide.classList.remove("af-image-crossfade"); }); });
      } else slide.style.setProperty("--slide-img", next);
      slide.classList.add("has-image");
    });
    document.querySelectorAll('[data-market-image="' + id + '"]').forEach(function (box) {
      if (box.classList.contains("af-showcase-picture")) {
        box.style.setProperty("--showcase-bg", 'url("' + String(url).replace(/"/g,"%22") + '")');
      }
      var cur = box.querySelector("img.af-photo");
      if (cur) { cur.onload = function () { fitMedia(box, cur); }; if (cur.getAttribute("src") !== url) cur.src = url; else fitMedia(box, cur); return; }
      var im = new Image(); im.className = "af-photo"; im.alt = box.dataset.alt || "Produit AfriFlow"; im.src = url;
      im.onload = function () { if (!box.isConnected) return; fitMedia(box, im); box.querySelectorAll(".af-market-fallback, .af-showcase-placeholder").forEach(function (n) { n.remove(); }); box.insertBefore(im, box.firstChild); };
    });
  }
  var marketImageObserver=null,marketImagePending=new Map();
  function disconnectMarketImageObserver(){
    if(marketImageObserver)marketImageObserver.disconnect();
    marketImageObserver=null;
  }
  function marketImageOwner(){return typeof window==="undefined"?"":String(window.loggedUserEmail||"").toLowerCase();}
  function requestMarketImage(p,rotation,force){
    if(!p||(!force&&state.imgs[p.id]))return;
    var request=catalogRequest,context=state.context,owner=marketImageOwner();
    var pending=marketImagePending.get(p.id);
    if(pending&&pending.request===request&&pending.context===context&&pending.owner===owner)return;
    var token={request:request,context:context,owner:owner};
    marketImagePending.set(p.id,token);
    resolveImage(p,rotation||0).then(function(url){
      if(request!==catalogRequest||context!==state.context||owner!==marketImageOwner())return;
      if(url){applyImage(p.id,url);return;}
      if(!isAdmin()||publicMode()||!state.imgErr[p.id])return;
      // A missing photo must not replace the catalogue or reset an open form.
      document.querySelectorAll('[data-market-image="'+p.id+'"] .af-market-fallback').forEach(function(fallback){
        var hint=fallback.querySelector(".af-fb-hint");
        if(!hint){hint=document.createElement("small");hint.className="af-fb-hint";fallback.appendChild(hint);}
        hint.textContent="Photo non chargée (visible par vous seul) : "+state.imgErr[p.id];
      });
    }).catch(function(){}).finally(function(){
      if(marketImagePending.get(p.id)===token)marketImagePending.delete(p.id);
    });
  }
  function observeMarketImages(){
    if(typeof IntersectionObserver!=="function")return false;
    disconnectMarketImageObserver();
    var request=catalogRequest,context=state.context,owner=marketImageOwner();
    function current(){return request===catalogRequest&&context===state.context&&owner===marketImageOwner();}
    function load(node){
      if(!current()||!node.isConnected)return;
      var id=node.dataset.marketImage||node.dataset.marketHero;
      var p=productById(id);
      if(!p||!state.products.some(function(row){return row.id===id;})&&(!isAdmin()||publicMode()))return;
      requestMarketImage(p,0,false);
    }
    var observer=new IntersectionObserver(function(entries){
      if(marketImageObserver!==observer||!current())return;
      entries.forEach(function(entry){
        if(!entry.isIntersecting)return;
        observer.unobserve(entry.target);load(entry.target);
      });
    },{root:null,rootMargin:"160px 80px",threshold:0});
    marketImageObserver=observer;
    document.querySelectorAll("[data-market-image], .af-product-slide.on[data-market-hero]").forEach(function(node){
      if(!node.isConnected)return;
      var id=node.dataset.marketImage||node.dataset.marketHero;
      if(!id||state.imgs[id])return;
      var r=node.getBoundingClientRect();
      // Visible images and open detail dialogs do not wait for the observer.
      if(r.width>0&&r.height>0&&r.bottom>0&&r.right>0&&r.top<window.innerHeight&&r.left<window.innerWidth)load(node);
      else observer.observe(node);
    });
    return true;
  }
  function loadInitialImages(){
    if(observeMarketImages())return;
    // Compatibility fallback for browsers without IntersectionObserver.
    /* Only load the first visible cards. Loading every Dropbox link repeatedly
       made a large catalogue perform needless requests on every ten-second turn. */
    // Include all visible welcome-panel headlines, even when they fall beyond
    // the initial catalogue slice. Images still resolve through the secured media API.
    var visibleNews = state.context.kind !== "public" ? state.products.filter(function (item) {
      return isAnnouncement(item) &&
        (item.category === "Actualités mondiales" || item.category === "Veille agroalimentaire");
    }).slice(0, 3) : [];
    var batch = state.products.slice(0, 8).concat(visibleNews.filter(function (item) {
      return !state.products.slice(0, 8).some(function (p) { return p.id === item.id; });
    }));
    // Promotional cards may show products outside the initial eight cards.
    var additional = state.products.filter(function (item) {
      return !isAnnouncement(item) && (item.is_active !== false);
    }).slice(0, 12);
    additional=additional.concat(state.products.filter(isAnnouncement).slice(0,6).filter(function(item){return item.original_path}));
    additional.forEach(function (item) {
      if (!batch.some(function (p) { return p.id === item.id; })) batch.push(item);
    });
    batch.forEach(function(p){requestMarketImage(p,0,false);});
  }
  function rotateVisibleHero(){
    var slide=document.querySelector(".af-product-slide.on[data-market-hero]");
    if(!slide)return;
    var p=productById(slide.dataset.marketHero);if(!p)return;
    if(typeof IntersectionObserver==="function"){
      var r=slide.getBoundingClientRect();
      if(r.width<=0||r.height<=0||r.bottom< -160||r.top>window.innerHeight+160||r.right< -80||r.left>window.innerWidth+80){
        if(marketImageObserver)marketImageObserver.observe(slide);
        return;
      }
    }
    requestMarketImage(p,state.rotationStep,true);
  }
  function scheduleImages() {
    loadInitialImages();
    if (!state.rotationTimer) state.rotationTimer = setInterval(function () {
      if (!document.body.classList.contains("af-market-mode") || document.hidden) return;
      state.rotationStep += 1; rotateVisibleHero();
    }, 10000);
  }

  /* ---------- Bandeau éditable ---------- */
  async function loadHero() {
    if (!sb()) return;
    try {
      var r = await sb().from("afriflow_state").select("value").eq("key", HERO_KEY).maybeSingle();
      if (r.data && r.data.value && JSON.stringify(r.data.value) !== JSON.stringify(state.hero)) {
        state.hero = r.data.value;
        try { localStorage.setItem(HERO_LS, JSON.stringify(state.hero)); } catch (error) {}
        if (!el("afModal")) render();
      }
    } catch (error) {}
  }
  function shrink(file, cb) {
    var fr = new FileReader();
    fr.onload = function () {
      var im = new Image();
      im.onload = function () {
        var k = Math.min(1, 1600 / Math.max(im.width, im.height)), c = document.createElement("canvas");
        c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
        var q = 0.8, d = c.toDataURL("image/jpeg", q); while (d.length > 600000 && q > 0.35) { q -= 0.1; d = c.toDataURL("image/jpeg", q); } cb(d);
      };
      im.onerror = function () { notice("Image illisible."); }; im.src = fr.result;
    };
    fr.readAsDataURL(file);
  }
  function heroEditor() {
    if (!isAdmin()) return;
    var img = state.hero.img || "";
    var m = modal('<h3>Modifier le bandeau</h3><label for="afhT">Titre</label><input type="text" id="afhT" maxlength="90" autocomplete="off"><label for="afhF">Image de fond (facultatif)</label><input type="file" id="afhF" accept="image/*"><div id="afhP"></div><div class="af-actions"><button type="button" class="af-market-primary" id="afhOk">Enregistrer</button><button type="button" class="af-market-secondary" id="afhNo">Annuler</button><button type="button" class="af-market-secondary" id="afhRm">Retirer l’image</button><button type="button" class="af-market-secondary" id="afhRs">Texte d’origine</button></div>');
    var T = m.querySelector("#afhT"); T.value = state.hero.title || DEF_TITLE;
    function prev() { m.querySelector("#afhP").innerHTML = okImg(img) ? '<img class="af-hero-prev" src="' + img + '" alt="">' : ""; } prev();
    m.querySelector("#afhF").onchange = function () { var f = this.files[0]; if (f) shrink(f, function (d) { img = d; prev(); }); };
    m.querySelector("#afhRm").onclick = function () { img = ""; prev(); };
    m.querySelector("#afhRs").onclick = function () { T.value = DEF_TITLE; };
    m.querySelector("#afhNo").onclick = closeModal;
    m.querySelector("#afhOk").onclick = async function () {
      var b = this; b.disabled = true;
      var t = T.value.trim();
      state.hero = { title: t === DEF_TITLE ? "" : t, img: img, at: Date.now() };
      try { localStorage.setItem(HERO_LS, JSON.stringify(state.hero)); } catch (error) {}
      try {
        var r = await sb().from("afriflow_state").upsert({ key: HERO_KEY, value: state.hero, updated_at: new Date().toISOString() });
        if (r.error) throw r.error; notice("Bandeau enregistré pour tous les visiteurs.");
      } catch (error) { notice("Enregistré sur cet appareil seulement : " + (error.message || error)); }
      closeModal(); render();
    };
    T.focus();
  }

  /* ---------- Fenêtres ---------- */
  var modalReturnFocus=null;
  function modal(html) {
    var previous=el("afModal");
    if(!previous)modalReturnFocus=document.activeElement;
    else previous.remove();
    var m = document.createElement("div"); m.className = "af-modal"; m.id = "afModal";
    m.innerHTML = '<div class="af-modal-box" role="dialog" aria-modal="true" tabindex="-1">' + html + "</div>";
    var box=m.querySelector(".af-modal-box"),heading=box.querySelector("h2,h3,h4");
    if(heading){heading.id="afModalTitle";box.setAttribute("aria-labelledby",heading.id);}else box.setAttribute("aria-label","Fenêtre AfriFlow");
    m.addEventListener("click", function (e) { if (e.target === m) closeModal(); });
    document.body.appendChild(m);
    document.body.classList.add("af-market-dialog-open");
    requestAnimationFrame(function(){if(!m.isConnected||m.contains(document.activeElement))return;(m.querySelector(".af-modal-x")||box).focus({preventScroll:true});});
    return m;
  }
  function closeModal() {
    var m=el("afModal");if(!m)return;m.remove();document.body.classList.remove("af-market-dialog-open");
    if(modalReturnFocus&&modalReturnFocus.isConnected)modalReturnFocus.focus({preventScroll:true});modalReturnFocus=null;
  }
  document.addEventListener("keydown", function(e){
    var m=el("afModal");if(!m)return;
    if(e.key==="Escape"){e.preventDefault();closeModal();return;}
    if(e.key!=="Tab")return;
    var nodes=Array.from(m.querySelectorAll('button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex="0"]')).filter(function(n){return n.getClientRects().length>0;});
    if(!nodes.length){e.preventDefault();m.querySelector(".af-modal-box").focus();return;}
    var first=nodes[0],last=nodes[nodes.length-1],active=document.activeElement;
    if(!m.contains(active)||e.shiftKey&&active===first||!e.shiftKey&&active===last){e.preventDefault();(e.shiftKey?last:first).focus();}
  });

  function announcementSources(p) {
    var raw = p && p.news_sources;
    var articles = Array.isArray(raw) ? raw : raw && Array.isArray(raw.articles) ? raw.articles : [];
    var seen = {};
    var links = articles.filter(function (item) {
      var url = item && String(item.url || "").trim();
      if (!/^https:\/\//i.test(url) || seen[url]) return false;
      seen[url] = true;
      return true;
    }).slice(0, 5);
    if (!links.length) return "";
    return '<section class="af-news-sources" aria-label="Sources des informations"><h3>Sources et articles d’origine</h3><p>Ce bulletin est une synthèse AfriFlow des titres publiés par les médias cités, et non une reproduction intégrale de leurs articles.</p><ul>'
      + links.map(function (item, index) {
          var label = String(item.domain || "Source") + " — " + String(item.title || "Lire l’article original");
          return '<li><a href="' + esc(String(item.url).trim()) + '" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">' + esc(label) + ' ↗</a></li>';
        }).join("")
      + '</ul></section>';
  }
  function openDetail(p) {
    if(publicMode()&&!isAnnouncement(p)){if(publicListed(p))showPublicOffer(p);return;}
    if (isAnnouncement(p)) {
      var announcementVisual = p.original_path ? '<div class="af-media" data-market-image="' + esc(p.id) + '" data-alt="' + esc(p.name) + '">' + media(p) + '</div>' : '<div class="af-media af-announcement-placeholder"><img src="logo.svg?v=2" alt=""><span>Veille AfriFlow</span><small>Illustration en préparation</small></div>';
      var announcement = modal('<button type="button" class="af-modal-x" aria-label="Fermer">×</button><div class="af-detail af-announcement-detail">' + announcementVisual + '<div class="af-detail-body"><span class="af-product-cat">ACTUALITÉ AFRIFLOW</span>' + relevantBell(p) + '<h2>' + esc(p.name) + '</h2><p>' + esc(p.description || "") + '</p>' + announcementSources(p) + '<div class="af-actions"><button type="button" class="af-market-secondary" data-x>Fermer</button></div></div></div>');
      announcement.querySelector(".af-modal-x").onclick = closeModal; announcement.querySelector("[data-x]").onclick = closeModal; if (p.original_path) requestMarketImage(p,0,false); return;
    }
    var discount = discountPercent(p), facts = salesFacts(p);
    var available = inStock(p), min=Math.max(1,Math.ceil(Number(p.minimum_order_quantity)||1)), priced=hasUnitPrice(p);
    var m = modal('<button type="button" class="af-modal-x" aria-label="Fermer">×</button><div class="af-detail' + (available ? '' : ' is-out-of-stock') + '"><div class="af-media" data-market-image="' + esc(p.id) + '" data-alt="' + esc(p.name) + '">' + media(p) + (available ? '' : '<span class="af-stock-badge">Rupture de stock</span>') + '</div><div class="af-detail-body">' + (p.promotion_label || discount ? '<span class="af-promo">' + esc(p.promotion_label || "Offre spéciale") + '</span>' : '') + '<div class="af-product-cat">' + esc(p.category) + "</div><h2>" + esc(p.name) + '</h2><div class="af-price-line"><div class="af-product-price">' + esc(hasUnitPrice(p)?formatPrice(p.price, p.currency):"Prix sur devis") + "</div>" + (discount ? '<span class="af-old-price">' + esc(formatPrice(p.compare_at_price, p.currency)) + '</span><span class="af-discount">-' + discount + '%</span>' : '') + '</div><p>' + esc(p.description || "Produit sélectionné par AfriFlow.") + '</p>' + (facts.length ? '<ul class="af-sales-facts">' + facts.map(function (fact) { return '<li>' + esc(fact) + '</li>'; }).join('') + '</ul>' : '') + (available&&priced?'<div class="af-detail-order"><label for="afDetailQty">Quantité (minimum '+min+')</label><input id="afDetailQty" type="number" min="'+min+'" max="1000000" step="1" value="'+Math.max(min,Number(state.wantedUnits)||min)+'" inputmode="numeric"><p id="afDetailTotal" role="status">Sous-total indicatif : '+esc(formatPrice(Number(p.price)*Math.max(min,Number(state.wantedUnits)||min),p.currency))+'</p><button type="button" class="af-market-primary" id="afDetailAdd">Ajouter au panier</button></div>':'') + '<div class="af-actions">' + (available ? '<button type="button" class="af-market-secondary" data-q>Demander un devis</button>' : '<span class="af-stock-note">Indisponible pour le moment</span>') + '<button type="button" class="af-market-secondary" data-x>Fermer</button></div></div></div>');
    m.querySelector(".af-modal-x").onclick = closeModal; m.querySelector("[data-x]").onclick = closeModal;
    requestMarketImage(p,0,false);
    var quote = m.querySelector("[data-q]"); if (quote) quote.onclick = function () {
      if(qty&&!qty.reportValidity())return;
      closeModal();openQuote(p,qty?qty.value:state.wantedUnits);
    };
    var qty=m.querySelector("#afDetailQty"),add=m.querySelector("#afDetailAdd");if(qty&&add){qty.oninput=function(){var q=Number(qty.value),valid=qty.checkValidity()&&Number.isSafeInteger(q)&&q>=min;add.disabled=!valid;m.querySelector("#afDetailTotal").textContent=valid?"Sous-total indicatif : "+formatPrice(Number(p.price)*q,p.currency):"Quantité minimale : "+min;};add.onclick=function(){if(!qty.reportValidity())return;addToCart(p,Number(qty.value));closeModal();};}
  }
  function openQuote(p, quantity) {
    if(inCustomerPreview())return notice("Aucune demande n’est envoyée depuis la vue client de prévisualisation.");
    if (!inStock(p)) { notice("Ce produit est actuellement en rupture de stock."); return; }
    if (state.context.kind === "public") { notice("Identifiez-vous uniquement pour envoyer votre devis et recevoir la réponse."); openAuth(); return; }
    var m = modal('<button type="button" class="af-modal-x" aria-label="Fermer">×</button><h3>Demander un devis</h3><p class="af-quote-prod">' + esc(p.name) + '</p><label for="afqQ">Quantité souhaitée</label><input id="afqQ" type="text" maxlength="60" placeholder="Ex. 200 sachets"><label for="afqM">Message</label><textarea id="afqM" rows="4" maxlength="1500" placeholder="Pays de livraison, délais, questions…"></textarea><div class="af-actions"><button type="button" class="af-market-primary" id="afqGo">Envoyer ma demande</button><button type="button" class="af-market-secondary" id="afqNo">Annuler</button></div>');
    m.querySelector(".af-modal-x").onclick = closeModal; m.querySelector("#afqNo").onclick = closeModal;
    m.querySelector("#afqQ").value=quantity||state.wantedUnits||"";
    m.querySelector("#afqGo").onclick = async function () {
      var b = this; b.disabled = true;
      try {
        var request = { productId: p.id, qty: m.querySelector("#afqQ").value.trim(), message: m.querySelector("#afqM").value.trim() };
        var r = await sb().functions.invoke("afriflow-market-quote", { body: request });
        if (r.error) { var details = ""; try { details = (await r.error.context.json()).error || ""; } catch (ignore) {} throw new Error(details || r.error.message); }
        if (r.data && r.data.error) throw new Error(r.data.error);
        privacy.track('generate_lead'); closeModal(); notice("Demande envoyée à AfriFlow. L’équipe a reçu une alerte urgente et vous répondra rapidement.");
      } catch (error) { b.disabled = false; notice("Envoi impossible : " + (error.message || error)); }
    };
  }

  /* ---------- Portail commercial partenaire ---------- */
  async function partnerCall(action, body) {
    var result = await sb().functions.invoke("afriflow-partner-portal", { body: Object.assign({ action: action }, body || {}) });
    if (result.error) { var message = result.error.message || "Service partenaire indisponible"; try { var details = await result.error.context.json(); message = details.error || message; } catch (ignore) {} throw new Error(message); }
    if (result.data && result.data.error) throw new Error(result.data.error);
    return result.data;
  }
  function partnerMoney(amount, currency) { return formatPrice(amount, currency || "XOF"); }
  function partnerStatus(status) {
    var labels = { requested: "À valider", approved: "Validée", supplied: "Prête à vendre", rejected: "Refusée", closed: "Clôturée", pending_review: "À contrôler", validated: "Validée", settled: "Réglée" };
    return '<span class="af-market-tag ' + esc(status) + '">' + esc(labels[status] || status) + "</span>";
  }

  function disputeType(v){
    return ({qualite:"Qualité",quantite:"Quantité",livraison:"Livraison",emballage:"Emballage",tracabilite:"Traçabilité",autre:"Autre"})[v]||v;
  }
  function disputeStatus(v){
    return ({open:"Ouverte",in_review:"En cours d’examen",resolved:"Résolue",rejected:"Non retenue"})[v]||v;
  }
  function partnerTraceHtml(orders,reports,products){
    return '<section class="af-partner-card af-trace" aria-label="Traçabilité des allocations"><h2>Traçabilité des produits</h2><p>Informations vérifiées dans les demandes et déclarations AfriFlow. Une étape non enregistrée n’est pas présentée comme réalisée.</p>'
      +(orders.length?orders.map(function(o){
        var p=products.filter(function(x){return x.id===o.product_id})[0]||((Array.isArray(o.product)?o.product[0]:o.product)||{});
        var sales=reports.filter(function(r){return r.order_id===o.id});
        var qty=sales.filter(function(r){return r.status!=="rejected"}).reduce(function(n,r){return n+Number(r.quantity_sold||0)},0);
        return '<details class="af-trace-item"><summary><b>'+esc(p.name||"Produit")+'</b> · '+esc(String(o.quantity_requested||0))+' unités · '+partnerStatus(o.status)+'</summary>'
          +'<div class="af-trace-meta"><span>Identifiant allocation : <code>'+esc(o.id)+'</code></span><span>Origine déclarée : '+esc(p.origin_country||"Non renseignée")+'</span><span>Numéro de lot : non renseigné dans le système actuel</span><span>Quantités vendues déclarées (hors rejets) : '+esc(qty)+'</span></div>'
          +'<ol class="af-trace-steps"><li>Demande enregistrée : '+esc(new Date(o.created_at).toLocaleString("fr-FR"))+'</li>'
          +'<li>Statut actuel : '+esc(partnerStatus(o.status).replace(/<[^>]*>/g,""))+' (dernière mise à jour : '+esc(new Date(o.updated_at||o.created_at).toLocaleString("fr-FR"))+')</li>'
          +sales.map(function(r){return '<li>Vente déclarée le '+esc(new Date(r.created_at).toLocaleString("fr-FR"))+' · '+esc(r.quantity_sold)+' unités · '+partnerStatus(r.status)+'</li>'}).join("")
          +'</ol><p><small>Les dates détaillées de préparation, transport et livraison ne sont pas encore renseignées.</small></p></details>';
      }).join(""):'<p>Aucune allocation à tracer.</p>')+'</section>';
  }
  function partnerAnalyticsHtml(reports,orders){
    function rawMoney(n,c){
      try{return new Intl.NumberFormat("fr-FR",{style:"currency",currency:c,maximumFractionDigits:c==="XOF"||c==="XAF"?0:2}).format(n)}
      catch(e){return Number(n).toLocaleString("fr-FR")+" "+c}
    }
    var accepted=reports.filter(function(r){return r.status!=="rejected"});
    var currencies={};accepted.forEach(function(r){currencies[r.currency||"XOF"]=true});
    var codes=Object.keys(currencies);
    var code=codes.length===1?codes[0]:null;
    var rows=[],now=new Date();
    for(var i=5;i>=0;i--){
      var d=new Date(now.getFullYear(),now.getMonth()-i,1),year=d.getFullYear(),month=d.getMonth();
      var sample=code?accepted.filter(function(r){var x=new Date(r.created_at);return (r.currency||"XOF")===code&&x.getFullYear()===year&&x.getMonth()===month}):[];
      rows.push({label:d.toLocaleDateString("fr-FR",{month:"short"}),total:sample.reduce(function(n,r){return n+Number(r.gross_amount||0)},0)});
    }
    var max=Math.max(1,...rows.map(function(r){return r.total}));
    return '<section class="af-partner-card af-analytics"><h2>Tableau de bord commercial</h2><div class="af-analytics-stats"><span><b>'+orders.length+'</b> Allocations</span><span><b>'+reports.length+'</b> Déclarations de ventes</span><span><b>'+reports.filter(function(r){return r.status==="pending_review"}).length+'</b> En contrôle</span></div>'
      +(code?'<h3>Évolution mensuelle des ventes déclarées ('+esc(code)+')</h3><div class="af-chart" role="img" aria-label="Chiffre d’affaires déclaré des six derniers mois"><div class="af-chart-bars">'
        +rows.map(function(r){return '<div class="af-chart-col" title="'+esc(r.label)+' : '+esc(rawMoney(r.total,code))+'"><span>'+esc(r.total?rawMoney(r.total,code):"0")+'</span><div class="af-chart-bar" style="height:'+Math.max(3,Math.round(r.total/max*110))+'px"></div><small>'+esc(r.label)+'</small></div>'}).join("")+'</div></div>'
        :'<p>Graphique monétaire indisponible : aucune vente enregistrée ou plusieurs devises différentes. Les montants ne sont pas additionnés entre devises.</p>')
      +'<small>Indicateurs calculés uniquement à partir des allocations et ventes déclarées dans AfriFlow ; ils ne remplacent pas une comptabilité validée.</small></section>';
  }
  function partnerDisputesHtml(orders,products){
    var opts=orders.map(function(o){
      var p=products.filter(function(x){return x.id===o.product_id})[0]||((Array.isArray(o.product)?o.product[0]:o.product)||{});
      return '<option value="'+esc(o.id)+'">'+esc(p.name||"Produit")+' · '+esc(o.quantity_requested)+' unités</option>';
    }).join("");
    return '<section class="af-partner-card af-disputes af-partner-section" id="afPartnerDisputeSection"><div class="af-dispute-title"><span class="af-dispute-mark" aria-hidden="true">'+icon("alert")+'</span><div><h2>Signaler un problème de produit</h2><p>Votre signalement est confidentiel et suivi par AfriFlow.</p></div></div><p>Contestez un défaut de qualité, de quantité, d’emballage, de livraison ou de traçabilité. AfriFlow répondra dans votre espace.</p>'
      +'<form id="afPartnerDisputeForm"><label>Allocation concernée<select name="orderId" required><option value="">Choisir une allocation</option>'+opts+'</select></label>'
      +'<label>Nature du problème<select name="category" required><option value="qualite">Qualité du produit</option><option value="quantite">Quantité manquante</option><option value="livraison">Livraison ou transport</option><option value="emballage">Emballage endommagé</option><option value="tracabilite">Origine / lot / traçabilité</option><option value="autre">Autre</option></select></label>'
      +'<label>Référence du lot, si connue<input name="batch" maxlength="100" placeholder="Facultatif — code imprimé sur le sachet"></label>'
      +'<label>Expliquez précisément le problème<textarea name="description" required minlength="15" maxlength="3000" rows="4" placeholder="Produit, quantité, défaut constaté, date, conséquences…"></textarea></label>'
      +'<label class="af-dispute-attachments">Photos ou vidéos du produit (facultatif)<input type="file" name="evidence" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm" multiple><small>Jusqu’à 3 fichiers, 25 Mo maximum chacun. Les pièces sont conservées de manière sécurisée par AfriFlow. Seuls le partenaire concerné et l’administration autorisée peuvent y accéder.</small></label>'
      +'<p class="af-partner-form-status" id="afPartnerDisputeStatus" role="status" aria-live="polite"></p>'
      +'<button type="submit" class="af-market-primary"'+(orders.length?"":" disabled") +'>Envoyer la contestation</button></form>'
      +'<h3>Mes contestations ('+state.disputes.length+')</h3>'
      +(state.disputes.length?state.disputes.map(function(d){return '<article class="af-dispute-entry"><div><b>'+esc(disputeType(d.category))+'</b> · '+esc(disputeStatus(d.status))+'</div><small>'+esc(new Date(d.created_at).toLocaleString("fr-FR"))+' · Allocation '+esc(d.order_id)+'</small><p>'+esc(d.description)+'</p>'+(d.batch_reference?'<small>Lot déclaré : '+esc(d.batch_reference)+'</small>':'')+(d.admin_response?'<p><b>Réponse AfriFlow :</b> '+esc(d.admin_response)+'</p>':'')
        +disputeEvidenceHtml(d.id,state.disputeFiles)+'</article>'}).join(""):'<p>Aucune contestation envoyée.</p>')
      +'</section>';
  }

  async function partnerDropboxCall(body){
    var r=await sb().functions.invoke("afriflow-partner-dropbox",{body:body});
    if(r.error||!r.data||r.data.error)throw new Error(r.data&&r.data.error||r.error&&r.error.message||"Service de fichiers AfriFlow temporairement indisponible");
    return r.data;
  }
  function partnerChunkBase64(bytes){
    var s="";for(var i=0;i<bytes.length;i+=16384)s+=String.fromCharCode.apply(null,bytes.subarray(i,i+16384));
    return btoa(s);
  }
  async function partnerDropboxUpload(disputeId,file,onProgress){
    var fileId=crypto.randomUUID(),size=2*1024*1024,offset=0,ticket="",last=null;
    while(offset<file.size){
      var end=Math.min(file.size,offset+size);
      var bytes=new Uint8Array(await file.slice(offset,end).arrayBuffer());
      var action=!ticket?"upload_start":end===file.size?"upload_finish":"upload_append";
      last=await partnerDropboxCall({action:action,disputeId:disputeId,fileId:fileId,fileName:file.name,mime:file.type,size:file.size,offset:offset,ticket:ticket,data:partnerChunkBase64(bytes)});
      ticket=last.ticket||ticket;offset=end;
      if(onProgress)onProgress(offset,file.size);
    }
    if(last&&last.ticket){
      last=await partnerDropboxCall({action:"upload_finish",disputeId:disputeId,fileId:fileId,fileName:file.name,mime:file.type,size:file.size,offset:file.size,ticket:ticket,data:""});
    }
    return last;
  }
  function disputeEvidenceHtml(disputeId,files){
    var items=(files||[]).filter(function(f){return f.dispute_id===disputeId});
    return items.length?'<div class="af-dispute-evidence-list"><strong>Pièces jointes</strong>'
      +items.map(function(f){return '<button type="button" class="af-dispute-evidence-link" data-dispute-file="'+esc(f.object_path||"")+'" data-dropbox-file="'+esc(f.id||"")+'" data-dispute-id="'+esc(disputeId)+'">'+icon(String(f.content_type||"").startsWith("video/")?"video":"camera")+'<span>'+esc(f.file_name)+'</span>'+'</button>';}).join("")
      +'</div>':"";
  }
  function bindDisputeEvidenceLinks(root){
    if(!root||!sb())return;
    root.querySelectorAll("[data-dispute-file]").forEach(function(button){
      button.onclick=async function(){
        var path=button.dataset.disputeFile;
        var tab=window.open("about:blank","_blank");
        if(tab){tab.opener=null;tab.document.title="Pièce jointe AfriFlow";}
        try{
          var url;
          if(button.dataset.dropboxFile){
            url=(await partnerDropboxCall({action:"download",disputeId:button.dataset.disputeId,fileId:button.dataset.dropboxFile})).url;
          }else{
            var result=await sb().storage.from("afriflow-partner-evidence").createSignedUrl(path,90);
            if(result.error||!result.data||!result.data.signedUrl)throw new Error(result.error&&result.error.message||"Lien indisponible");
            url=result.data.signedUrl;
          }
          if(tab)tab.location.replace(url);
          else window.location.assign(url);
        }catch(error){if(tab)tab.close();notice("Impossible d’ouvrir la pièce : "+error.message);}
      };
    });
  }
  async function loadPartnerDisputes(){
    var context=state.context;
    if(!sb())return;
    var result=await sb().from("afriflow_partner_disputes").select("id,order_id,category,description,batch_reference,status,admin_response,created_at").order("created_at",{ascending:false}).limit(100);
    if(context!==state.context)return;
    if(result.error){notice("Contestations indisponibles : "+result.error.message);return}
    state.disputes=result.data||[];
    var ids=state.disputes.map(function(d){return d.id});
    if(ids.length){
      var media=await Promise.all([
        sb().from("afriflow_partner_dispute_files").select("dispute_id,object_path,file_name,content_type").in("dispute_id",ids),
        sb().from("afriflow_partner_dropbox_files").select("id,dispute_id,dropbox_path,file_name,content_type").in("dispute_id",ids)
      ]);
      if(context!==state.context)return;
      state.disputeFiles=(media[0].data||[]).concat(media[1].data||[]);
      if(media[0].error||media[1].error)notice("Certaines pièces jointes sont indisponibles.");
    }else state.disputeFiles=[];
    if(rolePanel&&roleMode(state.context.market)==="partner_approved")render();
  }
  async function loadAdminDisputes(target){
    var host=el(target);if(!host||!isAdmin()||!sb())return;
    var r=await sb().from("afriflow_partner_disputes").select("id,partner_user_id,order_id,category,description,batch_reference,status,admin_response,created_at").order("created_at",{ascending:false}).limit(150);
    if(r.error){host.textContent="Contestations indisponibles : "+r.error.message;return}
    if(!host.isConnected)return;
    var fileIds=(r.data||[]).map(function(d){return d.id});
    var fileRows=fileIds.length?await Promise.all([
      sb().from("afriflow_partner_dispute_files").select("dispute_id,object_path,file_name,content_type").in("dispute_id",fileIds),
      sb().from("afriflow_partner_dropbox_files").select("id,dispute_id,dropbox_path,file_name,content_type").in("dispute_id",fileIds)
    ]):[{data:[]},{data:[]}];
    state.adminDisputeFiles=(fileRows[0].data||[]).concat(fileRows[1].data||[]);
    host.innerHTML='<h3>Contestations des partenaires ('+r.data.length+')</h3>'
      +(r.data.length?r.data.map(function(d){
        return '<form class="af-dispute-admin" data-dispute="'+esc(d.id)+'"><b>'+esc(disputeType(d.category))+'</b> · '+esc(d.partner_user_id)+'<small>Allocation : '+esc(d.order_id)+' · '+esc(new Date(d.created_at).toLocaleString("fr-FR"))+'</small><p>'+esc(d.description)+'</p>'
        +(d.batch_reference?'<small>Lot indiqué : '+esc(d.batch_reference)+'</small>':'')
        +disputeEvidenceHtml(d.id,state.adminDisputeFiles)
        +'<label>État<select name="status"><option value="open"'+(d.status==="open"?' selected':'')+'>Ouverte</option><option value="in_review"'+(d.status==="in_review"?' selected':'')+'>En cours</option><option value="resolved"'+(d.status==="resolved"?' selected':'')+'>Résolue</option><option value="rejected"'+(d.status==="rejected"?' selected':'')+'>Non retenue</option></select></label>'
        +'<label>Réponse au partenaire<textarea name="response" maxlength="3000" rows="3">'+esc(d.admin_response||"")+'</textarea></label><button type="submit" class="af-market-secondary">Enregistrer la décision</button></form>';
      }).join(""):'<p>Aucune contestation en attente ou enregistrée.</p>');
    bindDisputeEvidenceLinks(host);
    host.querySelectorAll("form[data-dispute]").forEach(function(form){
      form.onsubmit=async function(ev){
        ev.preventDefault();
        var b=form.querySelector("button"),fields=new FormData(form),status=String(fields.get("status")),response=String(fields.get("response")||"").trim();
        if(["resolved","rejected"].includes(status)&&response.length<10){notice("Indiquez une réponse d’au moins 10 caractères pour clôturer.");return}
        b.disabled=true;
        var result=await sb().from("afriflow_partner_disputes").update({status:status,admin_response:response||null}).eq("id",form.dataset.dispute).select("id");
        if(result.error){notice(result.error.message);b.disabled=false;return}
        try{await partnerDropboxCall({action:"archive",disputeId:form.dataset.dispute});}
        catch(error){notice("Décision enregistrée, mais archive Dropbox à synchroniser : "+error.message);}
        notice("Décision enregistrée.");loadAdminDisputes(target);
      };
    });
  }
  function partnerDisplayName() {
    var profile = window.afriMarketSession || {};
    var complete = String(window.USER_NAME || profile.display_name || "").trim();
    if (!complete) complete = [profile.first_name,profile.last_name].filter(Boolean).join(" ").trim();
    return complete || "Partenaire";
  }
  // The commercial market determines the display currency, not the partner's nationality.
  // Never convert settled or pending earnings without a verified exchange rate.
  function partnerMarketCurrency(code, reports) {
    var table = {
      XOF:"BJ BF CI GW ML NE SN TG".split(" "), XAF:"CM CF CG GA GQ TD".split(" "),
      EUR:"AD AT BE CY DE EE ES FI FR GR HR IE IT LT LU LV MC ME MT NL PT SI SK SM VA".split(" "),
      USD:"EC FM MH PA PW SV TL US ZW".split(" "), GBP:["GB"], CAD:["CA"],
      GHS:["GH"], NGN:["NG"], GMD:["GM"], GNF:["GN"], SLL:["SL"], LRD:["LR"],
      DZD:["DZ"], MAD:["MA"], TND:["TN"], LYD:["LY"], EGP:["EG"], SDG:["SD"],
      ETB:["ET"], ERN:["ER"], DJF:["DJ"], SOS:["SO"], KES:["KE"], UGX:["UG"], TZS:["TZ"],
      RWF:["RW"], BIF:["BI"], CDF:["CD"], AOA:["AO"], ZMW:["ZM"], MWK:["MW"], MZN:["MZ"],
      ZAR:["ZA"], NAD:["NA"], BWP:["BW"], SZL:["SZ"], LSL:["LS"], MGA:["MG"], MUR:["MU"],
      SCR:["SC"], CVE:["CV"], STN:["ST"], KMF:["KM"], SSP:["SS"], MRU:["MR"], KWD:["KW"],
      AED:["AE"], CNY:["CN"], JPY:["JP"], INR:["IN"], BRL:["BR"], CHF:["CH"], AUD:["AU"],
      NZD:["NZ"], TRY:["TR"], RUB:["RU"], KRW:["KR"], SAR:["SA"], QAR:["QA"]
    };
    var iso=String(code||"").toUpperCase();
    var currency=Object.keys(table).filter(function(key){return table[key].indexOf(iso)>-1;})[0];
    if(currency)return currency;
    var fromSales = Array.from(new Set((reports||[]).map(function(r){return String(r.currency||"").toUpperCase();}).filter(function(value){return /^[A-Z]{3}$/.test(value);})));
    return fromSales.length===1 ? fromSales[0] : null;
  }
  function partnerEarningsHtml(reports, statuses, marketCurrency) {
    var totals=Object.create(null);
    reports.filter(function(r){return statuses.indexOf(r.status)>-1;}).forEach(function(r){
      var currency=String(r.currency||marketCurrency||"").toUpperCase();
      var amount=Number(r.partner_net_amount);
      if(!/^[A-Z]{3}$/.test(currency)||!Number.isFinite(amount)||amount<0)return;
      totals[currency]=(totals[currency]||0)+amount;
    });
    var currencies=Object.keys(totals).sort(function(a,b){return (a===marketCurrency?-1:0)-(b===marketCurrency?-1:0)||a.localeCompare(b);});
    if(!currencies.length){
      return marketCurrency ? '<span class="af-partner-money-line">'+esc(partnerFormatEarnings(0,marketCurrency))+'</span>'
        : '<span class="af-partner-money-line">Devise du marché non renseignée</span>';
    }
    return currencies.map(function(currency){
      return '<span class="af-partner-money-line">'+esc(partnerFormatEarnings(totals[currency],currency))+'</span>';
    }).join("");
  }
  function partnerFormatEarnings(amount, currency){
    var n=Number(amount)||0,decimals=["XOF","XAF","GNF","DJF","KMF","RWF","UGX","JPY","KRW"].indexOf(currency)>-1?0:2;
    var digits=new Intl.NumberFormat("fr-FR",{minimumFractionDigits:0,maximumFractionDigits:decimals}).format(n);
    return digits+" "+(currency==="XOF"||currency==="XAF"?"FCFA":currency);
  }
  function assignedPartnerMarket() {
    var market = state.partner && state.partner.market;
    return {
      name: market && typeof market.market_name==="string" && market.market_name.trim() ? market.market_name.trim() : (state.partner ? "Marché non attribué" : "Chargement du marché…"),
      code: market && /^[A-Z]{2}$/.test(String(market.country_code||"").toUpperCase()) ? String(market.country_code).toUpperCase() : ""
    };
  }
  function partnerLandingHeader() {
    var data=state.partner,reports=data&&data.enabled&&Array.isArray(data.reports)?data.reports:[];
    var market=assignedPartnerMarket(), currency=partnerMarketCurrency(market.code,reports);
    var ready=Boolean(data&&data.enabled), toValidate=partnerEarningsHtml(reports,["pending_review"],currency);
    var validated=partnerEarningsHtml(reports,["validated"],currency);
    return '<section class="af-partner-landing" aria-label="Tableau de bord partenaire">' + catsHtml()
      + '<div class="af-partner-wallet" aria-label="Solde commercial du partenaire">'
      + '<div class="af-partner-wallet-top"><img class="af-partner-company-logo" src="logo.svg?v=2" alt="AfriFlow" loading="lazy"><span class="af-partner-market-tag" aria-label="Marché attribué">'+esc(market.name)+'</span></div>'
      + '<div class="af-partner-wallet-body">'
      + '<h2>Vos gains sur ventes</h2>'
      + '<div class="af-partner-wallet-value" data-af-partner-amount>'+(ready?toValidate:'<span class="af-partner-money-line">Chargement des ventes…</span>')+'</div>'
      + '<p>Part partenaire des ventes déclarées, en attente de validation par AfriFlow.</p>'
      + '<div class="af-partner-wallet-pending"><span>Validé<small>Part partenaire des ventes validées par AfriFlow, non encore réglées</small></span><strong>'+(ready?validated:'—')+'</strong></div>'
      + '</div></div>'
      + '<div class="af-partner-welcome" aria-label="Accueil du partenaire"><div class="af-partner-identity"><strong class="af-partner-full-name">'+esc(partnerDisplayName())+'</strong></div>'
      + '<h1 class="af-partner-welcome-title" aria-label="Bienvenue"><span class="af-welcome-animated af-partner-welcome-word" lang="fr" aria-hidden="true">Bienvenue</span></h1>'
      + '<button type="button" data-market-scroll="products" class="af-role-browse">Explorer les produits →</button><div class="af-partner-welcome-logo" id="afPartnerCountryLogo"><img src="logo.svg?v=2" alt="Logo officiel AfriFlow" loading="lazy"></div></div>'
      + '</section>';
  }
  function partnerLandingProducts() {
    var products=filteredProducts().filter(function(item){return !isAnnouncement(item);});
    return '<section class="af-partner-catalog" aria-label="Produits AfriFlow"><div class="af-market-section-head" id="afProductsTop"><h2>Nos produits AfriFlow</h2><p>Découvrez les références disponibles à la vente.</p></div>'
      + productsHtml(products) + '</section>';
  }
  function partnerContent() {
    var data = state.partner;
    if (!data) return '<section class="af-market-wait"><h1>Préparation de votre espace partenaire</h1><p>Nous vérifions vos conditions commerciales sécurisées…</p></section>';
    if (!data.enabled) return '<section class="af-market-wait"><h1>Votre partenariat attend validation</h1><p>AfriFlow doit d’abord définir votre pourcentage commercial et activer votre accès. Vos droits de partenaire ne sont jamais attribués automatiquement.</p><button type="button" class="af-market-secondary" id="afPartnerRefresh">Actualiser</button></section>';
    var terms = data.terms || {}, orders = data.orders || [], reports = data.reports || [], products = data.products || [];
    var pending = reports.filter(function (report) { return report.status === "pending_review"; });
    var accepted=reports.filter(function(report){return report.status!=="rejected"});
    function reportTotal(rows,field){
      var currencies=new Set(rows.map(function(report){return report.currency||"XOF"}));
      if(currencies.size>1)return "Plusieurs devises";
      var total=rows.reduce(function(sum,report){return sum+Number(report[field]||0)},0);
      return partnerMoney(total,rows.length?rows[0].currency||"XOF":"XOF");
    }
    var grossText=reportTotal(accepted,"gross_amount");
    var dueText=reportTotal(accepted.filter(function(report){return report.status!=="settled"}),"afriflow_amount");
    var sellable = orders.filter(function (order) { return order.status === "approved" || order.status === "supplied"; });
    var productOpts = products.map(function (product) { return '<option value="' + esc(product.id) + '">' + esc(product.name) + ' · ' + esc(partnerFormatEarnings(product.price,product.currency||"XOF")) + '</option>'; }).join("");
    var orderOpts = sellable.map(function (order) { var product = Array.isArray(order.product) ? order.product[0] : order.product; return '<option value="' + esc(order.id) + '">' + esc(product && product.name || "Produit") + ' · allocation ' + esc(order.quantity_requested) + ' unités</option>'; }).join("");
    var simulatorOpts=products.map(function(product){return '<option value="'+esc(product.id)+'">'+esc(product.name)+' · '+esc(partnerFormatEarnings(product.price,product.currency||"XOF"))+'</option>'}).join("");
    return '<section class="af-partner-portal" id="afPartnerActivity"><div class="af-partner-portal-intro"><h2>Votre activité commerciale</h2><p>Préparez les allocations, déclarez vos ventes et consultez vos résultats.</p><span>Part AfriFlow : ' + esc(Number(terms.commission_rate || 0).toLocaleString("fr-FR")) + ' %</span></div>'
      + '<div class="af-partner-kpis"><article><small>Chiffre d’affaires déclaré</small><b>' + esc(grossText) + '</b><span>Toutes ventes hors refus</span></article><article><small>À reverser à AfriFlow</small><b>' + esc(dueText) + '</b><span>Selon votre taux personnalisé</span></article><article><small>Déclarations à contrôler</small><b>' + pending.length + '</b><span>AfriFlow est déjà alerté</span></article></div>'
      + '<section class="af-partner-card af-sale-simulator af-partner-section" aria-label="Simulateur de vente"><div class="af-sale-sim-header"><h2>Simuler une vente</h2><span class="af-sim-badge">Simulation · Aucun enregistrement</span></div><p>Testez librement un scénario commercial. Les ventes simulées ne modifient ni les stocks, ni le chiffre d’affaires déclaré, ni les commissions dues. Aucune alerte n’est envoyée.</p>'
      +'<form id="afPartnerSimulator" class="af-partner-sim-form"><label>Produit<select required name="productId"><option value="">Choisir un produit</option>'+simulatorOpts+'</select></label><label>Quantité prévue<input name="quantity" type="number" min="1" max="1000000" step="1" required placeholder="Ex. 50"></label><div class="af-sim-catalog-price"><span>Prix catalogue unitaire</span><strong id="afSimulationCatalogPrice">Sélectionnez un produit</strong><small id="afSimulationFormula">Quantité × prix catalogue = chiffre d’affaires prévisionnel</small></div><div id="afSimulationOutput" class="af-sim-output" role="status" aria-live="polite">Sélectionnez un produit et indiquez la quantité pour obtenir une simulation.</div><button type="submit" class="af-market-secondary af-partner-submit">Calculer la simulation</button></form>'
      +'<small>Les prévisions sont indicatives, hors éventuels frais, taxes, remises ou retours. Pour enregistrer une véritable vente, utilisez la déclaration ci-dessous après validation de votre allocation.</small></section>'
      + '<div class="af-partner-grid"><form class="af-partner-card af-partner-section af-partner-order" id="afPartnerOrder"><h2>1. Préparer une commande</h2><p>Sélectionnez les produits souhaités. AfriFlow valide ensuite votre allocation avant toute vente réelle.</p><label>Produit<select required name="productId"><option value="">Sélectionner un produit</option>' + productOpts + '</select></label><label>Quantité demandée<input required name="quantity" type="number" min="1" step="1" placeholder="Ex. 100"></label><label>Message facultatif<textarea name="note" maxlength="1200" placeholder="Lieu de vente, délai souhaité…"></textarea></label><button type="submit" class="af-market-primary af-partner-submit">Envoyer la demande</button><p class="af-partner-form-status" id="afPartnerOrderStatus" aria-live="polite"></p></form>'
      + '<form class="af-partner-card af-partner-report af-partner-section" id="afPartnerSale"><h2>2. Déclarer une vente réelle</h2><p>Une allocation validée est obligatoire. Le prix unitaire est fixé dans cette allocation, sans saisie manuelle.</p><label>Allocation validée<select required name="orderId"><option value="">Sélectionner une allocation</option>' + orderOpts + '</select></label>'+(sellable.length?"":'<p class="af-sale-not-ready">Aucune allocation validée. Vos demandes doivent être approuvées par AfriFlow avant une déclaration réelle. Le simulateur ci-dessus reste accessible.</p>')+'<div class="af-partner-duo"><label>Quantité vendue<input required name="quantity" type="number" min="1" step="1"></label><div class="af-partner-price-readonly"><span>Prix unitaire d’allocation</span><strong id="afPartnerSaleUnitPrice">Sélectionnez une allocation</strong><small>Fixé lors de la commande, non modifiable</small></div></div><label>Note facultative<textarea name="note" maxlength="1200" placeholder="Canal de vente, précision…"></textarea></label><div id="afPartnerCalc" class="af-partner-calc">Le montant net partenaire et la part AfriFlow seront calculés automatiquement.</div><button type="submit" class="af-market-primary af-partner-submit"' + (sellable.length ? "" : " disabled") + '>Déclarer et alerter</button><p class="af-partner-form-status" id="afPartnerSaleStatus" aria-live="polite"></p></form></div>'
      + '<div class="af-partner-mosaic" id="afPartnerInsights"><div class="af-partner-mosaic-heading"><h2>Suivi et accompagnement</h2><p>Vos résultats, allocations, documents et signalements au même endroit.</p></div>'
      + partnerAnalyticsHtml(reports,orders)
      + partnerTraceHtml(orders,reports,products)
      + partnerDisputesHtml(orders,products)
      + '<section class="af-partner-card af-partner-follow"><h2>Suivi des allocations</h2>' + (orders.length ? '<div class="af-partner-list">' + orders.map(function (order) { var product = Array.isArray(order.product) ? order.product[0] : order.product; return '<article><div><b>' + esc(product && product.name || "Produit") + '</b><small>' + esc(order.quantity_requested) + ' unités demandées · ' + esc(partnerMoney(order.unit_price, order.currency)) + ' / unité</small></div>' + partnerStatus(order.status) + '</article>'; }).join("") + '</div>' : '<p class="af-partner-empty">Aucune demande produit pour le moment.</p>') + '</section>'
      + '<section class="af-partner-card af-partner-follow"><h2>Historique financier</h2>' + (reports.length ? '<div class="af-partner-list">' + reports.map(function (report) { var product = Array.isArray(report.product) ? report.product[0] : report.product; return '<article><div><b>' + esc(product && product.name || "Produit") + '</b><small>' + esc(report.quantity_sold) + ' vendu(s) · CA ' + esc(partnerMoney(report.gross_amount, report.currency)) + ' · net partenaire ' + esc(partnerMoney(report.partner_net_amount, report.currency)) + '</small></div>' + partnerStatus(report.status) + '</article>'; }).join("") + '</div>' : '<p class="af-partner-empty">Vos ventes déclarées apparaîtront ici.</p>') + '</section>'
      + '</div>'
      + (terms.payment_notes ? '<aside class="af-partner-note" aria-label="Conditions financières AfriFlow"><b>Note AfriFlow :</b> ' + esc(terms.payment_notes) + '</aside>' : '') + '</section>';
  }
  async function loadPartnerPortal() {
    if (!sb()) return;
    var context=state.context;
    try { var dashboard=await partnerCall("dashboard");if(context!==state.context)return;state.partner=dashboard;if(rolePanel)render();await loadPartnerDisputes(); }
    catch (error) { if(context!==state.context)return;state.partner = { enabled: false, error: error.message || "Portail indisponible" }; render(); notice(error.message || "Portail partenaire indisponible"); }
  }

  function runPartnerSaleSimulation(){
    var form=el("afPartnerSimulator"),out=el("afSimulationOutput"),data=state.partner;
    if(!form||!out||!data)return;
    var selected=form.querySelector('[name="productId"]').value;
    var product=(data.products||[]).find(function(p){return p.id===selected});
    var rawQty=form.querySelector('[name="quantity"]').value.trim();
    var quantity=Number(rawQty),price=product&&product.price!=null?Number(product.price):NaN;
    var currency=String(product&&product.currency||"XOF").toUpperCase();
    var rate=Number(data.terms&&data.terms.commission_rate);
    var priceBox=el("afSimulationCatalogPrice"),formula=el("afSimulationFormula");
    if(priceBox)priceBox.textContent=product&&Number.isFinite(price)&&price>=0?partnerFormatEarnings(price,currency):"Sélectionnez un produit";
    if(formula)formula.textContent=product&&Number.isSafeInteger(quantity)&&quantity>0&&Number.isFinite(price)&&price>=0
      ?quantity.toLocaleString("fr-FR")+" × "+partnerFormatEarnings(price,currency)+" = "+partnerFormatEarnings(Math.round(quantity*price*100)/100,currency)
      :"Quantité × prix catalogue = chiffre d’affaires prévisionnel";
    if(!product||!rawQty||!Number.isSafeInteger(quantity)||quantity<1||quantity>1000000||!Number.isFinite(price)||price<0||!Number.isFinite(rate)||rate<0||rate>100){
      out.textContent="Sélectionnez un produit et indiquez une quantité valide pour calculer la simulation.";
      return;
    }
    var round=function(n){return Math.round((n+Number.EPSILON)*100)/100};
    var gross=round(quantity*price),share=round(gross*rate/100),net=round(gross-share);
    if(!Number.isFinite(gross)||gross>1000000000000){out.textContent="Montant trop élevé pour cette simulation.";return}
    out.innerHTML='<strong>Simulation — sans enregistrement</strong>'
      +'<div class="af-sim-formula">'+esc(quantity.toLocaleString("fr-FR"))+' × '+esc(partnerFormatEarnings(price,currency))+' = <strong>'+esc(partnerFormatEarnings(gross,currency))+'</strong></div>'
      +'<div class="af-sim-stats"><span>Chiffre d’affaires prévu<b>'+esc(partnerFormatEarnings(gross,currency))+'</b></span><span>Part AfriFlow ('+esc(rate)+' %)<b>'+esc(partnerFormatEarnings(share,currency))+'</b></span><span>Part partenaire ('+esc(round(100-rate))+' %)<b>'+esc(partnerFormatEarnings(net,currency))+'</b></span></div>'
      +'<small>Simulation indicative. Aucun stock, paiement ou montant dû n’a été modifié.</small>';
  }
  function updatePartnerCalculation() {
    var box=el("afPartnerCalc"),form=el("afPartnerSale"),terms=state.partner&&state.partner.terms;
    if(!box||!form||!terms)return;
    var orderId=form.querySelector('[name="orderId"]').value;
    var order=(state.partner&&state.partner.orders||[]).find(function(o){return o.id===orderId&&["approved","supplied"].includes(o.status)});
    var unitBox=el("afPartnerSaleUnitPrice");
    if(!order){
      if(unitBox)unitBox.textContent="Sélectionnez une allocation";
      box.textContent="Sélectionnez une allocation validée pour afficher le calcul.";
      return;
    }
    var unit=Number(order.unit_price),currency=String(order.currency||"XOF").toUpperCase();
    if(unitBox)unitBox.textContent=Number.isFinite(unit)&&unit>=0?partnerFormatEarnings(unit,currency):"Prix indisponible";
    var rawQty=form.querySelector('[name="quantity"]').value;
    var qty=Number(rawQty),rate=Number(terms.commission_rate);
    if(rawQty===""||!Number.isSafeInteger(qty)||qty<1||!Number.isFinite(unit)||unit<0||!Number.isFinite(rate)||rate<0||rate>100){
      box.textContent="Indiquez la quantité vendue pour calculer les montants.";
      return;
    }
    var round=function(n){return Math.round((n+Number.EPSILON)*100)/100};
    var gross=round(qty*unit),share=round(gross*rate/100),net=round(gross-share);
    box.innerHTML='<strong>Calcul de la vente</strong><div class="af-sim-formula">'+esc(qty.toLocaleString("fr-FR"))+' × '+esc(partnerFormatEarnings(unit,currency))+' = <b>'+esc(partnerFormatEarnings(gross,currency))+'</b></div>'
      +'<div class="af-sim-stats"><span>CA déclaré<b>'+esc(partnerFormatEarnings(gross,currency))+'</b></span><span>Part AfriFlow<b>'+esc(partnerFormatEarnings(share,currency))+'</b></span><span>Part partenaire<b>'+esc(partnerFormatEarnings(net,currency))+'</b></span></div>';
  }
  async function accessCall(action,body) {
    var result=await sb().functions.invoke("afriflow-access-admin",{body:Object.assign({action:action},body||{})});
    if(result.error){
      var message=result.error.message||"Service de gestion des accès indisponible";
      try{var details=await result.error.context.json();message=details.error||message;}catch(ignore){}
      throw new Error(message);
    }
    if(result.data&&result.data.error)throw new Error(result.data.error);
    return result.data;
  }
  /* Gestion des comptes : décisions exclusivement exécutées par la fonction admin. */
  async function loadAccessAdmin(targetId) {
    // Reuse the exact same server-controlled approvals in Marketplace and Administration.
    var host=el(targetId||"afAccessAdmin");
    if(!host||!isAdmin()||!sb())return;
    try{
      var data=await accessCall("list");
      if(!host.isConnected)return;
      var users=data.users||[], history=data.history||[];
      var pendingPartners=users.filter(function(u){return u.access_mode==="partner_waiting"});
      var sortedUsers=users.slice().sort(function(a,b){
        return Number(b.access_mode==="partner_waiting")-Number(a.access_mode==="partner_waiting");
      });
      var nClient=users.filter(function(u){return u.access_mode==="client"}).length;
      var nPartner=users.filter(function(u){return u.requested_role==="partner"}).length;
      var nShareholder=users.filter(function(u){return u.requested_role==="shareholder"}).length;
      var legacy=users.filter(function(u){return u.legacy});
      var labels={client:"Client",collaborator:"Ancien collaborateur",partner_waiting:"Partenaire en attente",partner_approved:"Partenaire approuvé",shareholder_pending:"Actionnaire en attente",shareholder_approved:"Actionnaire approuvé"};
      host.innerHTML='<h3>Administration · Gestion des utilisateurs et des accès</h3>'
       +'<p>Demandes de partenariat en attente : <b>'+pendingPartners.length+'</b>. Vérifiez l’identité du demandeur avant de cliquer sur Approuver. Les décisions sont enregistrées côté serveur.</p>'
       +'<p>La connexion Google ne confère aucun droit. Classez les anciens comptes, puis approuvez les demandes vérifiées.</p>'
       +'<div class="af-access-summary"><span>Clients <b>'+nClient+'</b></span><span>Partenaires <b>'+nPartner+'</b></span><span>Actionnaires <b>'+nShareholder+'</b></span><span>Historiques à examiner <b>'+legacy.length+'</b></span></div>'
       +'<label class="af-access-filter">Rechercher un compte<input id="afAccessSearch" type="search" placeholder="Nom ou e-mail" autocomplete="off"></label>'
       +'<div id="afAccessRows">'+(sortedUsers.length?sortedUsers.map(function(u){
         var actions=u.legacy?'<option value="classify_client">Classer Client</option><option value="classify_partner">Classer Partenaire (en attente)</option><option value="classify_shareholder">Classer Actionnaire (en attente)</option>':
           (u.access_mode==="partner_waiting"||u.access_mode==="shareholder_pending"?'<option value="approve">Approuver</option><option value="reject">Refuser / maintenir en attente</option>':
           (u.access_mode==="partner_approved"||u.access_mode==="shareholder_approved"?'<option value="revoke">Révoquer l’accès</option>':""));
         if(["client","partner_waiting","partner_approved"].includes(u.access_mode))actions+='<option value="promote_shareholder">Passer en Actionnaire</option>';
         return '<form class="af-access-user" data-access-user="'+esc(u.user_id)+'" data-search="'+esc(((u.email||"")+" "+(u.name||"")).toLowerCase())+'">'
           +'<div><strong>'+esc(u.email||u.user_id)+'</strong><small>'+esc(u.name||"")+' · '+esc(labels[u.access_mode]||u.access_mode)+'</small></div>'
           +(actions?'<select name="decision" aria-label="Décision pour '+esc(u.email||"ce compte")+'">'+actions+'</select><input name="reason" maxlength="500" placeholder="Motif (recommandé)" aria-label="Motif de décision"><button type="submit" class="af-market-secondary">Appliquer</button>':'<span class="af-partner-enabled">Aucune action nécessaire</span>')
           +'</form>';
       }).join(""):'<p>Aucun utilisateur enregistré.</p>')+'</div>'
       +'<h4>Historique des décisions</h4><div class="af-access-history">'
       +(history.length?history.map(function(h){return '<p><time>'+esc(new Date(h.created_at).toLocaleString("fr-FR"))+'</time> · '+esc(h.action)+' · '+esc(h.previous_access||"—")+' → '+esc(h.new_access)+' · '+esc(h.reason||"Sans motif")+'</p>';}).join(""):'<p>Aucune décision enregistrée.</p>')
       +'</div>';
      if(host.id==="adMarketAccess")window.AfriVersions?.mount(host,users);
      var search=host.querySelector("#afAccessSearch");
      if(search)search.oninput=function(){var value=search.value.trim().toLowerCase();host.querySelectorAll("[data-access-user]").forEach(function(row){row.hidden=!!value&&!row.dataset.search.includes(value);});};
      host.querySelectorAll("form[data-access-user]").forEach(function(form){
        form.onsubmit=async function(event){
          event.preventDefault();
          var fields=new FormData(form), decision=String(fields.get("decision")||"");
          if(!decision)return;
          var button=form.querySelector('button[type="submit"]'),reason=String(fields.get("reason")||"");
          var signature=decision+"|"+reason;
          // Two deliberate clicks, without unsupported window.confirm() in the app.
          if(form.dataset.confirming!==signature){
            form.dataset.confirming=signature;
            button.textContent=decision==="promote_shareholder"?"Confirmer le passage en Actionnaire":"Confirmer la décision";
            button.setAttribute("aria-label","Confirmer "+decision+" pour "+(form.querySelector("strong").textContent||"ce compte"));
            return;
          }
          button.disabled=true;
          try{
            var result=await accessCall("decide",{
              userId:form.dataset.accessUser,decision:decision,reason:reason
            });
            notice(result.message||"Décision enregistrée");loadAccessAdmin(targetId);if(!targetId)loadPartnerAdmin();
          }catch(error){notice(error.message||"Décision impossible");button.disabled=false;}
        };
      });
      host.querySelectorAll("form[data-access-user]").forEach(function(form){
        form.onchange=function(){form.dataset.confirming="";var b=form.querySelector('button[type="submit"]');if(b){b.textContent="Appliquer";b.removeAttribute("aria-label")}};
        var reason=form.querySelector('[name="reason"]');
        if(reason)reason.oninput=form.onchange;
      });
    }catch(error){if(host.isConnected)host.innerHTML='<p class="af-market-error">'+esc(error.message||"Gestion des utilisateurs indisponible")+'</p>';}
  }

  // Commercial conditions shown in both Administration and Marketplace.
  // Saving never approves a partner by itself; the administrator must still
  // explicitly approve the identity through afriflow-access-admin.
  function confirmPartnerRemoval(partner, onRemoved) {
    var dialog=modal('<button type="button" class="af-modal-x" aria-label="Fermer">×</button>'
      +'<h3>Supprimer ce partenaire ?</h3><p style="overflow-wrap:anywhere"><strong>'+esc(partner.email||partner.user_id)+'</strong></p>'
      +'<p>Son accès partenaire et ses circuits de paiement à la livraison seront désactivés. Son compte client et son historique seront conservés.</p>'
      +'<div class="af-actions"><button type="button" class="af-market-secondary" data-cancel-removal>Annuler</button>'
      +'<button type="button" class="af-market-danger" data-confirm-removal>Confirmer la suppression</button></div><p role="alert" data-removal-error></p>');
    dialog.querySelector(".af-modal-x").onclick=closeModal;
    var cancel=dialog.querySelector("[data-cancel-removal]"),confirm=dialog.querySelector("[data-confirm-removal]");
    cancel.onclick=closeModal;
    cancel.focus();
    confirm.onclick=async function(){
      if(confirm.disabled||!isAdmin())return;
      confirm.disabled=true;
      var errorBox=dialog.querySelector("[data-removal-error]");
      errorBox.textContent="";
      try{
        var result=await partnerCall("admin_remove_partner",{partnerId:partner.user_id});
        if(dialog.isConnected)closeModal();
        notice(result.message||"Partenaire supprimé.");
        onRemoved();
      }catch(error){
        if(dialog.isConnected){
          errorBox.textContent=error.message||"Suppression impossible.";
          confirm.disabled=false;
          confirm.focus();
        }else notice(error.message||"Suppression impossible.");
      }
    };
  }
  async function loadPartnerTermsAdmin(targetId) {
    var host=el(targetId);
    if(!host||!isAdmin()||!sb())return;
    var canRemove=targetId==="adPartnerTerms";
    try {
      var result=await partnerCall("admin_dashboard");
      if(!host.isConnected)return;
      var partners=(result.partners||[]).filter(function(p){return p&&p.user_id});
      host.innerHTML='<h3>Conditions commerciales des partenaires</h3>'
        +'<p>Avant d’approuver un partenaire, définissez la part AfriFlow, les instructions de règlement et cochez Activer. Cette étape ne valide pas le compte automatiquement.</p>'
        +(partners.length?partners.map(function(p){
          var t=p.terms||{},rate=Number(t.commission_rate||0);
          return '<form class="af-partner-admin-row" data-partner-terms="'+esc(p.user_id)+'">'
            +'<div><strong>'+esc(p.email||"Partenaire")+'</strong><small>'+(t.is_enabled?'Conditions commerciales activées':'Conditions commerciales à configurer')+'</small></div>'
            +'<label>Part AfriFlow (%)<input required name="rate" type="number" min="0" max="100" step="0.01" value="'+esc(rate)+'"></label>'
            +'<label class="af-partner-enable"><input type="checkbox" name="enabled"'+(t.is_enabled?' checked':'')+'> Activer</label>'
            +'<label>Instructions de règlement<input name="notes" maxlength="1200" value="'+esc(t.payment_notes||"")+'"></label>'
            +'<button type="submit" class="af-market-secondary">Enregistrer</button>'
            +(canRemove?'<div style="grid-column:1/-1"><button type="button" class="af-market-danger" data-remove-partner>Supprimer le partenaire</button></div>':'')
            +'</form>';
        }).join(""):'<p>Aucun compte partenaire à configurer.</p>');
      host.querySelectorAll("form[data-partner-terms]").forEach(function(form){
        var remove=form.querySelector("[data-remove-partner]");
        if(remove)remove.onclick=function(){
          var target=partners.find(function(p){return p.user_id===form.dataset.partnerTerms});
          if(!target||!isAdmin())return;
          confirmPartnerRemoval(target,function(){
            if(!host.isConnected)return;
            loadPartnerTermsAdmin(targetId);
            loadPartnerAssignmentsAdmin("adMarketAssignments");
            loadAccessAdmin("adMarketAccess");
            if(window.AfriCOD&&el("afCODAdmin"))window.AfriCOD.mount(el("afCODAdmin"),true);
          });
        };
        form.onsubmit=async function(ev){
          ev.preventDefault();
          var button=form.querySelector('button[type="submit"]'),fields=new FormData(form);
          var rate=Number(fields.get("rate"));
          if(!Number.isFinite(rate)||rate<0||rate>100){notice("La part AfriFlow doit être comprise entre 0 et 100 %.");return}
          button.disabled=true;
          try{
            var saved=await partnerCall("admin_save_partner",{
              partnerId:form.dataset.partnerTerms,commissionRate:rate,
              enabled:fields.get("enabled")==="on",
              paymentNotes:String(fields.get("notes")||"")
            });
            notice(saved.message||"Conditions commerciales enregistrées.");
            loadPartnerTermsAdmin(targetId);
          }catch(error){notice(error.message||"Enregistrement impossible.");button.disabled=false}
        };
      });
    }catch(error){
      if(host.isConnected)host.innerHTML='<p class="af-market-error">'+esc(error.message||"Conditions commerciales indisponibles")+'</p>';
    }
  }
  /* Espace de pilotage par marché : les validations utilisent toujours les fonctions
     serveur existantes ; le navigateur ne peut pas accorder des droits d'approbation. */

  async function certificatesCall(action,body){
    var result=await sb().functions.invoke("afriflow-certificates",{body:Object.assign({action:action},body||{})});
    if(result.error){var msg=result.error.message||"Certificats indisponibles";try{var details=await result.error.context.json();msg=details.error||msg}catch(e){}throw new Error(msg)}
    if(result.data&&result.data.error)throw new Error(result.data.error);
    return result.data;
  }
  async function loadCertificateAdmin(targetId){
    var host=el(targetId);if(!host||!isAdmin()||!sb())return;
    try{
      var results=await Promise.all([partnerCall("admin_dashboard"),certificatesCall("admin_list")]);
      if(!host.isConnected)return;
      var data=results[0],certs=results[1].certificates||[];
      var people=(data.partners||[]).map(function(x){return Object.assign({},x,{kind:"partner"})}).concat((data.shareholders||[]).map(function(x){return Object.assign({},x,{kind:"shareholder"})}));
      host.innerHTML='<p>Émission administrative après validation. Les anciens certificats sont révoqués lors d’une réémission.</p>'
      +(people.length?people.map(function(person){
        var active=certs.filter(function(c){return c.holder_user_id===person.user_id&&c.certificate_type===person.kind&&c.status==="active"})[0];
        var roleOk=person.kind==="partner"?(person.terms&&person.terms.is_enabled):person.access_mode==="shareholder_approved";
        return '<article class="af-cert-admin-row"><div><strong>'+esc(person.email||"Membre")+'</strong><small>'+esc(person.kind==="partner"?"Partenaire commercial":"Actionnaire")+(active?' · Certificat émis le '+esc(new Date(active.issued_at).toLocaleDateString("fr-FR")):" · Aucun certificat actif")+'</small></div>'
          +'<div class="af-cert-actions">'+(person.kind==="shareholder"?'<label><input type="checkbox" data-cert-evidence> Justificatifs d’actionnariat vérifiés par la Direction</label>':'')
          +'<button type="button" class="af-market-secondary" data-cert-issue="'+esc(person.user_id)+'" data-cert-type="'+esc(person.kind)+'"'+(roleOk?'':' disabled')+'>'+(active?"Réémettre":"Émettre le certificat")+'</button>'
          +(active?'<label>Motif de révocation<input type="text" data-cert-reason minlength="5" maxlength="300" placeholder="Motif obligatoire"></label><button type="button" class="af-market-secondary" data-cert-revoke="'+esc(active.id)+'">Révoquer</button>':'')+'</div></article>';
      }).join(""):'<p>Aucun partenaire ou actionnaire déclaré.</p>');
      host.querySelectorAll("[data-cert-issue]").forEach(function(btn){btn.onclick=async function(){
        var evidence=btn.closest(".af-cert-admin-row").querySelector("[data-cert-evidence]");
        if(evidence&&!evidence.checked){notice("Vérifiez les justificatifs d’actionnariat avant émission.");return}
        if(btn.dataset.confirm!=="yes"){btn.dataset.confirm="yes";btn.textContent="Confirmer l’émission";return}
        btn.disabled=true;
        try{await certificatesCall("issue",{userId:btn.dataset.certIssue,type:btn.dataset.certType,legalEvidenceConfirmed:!!(evidence&&evidence.checked)});notice("Certificat émis. Le titulaire peut désormais le télécharger dans son profil.");loadCertificateAdmin(targetId)}
        catch(err){notice(err.message||"Émission impossible");btn.disabled=false}
      }});
      host.querySelectorAll("[data-cert-revoke]").forEach(function(btn){btn.onclick=async function(){
        var field=btn.closest(".af-cert-admin-row").querySelector("[data-cert-reason]"),reason=field?field.value.trim():"";
        if(reason.length<5){notice("Le motif doit comporter au moins cinq caractères.");return}
        if(btn.dataset.confirm!=="yes"){btn.dataset.confirm="yes";btn.textContent="Confirmer la révocation";return}
        btn.disabled=true;try{await certificatesCall("revoke",{certificateId:btn.dataset.certRevoke,reason:reason});notice("Certificat révoqué.");loadCertificateAdmin(targetId)}
        catch(err){notice(err.message||"Révocation impossible");btn.disabled=false}
      }});
    }catch(e){if(host.isConnected)host.innerHTML='<p class="af-market-error">Certificats indisponibles : '+esc(e.message||e)+'</p>'}
  }
  async function loadPartnerManagement(targetId){
    var host=el(targetId);
    if(!host||!isAdmin()||!sb())return;
    try{
      var results=await Promise.all([
        partnerCall("admin_dashboard"),
        sb().from("afriflow_partner_markets").select("partner_user_id,market_name,country_code,updated_at"),
        sb().from("afriflow_partner_events").select("id,partner_user_id,source_type,created_at").order("created_at",{ascending:false}).limit(500),
        sb().from("afriflow_partner_event_reads").select("event_id,admin_user_id").limit(1000),
        sb().from("afriflow_partner_disputes").select("id,partner_user_id,order_id,category,description,batch_reference,status,admin_response,created_at").order("created_at",{ascending:false}).limit(500),
        sb().auth.getUser()
      ]);
      if(!host.isConnected)return;
      var data=results[0]||{},marketsRes=results[1],eventsRes=results[2],readsRes=results[3],disputesRes=results[4],identity=results[5];
      var failure=[marketsRes,eventsRes,readsRes,disputesRes].find(function(r){return r.error;});
      if(failure)throw failure.error;
      var adminId=identity.data&&identity.data.user&&identity.data.user.id;
      if(!adminId)throw new Error("Session administrateur indisponible.");
      var seen=new Set((readsRes.data||[]).filter(function(row){return row.admin_user_id===adminId}).map(function(row){return row.event_id}));
      var unread=(eventsRes.data||[]).filter(function(row){return !seen.has(row.id)});
      if(window.AfriPartnerUnreadUpdate)window.AfriPartnerUnreadUpdate(unread.length);
      var orders=data.orders||[],reports=data.reports||[],disputes=disputesRes.data||[],partners=data.partners||[],marketMap={};
      (marketsRes.data||[]).forEach(function(m){marketMap[m.partner_user_id]={name:String(m.market_name||"").trim(),code:String(m.country_code||"").toUpperCase()};});
      var groups=new Map();
      partners.forEach(function(partner){
        var market=marketMap[partner.user_id]||{},name=market.name||"Marché non attribué";
        var key=(market.code||"XX")+"|"+name.toLocaleLowerCase("fr");
        if(!groups.has(key))groups.set(key,{name:name,code:market.code||"",partners:[],orders:[],sales:[],disputes:[],events:[]});
        groups.get(key).partners.push(partner);
      });
      var groupList=Array.from(groups.values()).sort(function(x,y){
        if(x.name==="Marché non attribué")return 1;
        if(y.name==="Marché non attribué")return -1;
        return x.name.localeCompare(y.name,"fr");
      });
      var byPartner=function(id,rows){return rows.filter(function(x){return x.partner_user_id===id})};
      var isOpenDispute=function(d){return !["resolved","closed","rejected"].includes(String(d.status||"").toLowerCase())};
      var isPendingOrder=function(o){return o.status==="requested"};
      var isPendingSale=function(s){return s.status==="pending_review"};
      groupList.forEach(function(group){
        group.partners.forEach(function(p){
          group.orders.push.apply(group.orders,byPartner(p.user_id,orders));
          group.sales.push.apply(group.sales,byPartner(p.user_id,reports));
          group.disputes.push.apply(group.disputes,byPartner(p.user_id,disputes));
          group.events.push.apply(group.events,byPartner(p.user_id,unread));
        });
      });
      var counts={partners:partners.length,markets:groupList.filter(function(g){return !!g.code||g.name!=="Marché non attribué"}).length,
        orders:orders.filter(isPendingOrder).length,sales:reports.filter(isPendingSale).length,
        disputes:disputes.filter(isOpenDispute).length,alerts:unread.length};
      var iconStats={partners:"user",markets:"globe",orders:"grid",sales:"bag",disputes:"alert",alerts:"bell"};
      var summary=[["markets","Marchés"],["partners","Partenaires"],["orders","Demandes à examiner"],
        ["sales","Ventes à contrôler"],["disputes","Contestations ouvertes"],["alerts","Notifications"]];
      var notices={order:"Demande",sale:"Vente",dispute:"Contestation"};
      function countryShape(code){
        if(!/^[A-Z]{2}$/.test(code))return icon("globe");
        return '<span data-country-outline="'+code+'" style="display:inline-block;width:48px;height:48px;flex:0 0 48px;color:#20543c">'+icon("globe")+'</span>';
      }
      function detailButton(kind,index,label,ico){
        return '<button type="button" class="af-market-secondary" data-market-detail="'+kind+'" data-market-index="'+index+'" style="cursor:pointer;display:inline-flex;align-items:center;gap:7px">'+icon(ico)+esc(label)+'</button>';
      }
      async function openMarketDetail(kind,index){
        if(!isAdmin())return;
        var g=index===""?null:groupList[Number(index)];
        var rows={markets:groupList.filter(function(x){return x.name!=="Marché non attribué"}),partners:g?g.partners:partners,orders:(g?g.orders:orders).filter(isPendingOrder),sales:(g?g.sales:reports).filter(isPendingSale),disputes:(g?g.disputes:disputes).filter(isOpenDispute),alerts:g?g.events:unread}[kind]||[];
        var labels={requested:"À valider",approved:"Validée",supplied:"Prête à vendre",rejected:"Refusée",closed:"Clôturée",pending_review:"À contrôler",validated:"Validée",settled:"Réglée",open:"Ouverte",in_review:"En cours",resolved:"Résolue"};
        function line(label,value){return value==null||value===""?"":'<p style="margin:6px 0;overflow-wrap:anywhere"><strong>'+esc(label)+' :</strong> '+esc(value)+'</p>';}
        function person(id){return (partners.find(function(p){return p.user_id===id})||{}).email||id;}
        var title=(summary.find(function(x){return x[0]===kind})||[])[1]||"Détails";
        var m=modal('<button type="button" class="af-modal-x" aria-label="Fermer">×</button><h3>'+esc(title)+(g?' · '+esc(g.name):'')+'</h3><div style="max-height:65vh;overflow:auto">'+(rows.length?rows.map(function(row){
          var product=Array.isArray(row.product)?row.product[0]:row.product;
          var body=kind==="markets"?line("Marché",row.name)+line("Pays",row.code)+line("Partenaires",row.partners.length):kind==="partners"?line("Partenaire",row.email)+line("Marché",(marketMap[row.user_id]||{}).name||"Non attribué"):line("Partenaire",person(row.partner_user_id))+line("Date",row.created_at?new Date(row.created_at).toLocaleString("fr-FR"):null)+line("Statut",labels[row.status]||row.status)+line("Produit",product&&product.name)+line("Quantité demandée",row.quantity_requested)+line("Chiffre d’affaires",row.gross_amount==null?null:partnerMoney(row.gross_amount,row.currency))+line("Catégorie",row.category?disputeType(row.category):null)+line("Description",row.description)+line("Allocation",row.order_id)+line("Lot",row.batch_reference)+line("Réponse AfriFlow",row.admin_response)+line("Événement",notices[row.source_type]||row.source_type);
          return '<article class="af-market-summary-partner" style="margin:10px 0;padding:14px">'+body+(kind==="disputes"?'<div data-market-evidence="'+esc(row.id)+'" style="margin-top:14px;border-top:1px solid #c7d8cd;padding-top:10px"><strong>Pièces jointes</strong><p>Chargement…</p></div>':'')+'</article>';
        }).join(""):'<p>Aucun élément correspondant.</p>')+'</div>');
        m.querySelector(".af-modal-x").onclick=closeModal;
        var close=m.querySelector(".af-modal-x");close.style.setProperty("color","#20543c","important");close.style.setProperty("font-size","28px","important");close.focus();
        if(kind==="disputes"&&rows.length){
          try{
            var ids=rows.map(function(row){return row.id});
            var files=await Promise.all([
              sb().from("afriflow_partner_dispute_files").select("dispute_id,object_path,file_name,content_type").in("dispute_id",ids),
              sb().from("afriflow_partner_dropbox_files").select("id,dispute_id,dropbox_path,file_name,content_type").in("dispute_id",ids)
            ]);
            if(!m.isConnected)return;
            var all=(files[0].data||[]).concat(files[1].data||[]);
            m.querySelectorAll("[data-market-evidence]").forEach(function(section){
              var attached=all.filter(function(f){return f.dispute_id===section.dataset.marketEvidence});
              section.innerHTML=(attached.length?disputeEvidenceHtml(section.dataset.marketEvidence,attached):'<strong>Pièces jointes</strong>')+(files.some(function(f){return !!f.error})?'<p>Certaines pièces jointes sont indisponibles.</p>':attached.length?'':'<p>Aucune pièce jointe enregistrée.</p>');
            });
            bindDisputeEvidenceLinks(m);
          }catch(error){m.querySelectorAll("[data-market-evidence]").forEach(function(section){section.textContent="Impossible de charger les pièces jointes.";});}
        }
      }
      host.innerHTML='<div class="af-market-overview">'
        +'<div class="af-market-kpis">'+summary.map(function(info){return '<button type="button" data-market-detail="'+info[0]+'" data-market-index="" class="af-market-kpi" style="cursor:pointer;text-align:left">'+icon(iconStats[info[0]])+'<span>'+esc(info[1])+'</span><strong>'+counts[info[0]]+'</strong></button>';}).join("")+'</div>'
        +'<div class="af-market-overview-filter"><label for="afMarketStatusFilter">Afficher un marché</label><select id="afMarketStatusFilter"><option value="">Tous les marchés</option>'
        +groupList.map(function(g,i){return '<option value="'+i+'">'+esc(g.name)+(g.code?' ('+esc(g.code)+')':'')+'</option>';}).join("")+'</select></div>'
        +(groupList.length?groupList.map(function(group,index){
          var ordersPending=group.orders.filter(isPendingOrder),salesPending=group.sales.filter(isPendingSale),
              disputesOpen=group.disputes.filter(isOpenDispute),alerts=group.events.length;
          return '<section class="af-market-summary'+(alerts?' af-market-summary-attention':'')+'" data-market-summary="'+index+'">'
            +'<div class="af-market-summary-top"><div class="af-market-summary-country">'+countryShape(group.code)+'<div><h4>'+esc(group.name)+'</h4>'
            +'<small>'+(group.code?'Pays : '+esc(group.code):'Pays non renseigné')+' · '+group.partners.length+' partenaire(s)</small></div></div>'
            +(alerts?'<span class="af-market-summary-alert">'+icon("bell")+' '+alerts+' nouvelle(s)</span>':'')+'</div>'
            +'<div class="af-market-summary-stats">'+detailButton("orders",index,ordersPending.length+" demande(s) en attente","grid")+detailButton("sales",index,salesPending.length+" vente(s) à contrôler","bag")+detailButton("disputes",index,disputesOpen.length+" contestation(s) ouverte(s)","alert")+'</div>'
            +'<details class="af-market-summary-details"'+(alerts?' open':'')+'><summary>Voir les partenaires et leurs activités</summary>'
            +'<div class="af-market-summary-partners">'+group.partners.map(function(p){
              var pOrders=byPartner(p.user_id,orders),pSales=byPartner(p.user_id,reports),
                  pDisputes=byPartner(p.user_id,disputes),pUnread=byPartner(p.user_id,unread);
              return '<article class="af-market-summary-partner'+(pUnread.length?' af-market-summary-partner-alert':'')+'"><div class="af-market-summary-partner-head"><div>'
                +'<strong>'+esc(p.email||"Partenaire")+'</strong><small>'
                +pOrders.filter(isPendingOrder).length+' demande(s) · '+pSales.filter(isPendingSale).length+' vente(s) à contrôler · '
                +pDisputes.filter(isOpenDispute).length+' contestation(s) ouverte(s)</small></div>'
                +(pUnread.length?'<span class="af-market-summary-unread">'+pUnread.length+' nouvelle(s)</span>':'')+'</div>'
                +(pUnread.length?'<div class="af-market-summary-events">'+pUnread.map(function(event){
                  return '<span>'+icon(event.source_type==="order"?"grid":event.source_type==="sale"?"bag":"alert")
                    +esc(notices[event.source_type]||"Événement")+' · '+esc(new Date(event.created_at).toLocaleString("fr-FR"))+'</span>';
                }).join("")+'</div><button type="button" class="af-market-secondary" data-partner-mark-seen="'+esc(p.user_id)+'">Marquer comme consultées</button>':'')
                +'</article>';
            }).join("")+'</div></details></section>';
        }).join(""):'<p class="af-market-empty">Aucun marché ni partenaire enregistré.</p>')+'</div>';
      host.querySelectorAll("[data-market-detail]").forEach(function(button){button.onclick=function(){openMarketDetail(button.dataset.marketDetail,button.dataset.marketIndex);};});
      host.querySelectorAll("[data-country-outline]").forEach(async function(node){
        try{
          var code=node.dataset.countryOutline.toLowerCase();
          var response=await fetch("https://raw.githubusercontent.com/djaiss/mapsicon/master/all/"+code+"/vector.svg",{credentials:"omit"});
          if(!response.ok)throw Error("Contour indisponible");
          var doc=new DOMParser().parseFromString(await response.text(),"image/svg+xml"),source=doc.documentElement;
          if(source.localName!=="svg")return;
          var ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg");
          var vb=source.getAttribute("viewBox");if(!vb){var w=parseFloat(source.getAttribute("width")),h=parseFloat(source.getAttribute("height"));if(!(w>0&&h>0))return;vb="0 0 "+w+" "+h;}
          svg.setAttribute("viewBox",vb);svg.setAttribute("width","48");svg.setAttribute("height","48");svg.setAttribute("aria-hidden","true");svg.setAttribute("fill","none");svg.setAttribute("stroke","currentColor");svg.setAttribute("stroke-linejoin","round");svg.setAttribute("stroke-linecap","round");svg.style.overflow="visible";
          function copy(parent,target){
            Array.from(parent.children).forEach(function(child){
              var tag=child.localName;if(!["g","path","polygon","polyline","circle","ellipse","rect"].includes(tag))return;
              var el=document.createElementNS(ns,tag);
              ["d","points","transform","x","y","width","height","rx","ry","cx","cy","r"].forEach(function(attr){if(child.hasAttribute(attr))el.setAttribute(attr,child.getAttribute(attr));});
              if(tag!=="g"){el.setAttribute("vector-effect","non-scaling-stroke");el.setAttribute("stroke-width","1.6");}
              target.appendChild(el);if(tag==="g")copy(child,el);
            });
          }
          copy(source,svg);if(svg.querySelector("path,polygon,polyline,circle,ellipse,rect")&&node.isConnected)node.replaceChildren(svg);
        }catch(error){}
      });
      var select=host.querySelector("#afMarketStatusFilter");
      if(select)select.onchange=function(){
        host.querySelectorAll("[data-market-summary]").forEach(function(card){
          card.hidden=select.value!==""&&card.dataset.marketSummary!==select.value;
        });
      };
      host.querySelectorAll("[data-partner-mark-seen]").forEach(function(button){
        button.onclick=async function(){
          button.disabled=true;
          var relevant=unread.filter(function(event){return event.partner_user_id===button.dataset.partnerMarkSeen});
          var entries=relevant.map(function(event){return {event_id:event.id,admin_user_id:adminId}});
          if(!entries.length)return;
          var saved=await sb().from("afriflow_partner_event_reads").upsert(entries,{onConflict:"event_id,admin_user_id"});
          if(saved.error){button.disabled=false;notice("Impossible de marquer les notifications : "+saved.error.message);return;}
          loadPartnerManagement(targetId);
        };
      });
    }catch(error){
      if(host.isConnected)host.innerHTML='<p class="af-market-error">Situation des marchés indisponible : '+esc(error.message||error)+'</p>';
    }
  }
  async function loadPartnerAssignmentsAdmin(targetId){
    var host=el(targetId);
    if(!host||!isAdmin()||!sb())return;
    try{
      var results=await Promise.all([
        partnerCall("admin_dashboard"),
        sb().from("afriflow_partner_markets").select("partner_user_id,market_name,country_code")
      ]);
      if(!host.isConnected)return;
      var data=results[0]||{},m=results[1];
      if(m.error)throw m.error;
      var assigned={};
      (m.data||[]).forEach(function(row){assigned[row.partner_user_id]=row;});
      var people=data.partners||[];
      host.innerHTML='<p>Réservez les modifications d’affectation à Administration. Elles ne figurent plus dans le tableau de suivi.</p>'
        +(people.length?people.map(function(p){
          var record=assigned[p.user_id]||{};
          return '<form class="af-admin-market-assignment" data-market-assignment="'+esc(p.user_id)+'">'
            +'<strong>'+esc(p.email||"Partenaire")+'</strong>'
            +'<label>Marché commercial<input name="market" required minlength="2" maxlength="80" value="'+esc(record.market_name||"")+'" placeholder="Nom du marché commercial"></label>'
            +'<label>Pays du marché<select name="country_code">'+(window.AfriCountries?window.AfriCountries.options(record.country_code||""):'<option value="">Non renseigné</option>')+'</select></label>'
            +'<button type="submit" class="af-market-secondary">Enregistrer</button></form>';
        }).join(""):'<p>Aucun partenaire enregistré.</p>');
      host.querySelectorAll("form[data-market-assignment]").forEach(function(form){
        form.onsubmit=async function(event){
          event.preventDefault();
          var button=form.querySelector('button[type="submit"]'),market=form.querySelector('[name="market"]').value.trim();
          if(market.length<2||market.length>80)return notice("Le marché doit contenir entre 2 et 80 caractères.");
          var current=await sb().auth.getUser(),user=current.data&&current.data.user;
          if(!user)return notice("Session administrateur indisponible.");
          button.disabled=true;
          var row={partner_user_id:form.dataset.marketAssignment,market_name:market,
            country_code:form.querySelector('[name="country_code"]').value||null,
            assigned_by:user.id,updated_at:new Date().toISOString()};
          var r=await sb().from("afriflow_partner_markets").upsert(row,{onConflict:"partner_user_id"});
          if(r.error){button.disabled=false;notice("Affectation impossible : "+r.error.message);return;}
          notice("Marché attribué.");loadPartnerAssignmentsAdmin(targetId);
        };
      });
    }catch(error){if(host.isConnected)host.innerHTML='<p class="af-market-error">Affectations indisponibles : '+esc(error.message||error)+'</p>';}
  }
  async function loadPartnerAdmin() {
    var box = el("afPartnerAdmin"); if (!box || !isAdmin() || !sb()) return;
    try {
      state.partnerAdmin = await partnerCall("admin_dashboard");loadAdminDisputes("afDisputeAdmin"); var partners = state.partnerAdmin.partners || [], shareholders = state.partnerAdmin.shareholders || [];
      var orders = state.partnerAdmin.orders || [], reports = state.partnerAdmin.reports || [];
      function choices(current, values, labels) { return values.map(function (value) { return '<option value="' + value + '"' + (current === value ? " selected" : "") + '>' + labels[value] + '</option>'; }).join(""); }
      var orderLabels = { requested: "À valider", approved: "Validée", supplied: "Prête à vendre", rejected: "Refusée", closed: "Clôturée" }, reportLabels = { pending_review: "À contrôler", validated: "Validée", settled: "Réglée", rejected: "Refusée" };
      box.innerHTML = '<h3>Demandes actionnaires</h3><p>Une demande actionnaire ne donne aucun droit automatiquement. Validez-la seulement après contrôle.</p>' + (shareholders.length ? shareholders.map(function (shareholder) { var approved = shareholder.access_mode === "shareholder_approved"; return '<form class="af-partner-admin-row" data-shareholder="' + esc(shareholder.user_id) + '"><div><b>' + esc(shareholder.email) + '</b><small>' + (approved ? "Accès actionnaire validé" : "En attente de validation") + '</small></div>' + (approved ? '<span class="af-partner-enabled">Validé</span>' : '<button class="af-market-secondary">Valider l’actionnaire</button>') + '</form>'; }).join("") : '<p class="af-partner-empty">Aucune demande actionnaire en attente.</p>')
        + '<h3 class="af-partner-admin-subtitle">Partenaires commerciaux</h3><p>Activez un partenaire uniquement après validation, puis fixez sa part AfriFlow. Les calculs et alertes restent sécurisés côté serveur.</p>' + (partners.length ? partners.map(function (partner) { var term = partner.terms || {}; return '<form class="af-partner-admin-row" data-partner="' + esc(partner.user_id) + '"><div><b>' + esc(partner.email) + '</b><small>' + (term.is_enabled ? "Accès commercial actif" : "En attente d’activation") + '</small></div><label>Part AfriFlow (%)<input required name="rate" type="number" min="0" max="100" step="0.01" value="' + esc(term.commission_rate || 0) + '"></label><label class="af-partner-enable"><input name="enabled" type="checkbox"' + (term.is_enabled ? " checked" : "") + '> Activer</label><label>Instruction de règlement<input name="notes" maxlength="1200" value="' + esc(term.payment_notes || "") + '"></label><button class="af-market-secondary">Enregistrer</button></form>'; }).join("") : '<p class="af-partner-empty">Aucun partenaire n’a encore demandé cet accès.</p>')
        + '<h3 class="af-partner-admin-subtitle">Allocations à traiter</h3>' + (orders.length ? orders.map(function (order) { var product = Array.isArray(order.product) ? order.product[0] : order.product; return '<form class="af-partner-admin-row af-partner-status-row" data-order="' + esc(order.id) + '"><div><b>' + esc(product && product.name || "Produit") + '</b><small>' + esc(order.quantity_requested) + ' unités · partenaire ' + esc((partners.filter(function (p) { return p.user_id === order.partner_user_id; })[0] || {}).email || "") + '</small></div><label>Statut<select name="status">' + choices(order.status, ["requested", "approved", "supplied", "rejected", "closed"], orderLabels) + '</select></label><button class="af-market-secondary">Mettre à jour</button></form>'; }).join("") : '<p class="af-partner-empty">Aucune allocation à traiter.</p>')
        + '<h3 class="af-partner-admin-subtitle">Ventes déclarées</h3>' + (reports.length ? reports.map(function (report) { var product = Array.isArray(report.product) ? report.product[0] : report.product; return '<form class="af-partner-admin-row af-partner-status-row" data-report="' + esc(report.id) + '"><div><b>' + esc(product && product.name || "Produit") + '</b><small>CA ' + esc(partnerMoney(report.gross_amount, report.currency)) + ' · part AfriFlow ' + esc(partnerMoney(report.afriflow_amount, report.currency)) + '</small></div><label>Statut<select name="status">' + choices(report.status, ["pending_review", "validated", "settled", "rejected"], reportLabels) + '</select></label><button class="af-market-secondary">Mettre à jour</button></form>'; }).join("") : '<p class="af-partner-empty">Aucune vente déclarée.</p>');
      box.querySelectorAll("form[data-partner]").forEach(function (form) { form.onsubmit = async function (event) { event.preventDefault(); var button = form.querySelector("button"), fields = new FormData(form); button.disabled = true; try { var result = await partnerCall("admin_save_partner", { partnerId: form.dataset.partner, commissionRate: fields.get("rate"), enabled: fields.get("enabled") === "on", paymentNotes: fields.get("notes") }); notice(result.message); loadPartnerAdmin(); } catch (error) { notice(error.message || "Mise à jour impossible"); button.disabled = false; } }; });
      box.querySelectorAll("form[data-shareholder]").forEach(function (form) { form.onsubmit = async function (event) { event.preventDefault(); var button = form.querySelector("button"); if (!button) return; button.disabled = true; try { var result = await partnerCall("admin_approve_shareholder", { shareholderId: form.dataset.shareholder }); notice(result.message); loadPartnerAdmin(); } catch (error) { notice(error.message || "Validation impossible"); button.disabled = false; } }; });
      box.querySelectorAll("form[data-order]").forEach(function (form) { form.onsubmit = async function (event) { event.preventDefault(); var button = form.querySelector("button"), fields = new FormData(form); button.disabled = true; try { await partnerCall("admin_set_order_status", { orderId: form.dataset.order, status: fields.get("status") }); notice("Allocation mise à jour."); loadPartnerAdmin(); } catch (error) { notice(error.message || "Mise à jour impossible"); button.disabled = false; } }; });
      box.querySelectorAll("form[data-report]").forEach(function (form) { form.onsubmit = async function (event) { event.preventDefault(); var button = form.querySelector("button"), fields = new FormData(form); button.disabled = true; try { await partnerCall("admin_set_report_status", { reportId: form.dataset.report, status: fields.get("status") }); notice("Vente mise à jour."); loadPartnerAdmin(); } catch (error) { notice(error.message || "Mise à jour impossible"); button.disabled = false; } }; });
    } catch (error) { box.innerHTML = '<p class="af-market-error">Gestion des partenaires indisponible.</p>'; }
  }

  /* ---------- Panier et favoris (données stockées uniquement dans ce navigateur) ---------- */
  function cartCount() { return state.cart.reduce(function (sum, row) { return sum + Number(row.quantity || 0); }, 0); }
  function cartTotal() { return state.cart.reduce(function (sum, row) { return sum + Number(row.quantity || 0) * convertedPrice(row.price, row.currency); }, 0); }
  function addToCart(product,quantity) {
    if (!product || isAnnouncement(product) || !inStock(product)) return notice("Ce produit est actuellement indisponible.");
    if(product.price==null||product.price===""||!Number.isFinite(Number(product.price))||Number(product.price)<=0)return openQuote(product);
    var row = state.cart.filter(function (item) { return item.id === product.id; })[0];
    var min=Math.max(1,Math.ceil(Number(product.minimum_order_quantity)||1));
    var count=quantity==null?(row?1:min):Number(quantity);
    if(!Number.isSafeInteger(count)||count<1||count>1000000||(!row&&count<min))return notice("Quantité invalide. Minimum : "+min+" unités.");
    if(row){if(!Number.isSafeInteger(row.quantity+count)||row.quantity+count>1000000)return notice("Quantité trop élevée.");row.quantity=Math.max(min,row.quantity+count);}
    else state.cart.push({ id: product.id, name: product.name, price: product.price, currency: product.currency, quantity: count });
    privacy.track('add_to_cart'); persistShop(); render(); notice("Produit ajouté au panier.");
  }
  function favoriteButton(product) {
    var selected=state.favorites.indexOf(product.id)>-1;
    return '<button type="button" class="af-favorite'+(selected?' on':'')+'" data-favorite="'+esc(product.id)+'" aria-pressed="'+selected+'" aria-label="'+(selected?'Retirer des favoris':'Ajouter aux favoris')+'" title="'+(selected?'Retirer des favoris':'Ajouter aux favoris')+'">'+icon("heart")+'</button>';
  }
  function toggleFavorite(product) {
    if (!product) return;
    var index=state.favorites.indexOf(product.id),selected=index<0;
    if(selected)state.favorites.push(product.id);else state.favorites.splice(index,1);
    persistShop();
    document.querySelectorAll("[data-favorite]").forEach(function(button){
      if(button.dataset.favorite!==String(product.id))return;
      button.classList.toggle("on",selected);
      button.setAttribute("aria-pressed",String(selected));
      button.setAttribute("aria-label",selected?"Retirer des favoris":"Ajouter aux favoris");
      button.title=selected?"Retirer des favoris":"Ajouter aux favoris";
      button.classList.remove("af-fav-add","af-fav-remove");
      void button.offsetWidth;
      button.classList.add(selected?"af-fav-add":"af-fav-remove");
    });
    document.querySelectorAll("[data-market-favorites] [data-favorite-count]").forEach(function(label){label.textContent="Favoris ("+state.favorites.length+")";});
    notice(selected?"Ajouté à vos favoris.":"Retiré de vos favoris.");
    if(mobileStoreView==="favorites"&&!selected&&mobileStoreMedia.matches){render();el("afMobileStoreTitle")?.focus({preventScroll:true});return;}
    if(state.favoriteOnly&&!selected){
      var reduced=window.matchMedia&&window.matchMedia("(max-width: 700px), (prefers-reduced-motion: reduce)").matches;
      setTimeout(function(){if(state.favoriteOnly&&state.favorites.indexOf(product.id)<0){var restore=document.activeElement&&document.activeElement.dataset.favorite===String(product.id);render();if(restore){var nav=document.querySelector("[data-market-favorites]");if(nav)nav.focus({preventScroll:true});}}},reduced?0:420);
    }
  }
  function openCart() {
    if (!state.cart.length) return notice("Votre panier est vide pour le moment.");
    var currency = currentCurrency();
  // Guest checkout: present transparent, non-transactional preparatory flow until the
  // merchant is approved and a server-side FedaPay payment session is deployed.
  function openGuestCheckout() {
    if (!state.cart.length) return notice("Votre panier est vide.");
    privacy.track('begin_checkout');
    var html = '<button type="button" class="af-modal-x" aria-label="Fermer">×</button>' +
      '<div class="af-cart af-guest-checkout"><h3>Commander sans compte</h3>' +
      '<p>Préparez votre commande en tant qu’invité. Aucun compte AfriFlow n’est requis.</p>' +
      '<div class="af-guest-step"><strong>1. Livraison</strong>' +
      '<label for="afGuestCountry">Pays de livraison</label><input id="afGuestCountry" type="text" autocomplete="country-name" maxlength="100" placeholder="Écris ton pays de livraison" value="'+esc(deliveryCountryDraft)+'">'+
      '<p>Les frais et délais de livraison seront confirmés avant tout encaissement.</p></div>' +
      '<div class="af-guest-step"><strong>2. Moyen de paiement souhaité</strong>' +
      '<label><input type="radio" name="afGuestPay" value="card" checked> Carte bancaire (Visa / Mastercard)</label>' +
      '<label><input type="radio" name="afGuestPay" value="mobile"> Mobile Money (selon le pays)</label></div>' +
      '<div class="af-guest-step"><strong>3. Récapitulatif</strong>' +
      '<p>' + esc(cartCount()) + ' article(s) · Total produits estimatif : <b>' + esc(Number.isFinite(cartTotal())?formatPrice(cartTotal(),currentCurrency()):"À confirmer") + '</b></p>' +
      '<p>Prix, disponibilité, taxes, conversion et livraison à vérifier côté serveur avant tout paiement.</p></div>' +
      '<div class="af-guest-pending" role="status"><strong>Paiement invité en préparation</strong>' +
      '<p>Le paiement en ligne n’est pas encore disponible. Demandez un devis pour connaître les modalités possibles.</p></div>' +
      '<div class="af-actions"><button type="button" class="af-market-secondary" id="afGuestBack">Retour au panier</button></div></div>';
    var m=modal(html);
    m.querySelector(".af-modal-x").onclick=closeModal;
    m.querySelector("#afGuestCountry").addEventListener("input",function(){deliveryCountryDraft=this.value;});
    m.querySelector("#afGuestBack").onclick=function(){closeModal();openCart();};
  }
    var html = '<button type="button" class="af-modal-x" aria-label="Fermer">×</button><div class="af-cart"><h3>Mon panier <span>' + cartCount() + ' article' + (cartCount() > 1 ? "s" : "") + '</span></h3><p>Préparez votre demande : AfriFlow confirmera les prix, stocks et délais avant tout paiement.</p><div class="af-cart-list">' + state.cart.map(function (row) { return '<article><div><b>' + esc(row.name) + '</b><small>' + esc(formatPrice(row.price, row.currency)) + ' / unité</small></div><div class="af-cart-qty"><button type="button" aria-label="Diminuer la quantité" data-cart-minus="' + esc(row.id) + '">−</button><b>' + esc(row.quantity) + '</b><button type="button" aria-label="Augmenter la quantité" data-cart-plus="' + esc(row.id) + '">+</button></div><button type="button" class="af-cart-remove" data-cart-remove="' + esc(row.id) + '">Retirer</button></article>'; }).join("") + '</div><div class="af-cart-total"><span>Total estimatif</span><b>' + esc(Number.isFinite(cartTotal())?formatPrice(cartTotal(), currency):"À confirmer") + '</b><small>Conversion indicative : le devis final reste le montant de référence.</small></div><div class="af-actions"><button type="button" class="af-market-primary" id="afCartCOD">Paiement à la livraison</button><button type="button" class="af-market-secondary" id="afCartGuest">Autres moyens de paiement</button><button type="button" class="af-market-primary" id="afCartQuote">Demander un devis groupé</button><button type="button" class="af-market-secondary" id="afCartClose">Continuer mes achats</button></div></div>';
    var m = modal(html); m.querySelector(".af-modal-x").onclick = closeModal; m.querySelector("#afCartClose").onclick = closeModal;
    m.querySelectorAll("[data-cart-plus]").forEach(function (button) { button.onclick = function () { var row = state.cart.filter(function (x) { return x.id === button.dataset.cartPlus; })[0]; if (row) { row.quantity += 1; persistShop(); closeModal(); openCart(); } }; });
    m.querySelectorAll("[data-cart-minus]").forEach(function (button) { button.onclick = function () { var row = state.cart.filter(function (x) { return x.id === button.dataset.cartMinus; })[0]; if (row) { var product=productById(row.id),min=Math.max(1,Math.ceil(Number(product&&product.minimum_order_quantity)||1)); if(row.quantity<=min)return notice("Minimum : "+min+" unités. Utilisez Retirer pour supprimer le produit.");row.quantity=Math.max(min,row.quantity-1); persistShop(); closeModal(); if (state.cart.length) openCart(); else render(); } }; });
    m.querySelectorAll("[data-cart-remove]").forEach(function (button) { button.onclick = function () { state.cart = state.cart.filter(function (x) { return x.id !== button.dataset.cartRemove; }); persistShop(); closeModal(); if (state.cart.length) openCart(); else render(); }; });
    m.querySelector("#afCartGuest").onclick = openGuestCheckout;
    m.querySelector("#afCartCOD").onclick=function(){if(!window.AfriCOD)return notice("Module de commande indisponible.");var dialog=modal('<button type="button" class="af-modal-x" aria-label="Fermer">×</button><div id="afCODCheckout"></div>');dialog.querySelector(".af-modal-x").onclick=closeModal;window.AfriCOD.checkout(dialog.querySelector("#afCODCheckout"),state.cart.slice(),function(){closeModal();openAuth("login");}).catch(function(e){notice(e.message);});};
    m.querySelector("#afCartQuote").onclick = async function () {
      if (state.context.kind === "public") { closeModal(); openAuth("login"); return; }
      var send = this; send.disabled = true;
      try {
        for (var i = 0; i < state.cart.length; i += 1) { var item = state.cart[i]; var response = await sb().functions.invoke("afriflow-market-quote", { body: { productId: item.id, qty: String(item.quantity), message: "Demande groupée depuis le panier AfriFlow." } }); if (response.error || response.data && response.data.error) throw new Error(response.data && response.data.error || response.error.message); }
        privacy.track('generate_lead'); state.cart = []; persistShop(); closeModal(); render(); notice("Votre demande groupée a été envoyée à AfriFlow.");
      } catch (error) { send.disabled = false; notice("Envoi impossible : " + (error.message || error)); }
    };
  }

  /* ---------- Rendu ---------- */
  function productCard(product, i) {
    var discount = discountPercent(product), facts = salesFacts(product), available = inStock(product);
    return '<article class="af-product' + (available ? '' : ' is-out-of-stock') + '" style="--i:' + i + '" tabindex="0" role="button" data-market-detail="' + esc(product.id) + '" aria-label="Voir les détails de ' + esc(product.name) + '"><div class="af-product-media af-media" data-market-image="' + esc(product.id) + '" data-alt="' + esc(product.name) + '">' + media(product) + (product.promotion_label || discount ? '<span class="af-promo">' + esc(product.promotion_label || "Offre spéciale") + '</span>' : '') + favoriteButton(product) + (available ? '' : '<span class="af-stock-badge">Rupture de stock</span>') + "</div>"
      + '<div class="af-product-body"><div class="af-product-cat">' + esc(product.category) + '</div><h3>' + esc(product.name) + '</h3><div class="af-price-line"><div class="af-product-price">' + esc(hasUnitPrice(product)?formatPrice(product.price, product.currency):"Prix sur devis") + '</div>' + (discount ? '<span class="af-old-price">' + esc(formatPrice(product.compare_at_price, product.currency)) + '</span><span class="af-discount">-' + discount + '%</span>' : '') + '</div>'
      + '<div class="af-product-meta">' + (product.minimum_order_quantity ? '<span>Min. ' + esc(product.minimum_order_quantity) + ' unité' + (Number(product.minimum_order_quantity) > 1 ? 's' : '') + '</span>' : '<span>Sur demande</span>') + (product.origin_country ? '<span>' + esc(product.origin_country) + '</span>' : '') + '</div><div class="af-verified"><i>✓</i><b>Certifié</b><span>AfriFlow</span></div>'
      + '<div class="af-card-actions">' + (available ? purchaseButton(product,"Ajouter") : '<button type="button" class="af-market-unavailable" disabled>Rupture</button>') + '<button type="button" class="af-market-secondary" data-market-detail="' + esc(product.id) + '">Détails</button></div></div></article>';
  }
  function purchaseButton(p,label){
    if(!hasUnitPrice(p))return '<button type="button" class="af-market-primary" data-market-quote="'+esc(p.id)+'">Demander un devis</button>';
    return '<button type="button" class="af-market-primary" data-add-cart="'+esc(p.id)+'">'+icon("bag")+'<span>'+label+'</span></button>';
  }
  function featuredCard(p) {
    var available = inStock(p), discount = discountPercent(p);
    return '<div class="af-feature-wrap"><article class="af-feature' + (available ? '' : ' is-out-of-stock') + '"><div class="af-media af-feature-media" data-market-image="' + esc(p.id) + '" data-alt="' + esc(p.name) + '">' + media(p) + favoriteButton(p) + (available ? '' : '<span class="af-stock-badge">Rupture de stock</span>') + "</div>"
      + '<div class="af-feature-body"><div class="af-feature-top"><span class="af-chip">' + esc(p.promotion_label || "Produit à la une") + '</span><span class="af-verified"><i>✓</i><b>Certifié</b> <span>AfriFlow</span></span></div><h3>' + esc(p.name) + '</h3><div class="af-feature-pricing"><div class="af-product-price af-big">' + esc(hasUnitPrice(p)?formatPrice(p.price, p.currency):"Prix sur devis") + '</div>' + (discount ? '<div><span class="af-old-price">' + esc(formatPrice(p.compare_at_price, p.currency)) + '</span><span class="af-discount">-' + discount + '%</span></div>' : '') + '</div><p>' + esc(p.description || "Produit sélectionné par AfriFlow.") + "</p>"
      + '<div class="af-feature-meta">' + (p.minimum_order_quantity ? 'Commande minimum : <b>' + esc(p.minimum_order_quantity) + ' unité' + (Number(p.minimum_order_quantity) > 1 ? 's' : '') + '</b>' : 'Quantité sur demande') + (p.origin_country ? ' <span>· Origine : ' + esc(p.origin_country) + '</span>' : '') + '</div><ul class="af-points"><li>Produit contrôlé par AfriFlow</li><li>Devis personnalisé sur demande</li><li>Contact direct avec l’équipe</li></ul>'
      + '<div class="af-actions">' + (available ? purchaseButton(p,"Ajouter au panier") : '<button type="button" class="af-market-unavailable" disabled>Rupture de stock</button>') + '<button type="button" class="af-market-secondary" data-market-detail="' + esc(p.id) + '">Voir les détails</button></div></div></article></div>';
  }
  function productsHtml(products) {
    if (!products.length) return '<section id="afMarketGrid"><div class="af-market-empty">'+(state.favoriteOnly?"Aucun favori correspondant aux filtres.":"Aucun produit ne correspond à votre recherche pour le moment.")+'</div></section>';
    // Keep a stable card layout even when a filter returns a single product.
    return '<section id="afMarketGrid" class="af-market-grid" data-n="' + Math.min(products.length, 5) + '">' + products.map(function (item, index) { return isAnnouncement(item) ? announcementCard(item) : productCard(item, index); }).join("") + "</section>";
  }
  function relevantBell(item) {
    return item && item.news_relevance === true
      ? '<span class="af-news-relevance" title="Actualité en lien avec les activités AfriFlow" aria-label="Actualité pertinente pour AfriFlow">'+icon("bell")+' Pertinent pour AfriFlow</span>'
      : "";
  }
  function announcementCard(item) {
    return '<article class="af-product af-announcement-card" tabindex="0" role="button" data-market-detail="' + esc(item.id) + '" aria-label="Lire l’annonce : ' + esc(item.name) + '">' + announcementMedia(item) + '<div class="af-product-body"><div class="af-product-cat">Information · actualité</div>' + relevantBell(item) + '<h3>' + esc(item.name) + '</h3><div class="af-product-assurance">Publication officielle AfriFlow</div><p class="af-announcement-text">' + esc(item.description || "Découvrez les nouveautés et informations AfriFlow.") + '</p><div class="af-announcement-label">Lire l’annonce</div></div></article>';
  }
  function announcementsHtml() {
    var items = state.products.filter(isAnnouncement).slice(0, 6);
    if (!items.length) return "";
    return '<section class="af-announcements" id="afMarketNews"><div class="af-market-section-head"><h2>À la une chez AfriFlow</h2><p>Actualités, lancements et informations utiles</p></div><div class="af-market-grid af-announcements-grid">' + items.map(announcementCard).join("") + "</div></section>";
  }
  function heroHtml() {
    var h = state.hero, bg = okImg(h.img) ? ' style="--hero-img:url(\'' + h.img + '\')"' : "";
    var picks = state.products.filter(function (product) { return !isAnnouncement(product); }).slice(0, 4);
    var slides = '<div class="af-slide on"><img class="af-hero-watermark" src="logo.svg?v=2" alt=""><div class="af-slide-text"><h1>' + titleHtml(h.title) + '</h1><div class="af-actions"><button type="button" class="af-market-primary" data-act="products">Voir les produits</button><button type="button" class="af-ghost" data-act="quote">Demander un devis</button></div></div></div>';
    picks.forEach(function (p) {
      var image = state.imgs[p.id] ? ' style="--slide-img:url(\'' + esc(String(state.imgs[p.id]).replace(/'/g, "%27").replace(/\\/g,"%5C")) + '\')"' : "";
      var discount = discountPercent(p);
      slides += '<div class="af-slide af-product-slide" data-market-hero="' + esc(p.id) + '"' + image + '><img class="af-hero-watermark" src="logo.svg?v=2" alt=""><div class="af-slide-text"><span class="af-kicker">' + esc(p.promotion_label || "Produit à la une") + '</span><h2>' + esc(p.name) + '</h2><div class="af-slide-price">' + esc(hasUnitPrice(p)?formatPrice(p.price, p.currency):"Prix sur devis") + '</div>' + (discount ? '<div class="af-slide-deal"><span>' + esc(formatPrice(p.compare_at_price, p.currency)) + '</span><b>−' + discount + '%</b></div>' : '') + '<button type="button" class="af-market-primary" data-market-detail="' + esc(p.id) + '">Découvrir</button></div></div>';
    });
    var dots = picks.length ? '<div class="af-dots">' + [0].concat(picks.map(function (_, i) { return i + 1; })).map(function (i) { return '<button type="button" class="af-dot' + (i === 0 ? " on" : "") + '" data-go="' + i + '" aria-label="Diapositive ' + (i + 1) + '"></button>'; }).join("") + "</div>" : "";
    return '<div class="af-ali-hero" id="afHero"' + bg + ">" + slides + dots + (isAdmin() ? '<button type="button" class="af-hero-pencil" data-act="hero-edit" title="Modifier le texte et l’image du bandeau" aria-label="Modifier le bandeau">✎</button>' : "") + "</div>";
  }
  function sideHtml() {
    // The welcome panel is rendered for both signed-in members and visitors.
    // Private news are taken only from the catalogue returned under Supabase RLS.
    var member = state.context && state.context.kind !== "public";
    if (!member) {
      return '<aside class="af-ali-side af-welcome-guest" aria-label="Bienvenue sur AfriFlow"><h2 class="af-welcome-animated" aria-hidden="true" lang="fr">Bienvenue</h2></aside>';
    }
    var news = state.products.filter(function (item) {
      return isAnnouncement(item) &&
        (item.category === "Actualités mondiales" || item.category === "Veille agroalimentaire");
    }).slice(0, 3);
    var headline = '<div class="af-side-news-heading"><span aria-hidden="true">'+icon("news")+'</span><h2>Actualités AfriFlow</h2></div>';
    var body = news.length
      ? '<ul class="af-side-news-list">' + news.map(function (item) {
          return '<li><button type="button" class="af-side-news-item" data-market-detail="' + esc(item.id) +
            '" aria-label="Lire l’actualité : ' + esc(item.name) + '">' +
            '<span class="af-side-news-thumb" data-market-image="' + esc(item.id) + '" data-alt="' + esc(item.name) + '">' +
              (state.imgs[item.id]
                ? '<img class="af-photo" src="' + esc(state.imgs[item.id]) + '" alt="" loading="lazy">'
                : '<span class="af-market-fallback"><img src="logo.svg?v=2" alt="" aria-hidden="true"></span>') +
            '</span>' +
            '<span class="af-side-news-copy">' +
              (item.news_relevance === true ? '<span class="af-side-news-bell" aria-label="Pertinent pour AfriFlow">'+icon("bell")+'</span>' : '') +
              '<span>' + esc(item.name) + '</span>' +
            '</span></button></li>';
        }).join("") + '</ul>'
      : '<p class="af-side-news-empty">Les nouvelles actualités apparaîtront ici après publication.</p>';
    return '<aside class="af-ali-side af-welcome-member" aria-label="Actualités réservées aux membres">' +
      headline + body + '<h2 class="af-side-news-footnote" aria-label="Bienvenue"><span class="af-welcome-animated" lang="fr" aria-hidden="true">Bienvenue</span></h2></aside>';
  }
  function marketCategoryIcon(category) {
    var text = String(category || "").toLocaleLowerCase("fr");
    if (text.indexOf("actualité") > -1 || text.indexOf("veille") > -1) return icon("news");
    if (text.indexOf("fruit") > -1 || text.indexOf("agri") > -1) return icon("leaf");
    if (text.indexOf("bienvenue") > -1 || text.indexOf("afriflow") > -1) return icon("home");
    return icon("categories");
  }
  function catsHtml() {
    var cats = categoryList();
    return '<aside class="af-ali-cats" id="afMarketCategories" aria-label="Catégories"><h3>' + icon("categories") + ' Catégories</h3><div class="af-cat-scroll">' +
      '<button type="button" data-market-category="" class="' + (!state.category ? "on" : "") + '">' + icon("grid") + '<span>Toute la Marketplace</span><i>›</i></button>' +
      cats.map(function (c) { return '<button type="button" data-market-category="' + esc(c) + '" class="' + (state.category === c ? "on" : "") + '">' +
        marketCategoryIcon(c) + '<span>' + esc(c) + '</span><i>›</i></button>'; }).join("") + '</div></aside>';
  }
  function scrollCueHtml() {
    return '<button type="button" class="af-scroll-cue" data-market-scroll="products" title="Défiler vers les produits" aria-label="Défiler vers les produits">' +
      icon("down") + '<span class="af-scroll-cue-label">Défiler</span></button>';
  }

  /* Showcase is generated only from products already visible to the viewer.
     Discounts use real compare_at_price; gift suggestions are not giveaways. */
  function showcasePhoto(product, fallback) {
    if (!product) return '<span class="af-showcase-empty-art" aria-hidden="true">' + icon("leaf") + '</span>';
    return '<span class="af-showcase-picture" data-market-image="' + esc(product.id) + '" data-alt="' + esc(product.name) + '">' +
      (state.imgs[product.id] ? '<img class="af-photo" src="' + esc(state.imgs[product.id]) + '" alt="" loading="lazy">' :
       '<img class="af-showcase-placeholder" src="logo.svg?v=2" alt="" aria-hidden="true">') + '</span>';
  }
  function openGiftSelection() {
    var eligible = state.products.filter(function (p) {
      return p && !isAnnouncement(p) && p.is_active !== false && inStock(p);
    });
    var giftPackages = eligible.filter(function (p) { return /coffret|cadeau|assortiment|box/i.test(p.name || ""); });
    var items = (giftPackages.length ? giftPackages : eligible).slice(0, 4);
    var actualPack = giftPackages.length > 0;
    var title = actualPack ? 'Cadeaux disponibles chez AfriFlow' : 'Composez votre cadeau AfriFlow';
    var intro = actualPack
      ? 'Découvrez les coffrets et cadeaux proposés dans notre catalogue. Consultez chaque fiche pour connaître sa composition exacte.'
      : 'Voici des produits actuellement proposés par AfriFlow qui peuvent composer un cadeau. Il ne s’agit pas de coffrets préassemblés ni de cadeaux offerts.';
    var cards = items.length ? items.map(function (p) {
      return '<article class="af-gift-content-product">' +
        '<div class="af-gift-content-photo" data-market-image="' + esc(p.id) + '" data-alt="' + esc(p.name) + '">' +
        (state.imgs[p.id] ? '<img class="af-photo" src="' + esc(state.imgs[p.id]) + '" alt="" loading="lazy">' :
          '<img class="af-showcase-placeholder" src="logo.svg?v=2" alt="" aria-hidden="true">') + '</div>' +
        '<div class="af-gift-content-copy"><h4>' + esc(p.name) + '</h4><p>' + esc(formatPrice(p.price,p.currency)) +
        '</p><button type="button" class="af-market-secondary" data-gift-product="' + esc(p.id) + '">Voir le contenu et les détails</button></div></article>';
    }).join("") : '<p>Aucun cadeau n’est disponible actuellement. Revenez consulter nos nouveautés.</p>';
    var layer = modal('<button type="button" class="af-modal-x" aria-label="Fermer">×</button>' +
      '<div class="af-gift-dialog"><div class="af-gift-dialog-header"><span class="af-showcase-eyebrow">Cadeaux AfriFlow</span>' +
      '<h2>' + esc(title) + '</h2><p>' + esc(intro) + '</p></div>' +
      '<div class="af-gift-content-grid">' + cards + '</div></div>');
    layer.querySelector(".af-modal-x").onclick = closeModal;
    layer.querySelectorAll("[data-gift-product]").forEach(function (button) {
      button.onclick = function () {
        var product = productById(button.dataset.giftProduct);
        if (product) openDetail(product);
      };
    });
    items.forEach(function (p) {
      if (state.imgs[p.id]) return;
      resolveImage(p,0).then(function (url) { if (url && el("afModal")) applyImage(p.id,url); });
    });
  }
  function marketShowcaseHtml() {
    var offers = state.products.filter(function (item) { return !isAnnouncement(item) && item.is_active !== false; });
    var featured = offers.filter(inStock);
    var discounted = featured.filter(function (p) { return discountPercent(p) > 0; })
      .sort(function (a, b) { return discountPercent(b) - discountPercent(a); });
    var promo = discounted[0] || featured.find(function (p) { return !!p.promotion_label; }) || featured[0];
    var gift = featured.find(function (p) { return /coffret|cadeau|assortiment|box|découverte/i.test(p.name || "") && (!promo || p.id !== promo.id); }) ||
      featured.find(function (p) { return !promo || p.id !== promo.id; }) || promo;
    var second = discounted.find(function (p) { return !promo || p.id !== promo.id; }) ||
      featured.find(function (p) { return (!promo || p.id !== promo.id) && (!gift || p.id !== gift.id); }) || gift;
    var promoText = promo ? (discountPercent(promo) ? "−" + discountPercent(promo) + " % sur ce produit" : "Produit à découvrir") : "Les saveurs d’Afrique";
    var bigCard = '<article class="af-showcase-card af-showcase-main"><div class="af-showcase-copy">' +
      '<span class="af-showcase-eyebrow">' + icon("sparkle") + ' À la une AfriFlow</span>' +
      '<h3>' + (promo ? esc(promo.name) : "Découvrez nos produits d’Afrique") + '</h3>' +
      '<p>' + esc(promoText) + '</p>' +
      (promo ? '<button type="button" class="af-showcase-cta" data-market-detail="' + esc(promo.id) + '">Découvrir ' + icon("back") + '</button>' :
        '<button type="button" class="af-showcase-cta" data-market-scroll="products">Voir le catalogue ' + icon("back") + '</button>') +
      '</div><div class="af-showcase-art">' + showcasePhoto(promo) + '</div></article>';
    var promoLabel = second && discountPercent(second) ? "−" + discountPercent(second) + " %" : "Sélection";
    var offerCard = '<article class="af-showcase-card af-showcase-deal">' +
      '<span class="af-showcase-pill">' + esc(promoLabel) + '</span>' +
      '<h3>' + (second ? esc(second.name) : "Nos offres") + '</h3>' +
      showcasePhoto(second) +
      (second ? '<button type="button" data-market-detail="' + esc(second.id) + '" class="af-showcase-text-link">Voir le produit ' + icon("back") + '</button>' : '<span>À découvrir</span>') + '</article>';
    var giftCard = '<article class="af-showcase-card af-showcase-gifts">' +
      '<h3>' + icon("sparkle") + ' Cadeaux</h3>' +
      '<button type="button" class="af-gift-open" data-showcase-gifts aria-label="Découvrir le contenu des cadeaux">' +
        '<span class="af-gift-photo-wrap"><img class="af-gift-art af-gift-photo" src="https://images.pexels.com/photos/31496295/pexels-photo-31496295/free-photo-of-elegant-gift-box-with-green-and-gold-ribbons.jpeg?auto=compress&amp;dpr=1&amp;h=750&amp;w=1260" alt="Photographie d’un paquet cadeau vert aux rubans dorés" loading="lazy" decoding="async"><span class="af-gift-brand" aria-hidden="true"><img src="logo.svg?v=2" alt=""></span></span>' +
        '<span class="af-gift-open-label">Voir ce que contient la sélection ' + icon("back") + '</span>' +
      '</button>' +
      '<p>Découvrez des produits d’Afrique pour composer un cadeau.</p>' +
      '<small class="af-gift-photo-credit">Photo : <a href="https://www.pexels.com/photo/elegant-gift-box-with-green-and-gold-ribbons-31496295/" target="_blank" rel="noopener noreferrer">Grzegorz Lewandowski / Pexels</a></small>' +
      '</article>';
    // Curated country-specific photos (Wikimedia Commons) and representative strengths.
    // A country is more than one industry: these are illustrative editorial themes.
    var photos = [
      { code:"CIV", country:"Côte d’Ivoire", strength:"Cacao", detail:"Culture du cacao et savoir-faire agricole", file:"Cacao fruit in Côte d'Ivoire (6).JPG", place:"Cacaoyère en Côte d’Ivoire" },
      { code:"TGO", country:"Togo", strength:"Commerce et artisanat", detail:"Marchés et échanges à Lomé", file:"Lomé grand market.jpg", place:"Grand Marché de Lomé, Togo" },
      { code:"GHA", country:"Ghana", strength:"Artisanat", detail:"Poterie et échanges dans les marchés", file:"A typical african market in Northern Ghana.jpg", place:"Marché dans le nord du Ghana" },
      { code:"BEN", country:"Bénin", strength:"Patrimoine culturel", detail:"Ouidah et les traditions vodun", file:"Voodoo Temple (Ouidah, Benin).jpg", place:"Ouidah, Bénin" },
      { code:"TZA", country:"Tanzanie", strength:"Paysages et tourisme", detail:"Le Kilimandjaro et les grands espaces", file:"View of Mt. Kilimanjaro at a distance.jpg", place:"Kilimandjaro, Tanzanie" },
      { code:"KEN", country:"Kenya", strength:"Thé", detail:"Paysages agricoles et plantations de thé", file:"Tea Plantations Kenya.jpg", place:"Plantations de thé, Kenya" },
      { code:"MAR", country:"Maroc", strength:"Artisanat et souks", detail:"Savoir-faire des marchés traditionnels", file:"MoroccoMarrakech souq.jpg", place:"Souk de Marrakech, Maroc" },
      { code:"SEN", country:"Sénégal", strength:"Patrimoine et tourisme", detail:"L’île historique de Gorée", file:"Island of Gorée, Senegal.jpg", place:"Île de Gorée, Sénégal" }
    ];
    var photoHtml = photos.map(function (p, index) {
      var href = 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(p.file).replace(/%20/g, '_');
      var src = 'https://commons.wikimedia.org/wiki/Special:FilePath/' + encodeURIComponent(p.file).replace(/%20/g, '_') + '?width=960';
      return '<figure class="af-africa-frame' + (index === 0 ? ' is-active' : '') + '" data-country="' + esc(p.code) + '">' +
        '<div class="af-africa-photo"><img src="' + esc(src) + '" loading="' + (index === 0 ? 'eager' : 'lazy') + '" decoding="async" alt="' + esc(p.place) + '">' +
        '<div class="af-country-map" data-country-map="' + esc(p.code) + '" aria-hidden="true"></div></div>' +
        '<figcaption><strong>' + esc(p.country) + ' · ' + esc(p.strength) + '</strong><span>' + esc(p.detail) + '</span>' +
        '<small>' + esc(p.place) + '</small></figcaption></figure>';
    }).join('');
    var credits = '<span>Photos documentaires localisées : </span>' + photos.map(function (p) {
      return '<a href="https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(p.file).replace(/%20/g, '_') +
        '" target="_blank" rel="noopener noreferrer" title="Photographie, auteur et licence sur Wikimedia Commons">' + esc(p.country) + '</a>';
    }).join(' · ');
    var africa = '<article class="af-showcase-card af-africa-gallery"><div class="af-africa-heading"><span class="af-showcase-eyebrow">' +
      icon("globe") + ' Regards d’Afrique</span><h3>Les richesses de nos pays</h3><p>Productions, artisanat, paysages et patrimoine</p></div>' +
      '<div class="af-africa-images" aria-label="Photographies géolocalisées par pays et leurs atouts">' + photoHtml + '</div>' +
      '<div class="af-africa-credits">' + credits + '</div></article>';
    return '<section class="af-market-showcase" aria-label="Sélections AfriFlow et Afrique en images">' +
      bigCard + offerCard + giftCard + africa + '</section>';
  }
  function catalogContent() {
    var products = filteredProducts();
    return (catalogNarrowed() ? "" : '<section class="af-ali">' + catsHtml() + heroHtml() + sideHtml() + scrollCueHtml() + "</section>" +
      '<details class="af-buyer-guide"><summary>Produits africains · Livraison, paiement et retours</summary>' +
      '<p><strong>Avant de commander</strong> — Choisissez un produit et indiquez votre pays dans la demande de devis. Demandez confirmation du pays d’expédition, du délai, des frais de port et des éventuels droits de douane.</p>' +
      '<p><strong>Paiement</strong> — En mode test, la simulation ne débite aucun montant. Faites préciser la devise et le moyen de paiement sur le devis.</p>' +
      '<p><strong>Retours et litiges</strong> — Avant d’accepter, vérifiez le délai de retour, l’adresse et la prise en charge des frais. Conservez votre devis et vos échanges. Si un certificat AfriFlow vous est présenté, scannez son QR code pour vérifier sa validité.</p></details>')
      // Results are immediately visible during search and filtering.
      + '<div class="af-market-section-head" id="afProductsTop"><h2>' + (state.favoriteOnly ? "Vos favoris" : state.category ? esc(state.category) : "Nos produits") + "</h2><p>" + (products.length + " produit" + (products.length !== 1 ? "s" : "")) + "</p></div>"
      + catalogFiltersHtml() + productsHtml(products)
      + (catalogNarrowed() ? "" : marketShowcaseHtml()) + announcementsHtml()
      + (isAdmin() ? adminPanel() : "");
  }
  function waitContent() {
    return '<section class="af-market-wait"><h1>Espace partenaire en préparation</h1><p>Votre demande de rôle partenaire est enregistrée. Cet espace sera ouvert prochainement. En attendant, vous pouvez revenir à la vitrine publique de la Marketplace.</p><button type="button" class="af-market-primary" id="afPartnerCatalog">Voir la Marketplace</button></section>';
  }
  function shareholderWaitContent() {
    return '<section class="af-market-wait"><h1>Validation actionnaire en attente</h1><p>Votre demande a bien été reçue. Un administrateur AfriFlow doit la valider avant l’ouverture de tout espace actionnaire. Vous pouvez consulter la Marketplace pendant ce temps.</p><button type="button" class="af-market-primary" id="afShareholderCatalog">Voir la Marketplace</button></section>';
  }
  function marketInstallButton(css){
    if(!window.AfriFlowInstall?.available())return "";
    var label=mt("Installer AfriFlow","Install AfriFlow");
    return '<button type="button" class="'+css+' af-market-install-trigger" data-af-market-install lang="'+publicLang()+'" aria-label="'+label+'" title="'+label+'" aria-haspopup="dialog" aria-controls="afPwaHelp"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M7.5 18.5H6a4 4 0 0 1-.6-7.95A7 7 0 0 1 19 9.9a4.3 4.3 0 0 1-.7 8.6H16.5"/><path d="M12 12v9m0 0-3.2-3.2M12 21l3.2-3.2"/></svg></button>';
  }
  function top() {
    var workspace = state.context.kind !== "public", partner = !publicMode() && ["partner_waiting","partner_approved"].includes(roleMode(state.context.market));
    return '<header class="af-market-top"><div class="af-market-topline">'
      + '<a class="af-market-brand" href="#" id="afMarketHome"><img src="logo.svg?v=2" alt=""><b>Afri<span>FloW</span> Marketplace</b></a>'
      + (partner ? '<div class="af-market-search af-partner-top-label">Portail commercial partenaire</div>' : '<form class="af-market-search" id="afMarketSearch"><input id="afMarketSearchInput" value="' + esc(state.term) + '" type="search" placeholder="Rechercher un produit, une catégorie…" aria-label="Rechercher dans la Marketplace"><button type="submit" aria-label="Rechercher">' + icon("search") + '<span>Rechercher</span></button></form>')
      + (!partner ? '<label class="af-currency" title="Devise d’affichage"><span>Devise</span><select id="afCurrency" aria-label="Choisir la devise d’affichage"><option value="XOF"' + (currentCurrency() === "XOF" ? " selected" : "") + '>FCFA (XOF)</option><option value="XAF"' + (currentCurrency() === "XAF" ? " selected" : "") + '>FCFA (XAF)</option><option value="EUR"' + (currentCurrency() === "EUR" ? " selected" : "") + '>Euro (EUR)</option><option value="USD"' + (currentCurrency() === "USD" ? " selected" : "") + '>Dollar US (USD)</option><option value="GBP"' + (currentCurrency() === "GBP" ? " selected" : "") + '>Livre sterling (GBP)</option><option value="CHF"' + (currentCurrency() === "CHF" ? " selected" : "") + '>Franc suisse (CHF)</option><option value="CAD"' + (currentCurrency() === "CAD" ? " selected" : "") + '>Dollar canadien (CAD)</option><option value="CNY"' + (currentCurrency() === "CNY" ? " selected" : "") + '>Yuan chinois (CNY)</option><option value="JPY"' + (currentCurrency() === "JPY" ? " selected" : "") + '>Yen japonais (JPY)</option><option value="ZAR"' + (currentCurrency() === "ZAR" ? " selected" : "") + '>Rand sud-africain (ZAR)</option></select></label>' : '')
      + (workspaceAvailable() ? '<button type="button" class="af-market-link" id="afMarketBack">' + icon("back") + '<span>Retour à mon espace</span></button>' : '')
      + (state.context.kind === "public" ? '<button type="button" class="af-market-link" id="afMarketSignIn">' + icon("user") + '<span>Se connecter</span></button>' : "")
      + (state.context.kind === "authenticated" ? '<button type="button" class="af-market-link" id="afMarketAccount">' + icon("user") + '<span>Mon compte</span></button>' : "")
      + (!partner ? '<button type="button" class="af-market-cart" id="afMarketCart" aria-label="Ouvrir le panier">' + icon("bag") + '<span>Panier</span><b>' + cartCount() + '</b></button>' : '')
      + (state.context.kind !== "public" ? '<button type="button" class="af-market-link" id="afCODOrders">'+icon("bag")+'<span>Commandes</span>'+(partner?'<b data-cod-count class="af-cod-count" hidden></b>':"")+'</button>' : "")
      + (state.context.kind === "authenticated" ? '<button type="button" class="af-market-link" id="afMarketSignOut">' + icon("logout") + '<span>Déconnexion</span></button>' : "")
      + marketInstallButton("af-market-link")
      + '</div>' + (!partner ? '<nav class="af-market-nav" aria-label="Navigation Marketplace">' +
        '<button type="button" data-market-category="">' + icon("grid") + 'Tout le marché</button>' +
        '<button type="button" data-market-jump="categories">' + icon("categories") + 'Catégories</button>' +
        '<button type="button" data-market-jump="products">' + icon("bag") + 'Nos produits</button>' +
        '<button type="button" data-market-jump="news">' + icon("globe") + 'Actualités</button>' +
        '<button type="button" data-market-favorites aria-pressed="'+!!state.favoriteOnly+'">' + icon("heart") + '<span data-favorite-count>Favoris (' + state.favorites.length + ')</span></button>' +
        '<span class="af-market-nav-trust">' + icon("sparkle") + 'Produits contrôlés · Support AfriFlow</span></nav>' : '') + "</header>";
  }
  function adminPanel() {
    var choices = state.adminProducts.length ? state.adminProducts : state.products;
    var opts = choices.map(function (product) { return '<option value="' + esc(product.id) + '">' + esc(product.name) + "</option>"; }).join("");
    return '<section class="af-market-admin" id="afMarketAdmin"><h2>Administration de la Marketplace</h2><p>Les originaux et variantes sont envoyés depuis ici vers Dropbox. Seules les variantes approuvées entrent dans la rotation horaire.</p><div class="af-market-admin-quick"><button type="button" class="af-market-primary" id="afPublishAnnouncement">Publier une annonce ou une affiche</button><small>Réservé aux administrateurs : l’affiche apparaîtra dans « À la une chez AfriFlow », sans panier.</small></div>'
      + '<div class="af-market-admin-grid">'
      + '<form class="af-market-admin-card" id="afProductUpload"><h3>Ajouter une fiche</h3><div id="afDropboxStatus" class="af-market-status">Vérification de Dropbox…</div><button type="button" class="af-market-secondary" id="afDropboxReconnect">Reconnecter Dropbox</button><label>Type de fiche<select name="listingType"><option value="product">Produit commercial</option><option value="announcement">Annonce / actualité</option></select></label><label>Nom du produit ou titre de l’annonce<input required name="name" maxlength="160"></label><label>Catégorie<input required name="category" maxlength="80" value="Découvrir"></label><label>Prix (facultatif pour une annonce)<input name="price" type="number" min="0" step="0.01"></label><label>Ancien prix (promotion réelle)<input name="compareAtPrice" type="number" min="0" step="0.01"></label><label>Devise<select name="currency"><option>XOF</option><option>EUR</option><option>USD</option></select></label><label>Quantité minimale (facultatif)<input name="minimumOrderQuantity" type="number" min="1" step="1"></label><label>Pays / origine (facultatif)<input name="originCountry" maxlength="80" placeholder="Pays concerné"></label><label>Délai ou livraison (facultatif)<input name="deliveryInfo" maxlength="160" placeholder="Ex. Expédition sous 3 à 5 jours"></label><label>Badge promotion (facultatif)<input name="promotionLabel" maxlength="40" placeholder="Ex. Offre de lancement"></label><label>Description<textarea name="description" maxlength="4000"></textarea></label><label>Photo originale<input required name="image" type="file" accept="image/jpeg,image/png,image/webp"></label><small>Les annonces sont séparées des produits et ne sont jamais ajoutées au panier.</small><button class="af-market-primary">Envoyer vers Dropbox</button></form>'
      + '<form class="af-market-admin-card" id="afVariantUpload"><h3>Ajouter une variante</h3><label>Produit<select required name="productId">' + opts + '</select></label><label>Image de variante<input required name="image" type="file" accept="image/jpeg,image/png,image/webp"></label><label>Origine<select name="source"><option value="manual">Retouche manuelle</option><option value="ai">Création IA validée manuellement</option></select></label><label>Consigne / provenance<textarea name="prompt" maxlength="2000" placeholder="Ex. conserver fidèlement le produit, éclairage naturel…"></textarea></label><small>Une variante reste invisible tant qu’elle n’est pas approuvée.</small><button class="af-market-primary">Envoyer la variante</button></form>'
      + '<form class="af-market-admin-card" id="afAiRequest"><h3>Pipeline IA</h3><div id="afAiStatus" class="af-market-status">Vérification de la configuration…</div><label>Produit<select required name="productId">' + opts + '</select></label><label>Consigne de transformation<textarea required name="prompt" minlength="8" maxlength="2000" placeholder="Conserver exactement le produit ; modifier seulement l’ambiance…"></textarea></label><small>L’IA travaille uniquement côté serveur. Chaque variante créée reste en attente de votre approbation.</small><button class="af-market-secondary">Créer une variante IA</button></form>'
      + '</div><div id="afMarketAdminList" class="af-market-admin-list"><p>Chargement des brouillons et variantes…</p></div><div id="afMarketQuotes" class="af-market-admin-list"></div><div id="afAccessAdmin" class="af-partner-admin"><p>Chargement des utilisateurs et des accès…</p></div><div id="afPartnerAdmin" class="af-partner-admin"><p>Chargement des partenaires commerciaux…</p></div><div id="afDisputeAdmin" class="af-partner-admin"><p>Chargement des contestations…</p></div></section>';
  }
  // Translations in widely used official languages; independent of the user's locale.
  // Keep the accessible label stable while the decorative text is animated.
  var welcomeTranslations = [
    ["fr", "Bienvenue"], ["en", "Welcome"], ["pt", "Bem-vindo"],
    ["es", "Bienvenido"], ["ar", "أهلاً وسهلاً"], ["sw", "Karibu"],
    ["de", "Willkommen"], ["it", "Benvenuto"], ["nl", "Welkom"],
    ["zh", "欢迎"], ["hi", "स्वागत है"], ["ja", "ようこそ"],
    ["ko", "환영합니다"], ["ru", "Добро пожаловать"], ["tr", "Hoş geldiniz"],
    ["id", "Selamat datang"], ["el", "Καλώς ήρθατε"], ["he", "ברוכים הבאים"]
  ];
  var welcomeTimer = null;
  function clearWelcomeAnimation() {
    if (welcomeTimer !== null) clearTimeout(welcomeTimer);
    welcomeTimer = null;
  }
  function startWelcomeAnimation() {
    clearWelcomeAnimation();
    var title = document.querySelector("#market-view .af-welcome-animated");
    if (!title) return;
    var reduced = window.matchMedia && window.matchMedia("(max-width: 700px), (prefers-reduced-motion: reduce)").matches;
    if (reduced) { title.textContent = "Bienvenue"; return; }
    var words = welcomeTranslations, index = 0;
    var segmenter = typeof Intl !== "undefined" && Intl.Segmenter
      ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;
    function characters(word) {
      return segmenter ? Array.from(segmenter.segment(word), function (part) { return part.segment; }) : Array.from(word);
    }
    function step() {
      if (!title.isConnected) { clearWelcomeAnimation(); return; }
      var entry = words[index], letters = characters(entry[1]), visible = 0, deleting = false;
      title.lang = entry[0];
      title.dir = entry[0] === "ar" || entry[0] === "he" ? "rtl" : "ltr";
      title.textContent = "";
      function tick() {
        if (!title.isConnected) { clearWelcomeAnimation(); return; }
        if (document.hidden) {
          welcomeTimer = setTimeout(tick, 1000);
          return;
        }
        if (!deleting) {
          visible = Math.min(visible + 1, letters.length);
          title.textContent = letters.slice(0, visible).join("");
          if (visible === letters.length) {
            deleting = true;
            welcomeTimer = setTimeout(tick, 1800);
          } else welcomeTimer = setTimeout(tick, 95);
        } else {
          visible = Math.max(visible - 1, 0);
          title.textContent = letters.slice(0, visible).join("");
          if (visible === 0) {
            index = (index + 1) % words.length;
            welcomeTimer = setTimeout(step, 380);
          } else welcomeTimer = setTimeout(tick, 60);
        }
      }
      tick();
    }
    step();
  }
  var africaGalleryTimer = null;
  function startAfricaGallery() {
    if (africaGalleryTimer) clearInterval(africaGalleryTimer);
    africaGalleryTimer = null;
    var gallery = document.querySelector("#market-view .af-africa-images");
    if (!gallery) return;
    var frames = Array.from(gallery.querySelectorAll(".af-africa-frame"));
    if (!frames.length) return;
    var current = 0;
    // GeoJSON outlines are genuine country borders, not decorative approximations.
    frames.forEach(function(frame){
      var code = frame.getAttribute("data-country");
      var target = frame.querySelector("[data-country-map]");
      if (!code || !target) return;
      fetch("https://raw.githubusercontent.com/johan/world.geo.json/master/countries/" + code + ".geo.json")
        .then(function(response){ if(!response.ok) throw Error("Carte indisponible"); return response.json(); })
        .then(function(json){
          if (!target.isConnected || !json.geometry) return;
          var polygons = json.geometry.type === "Polygon" ? [json.geometry.coordinates] :
            json.geometry.type === "MultiPolygon" ? json.geometry.coordinates : [];
          var dots = [];
          polygons.forEach(function(poly){poly.forEach(function(ring){ring.forEach(function(pt){
            if(Array.isArray(pt)&&Number.isFinite(pt[0])&&Number.isFinite(pt[1])) dots.push(pt);
          });});});
          if(!dots.length)return;
          var minX=Math.min.apply(null,dots.map(function(p){return p[0];}));
          var maxX=Math.max.apply(null,dots.map(function(p){return p[0];}));
          var minY=Math.min.apply(null,dots.map(function(p){return p[1];}));
          var maxY=Math.max.apply(null,dots.map(function(p){return p[1];}));
          var scale=Math.min(85/Math.max(maxX-minX,.001),85/Math.max(maxY-minY,.001));
          var dx=(100-(maxX-minX)*scale)/2,dy=(100-(maxY-minY)*scale)/2;
          var path=polygons.map(function(poly){return poly.map(function(ring){
            return ring.map(function(pt,i){
              var x=(dx+(pt[0]-minX)*scale).toFixed(2);
              var y=(100-dy-(pt[1]-minY)*scale).toFixed(2);
              return (i?"L":"M")+x+" "+y;
            }).join(" ")+" Z";
          }).join(" ");}).join(" ");
          var svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
          svg.setAttribute("viewBox","0 0 100 100");svg.setAttribute("focusable","false");
          var shape=document.createElementNS("http://www.w3.org/2000/svg","path");
          shape.setAttribute("d",path);svg.appendChild(shape);target.appendChild(svg);
        }).catch(function(){/* Country label remains visible if maps cannot load. */});
    });
    africaGalleryTimer = setInterval(function(){
      if (document.hidden || !gallery.isConnected) return;
      frames[current].classList.remove("is-active");
      current = (current+1)%frames.length;
      frames[current].classList.add("is-active");
    }, 6500);
  }
  var codAlertBusy=false;
  async function refreshOrderAlerts(){
    var panel=el("afPartnerOrderAlert"),orders=el("afCODOrders");
    if(!panel||!orders||document.hidden||!document.body.classList.contains("af-market-mode")||!window.AfriCOD||codAlertBusy)return;
    codAlertBusy=true;
    try{
      var count=await window.AfriCOD.pendingCount();
      if(panel!==el("afPartnerOrderAlert")||orders!==el("afCODOrders"))return;
      var badge=orders.querySelector("[data-cod-count]");if(badge){badge.hidden=!count;badge.textContent=String(count);orders.setAttribute("aria-label",count?"Commandes : "+count+" à valider":"Commandes");}
      panel.hidden=!count;panel.querySelector("[data-cod-alert-text]").textContent=count===1?"Une nouvelle commande attend votre validation.":count+" commandes attendent votre validation.";
    }catch(_error){if(panel===el("afPartnerOrderAlert")){panel.hidden=true;var badge=orders.querySelector("[data-cod-count]");if(badge)badge.hidden=true;orders.setAttribute("aria-label","Commandes");}}
    finally{codAlertBusy=false;}
  }
  window.addEventListener("afri:cod-changed",refreshOrderAlerts);
  document.addEventListener("visibilitychange",function(){if(!document.hidden)refreshOrderAlerts();});
  setInterval(refreshOrderAlerts,30000);
  // Public storefront: shared appearance, but only server catalogue rows can enter the cart.
  var publicCatalogStatus="loading";
  var publicCategories=[
    ["Fruits séchés","Dried fruit","mango"],["Épicerie","Pantry","cacao"],["Beauté naturelle","Natural beauty","karite"],
    ["Boissons","Drinks","hibiscus"],["Artisanat","Crafts","panier"],["Textile wax","Wax textiles","wax"]
  ];
  // Photo lookup only: these labels never create public offers.
  var publicImageLabels=[
    ["cajou","Noix de cajou grillée","Roasted cashews",1],["karite","Beurre de karité pur","Shea butter",2],
    ["cacao","Cacao en poudre","Cocoa powder",1],["cafe","Café arabica","Arabica coffee",3],
    ["miel","Miel d’acacia","Acacia honey",1],["ananas","Ananas séché","Dried pineapple",0],
    ["moringa","Moringa en poudre","Moringa powder",2],["baobab","Baobab en poudre","Baobab powder",3],
    ["hibiscus","Hibiscus séché (bissap)","Dried hibiscus",3],["wax","Pagne wax — coupon","Wax fabric",5],
    ["panier","Panier tissé main","Handwoven basket",4],["dattes","Dattes","Dates",1]
  ].map(function(a){return {key:a[0],name:a[1],english:a[2],category:publicCategories[a[3]][0]};});
  var publicAssetUrl={"hero": "./assets/storefront/hero.webp", "mango": "./assets/storefront/mango.webp", "mascotte": "./assets/storefront/mascotte.webp", "cajou": "./assets/storefront/cajou.webp", "karite": "./assets/storefront/karite.webp", "cacao": "./assets/storefront/cacao.webp", "cafe": "./assets/storefront/cafe.webp", "miel": "./assets/storefront/miel.webp", "ananas": "./assets/storefront/ananas.webp", "moringa": "./assets/storefront/moringa.webp", "baobab": "./assets/storefront/baobab.webp", "hibiscus": "./assets/storefront/hibiscus.webp", "wax": "./assets/storefront/wax.webp", "panier": "./assets/storefront/panier.webp", "dattes": "./assets/storefront/dattes.webp", "benin": "./assets/storefront/benin.webp", "cacao-pays": "./assets/storefront/cacao-pays.webp", "senegal": "./assets/storefront/senegal.webp", "kenya": "./assets/storefront/kenya.webp"};
  function publicPhoto(key,alt){
    var url=publicAssetUrl[key];
    return url?'<img loading="lazy" decoding="async" src="'+esc(url)+'" alt="'+esc(alt||"")+'">':'<img loading="lazy" src="./logo.svg?v=2" alt="">';
  }
  function publicAssetKey(p){
    if(searchKey(p.name).includes("mangue"))return "mango";
    var a=publicImageLabels.find(function(v){return searchKey(p.name).includes(searchKey(v.name).split(" ")[0]);});
    return a?a.key:"hero";
  }
  function publicCover(p){return p.id&&p.original_path?media(p):publicPhoto(p.key||publicAssetKey(p),"");}
  function publicMode(){
    return inCustomerPreview()||(!isAdmin()&&!rolePanel);
  }
  function marketPref(key,fallback){try{return privacy.get(key,fallback);}catch(_){return fallback;}}
  function publicLang(){return marketPref("af_market_lang","fr")==="en"?"en":"fr";}
  function publicTheme(){return marketPref("af_market_theme","light")==="dark"?"dark":"light";}
  function mt(fr,en){return publicLang()==="en"?en:fr;}
  function publicCategory(p){
    var c=String(p.category||"");
    return publicCategories.find(function(k){return searchKey(c).includes(searchKey(k[0]));})?.[0]||c;
  }
  function publicCategoryLabel(c){return mt(c,publicCategories.find(function(k){return k[0]===c;})?.[1]||c);}
  function publicListed(p){return !!(p&&p.id)&&!isAnnouncement(p)&&p.is_active===true&&searchKey(p.name)!=="annonce"&&searchKey(p.category)!=="bienvenue";}
  function publicCanBuy(p){return !!(p.id&&publicListed(p)&&p.is_in_stock===true&&hasUnitPrice(p));}
  function publicName(p){return mt(p.name,p.english||p.name);}
  function publicPrice(p){return p.id&&hasUnitPrice(p)?formatPrice(p.price,p.currency):mt("Sur demande","On request");}
  function publicMark(p){
    if(!p.id||!["made","verified"].includes(p.afriflow_badge))return "";
    var made=p.afriflow_badge==="made",label=made?mt("Fabriqué par AfriFlow","Made by AfriFlow"):mt("Validé par AfriFlow","Verified by AfriFlow");
    return '<span class="afm-made-badge" data-kind="'+(made?"made":"verified")+'"><img src="./logo.svg?v=2" width="16" height="16" alt=""><span>'+label+'</span></span>';
  }
  function publicKey(p){return ' data-market-detail="'+esc(p.id)+'"';}
  function publicImgSlot(p){
    return p.id&&p.original_path?' data-market-image="'+esc(p.id)+'" data-alt="'+esc(p.name)+'"':'';
  }
  function publicOffers(rows){return rows.filter(publicListed);}
  function publicServices(p){
    var label=mt("Délai à confirmer","Delivery time to confirm");
    return '<div class="afm-card-service" data-pub-cues><small class="afm-card-delivery">'+icon("bag")+'<span>'+label+'</span></small><small class="afm-card-return">'+icon("back")+'<span>'+mt("Retours : à vérifier","Returns: check terms")+'</span></small></div>';
  }
  function publicCard(p){
    var buy=publicCanBuy(p);
    return '<article class="afm-card'+(buy?"":" afm-pub-request")+'"><div class="afm-img af-media"'+publicImgSlot(p)+'>'+publicCover(p)+(p.id?favoriteButton(p):"")+'</div>'+
      '<h3>'+esc(publicName(p))+'</h3><div class="afm-price">'+esc(publicPrice(p))+publicMark(p)+'</div>'+
      '<p class="afm-origin">'+esc(p.origin_country||publicCategoryLabel(publicCategory(p)))+'</p>'+
      '<p class="afm-ship">'+(p.id&&p.minimum_order_quantity?'Min. '+esc(p.minimum_order_quantity)+' '+mt("unité(s)","unit(s)"):buy?"":mt("Sur demande","On request"))+'</p>'+publicServices(p)+
      '<button type="button" class="afm-open-offer afm-add"'+publicKey(p)+'>'+ mt("Ajouter au panier","Add to cart")+'</button></article>';
  }
  function publicCategoriesHtml(){
    return '<nav class="afm-cats" id="afMarketCategories" aria-label="'+mt("Catégories","Categories")+'">'+
      [["","All products","hero"]].concat(publicCategories).map(function(k){
        var label=k[0]?mt(k[0],k[1]):mt("Tout le marché","All products");
        return '<button type="button" class="afm-cat'+(state.category===k[0]?' afm-cat-on':'')+'" data-market-category="'+esc(k[0])+'" aria-pressed="'+(state.category===k[0])+'"><span class="afm-cat-thumb">'+publicPhoto(k[2])+'</span><span class="afm-cat-label">'+esc(label)+'</span></button>';
      }).join("")+'</nav>';
  }
  function publicIntro(filtered){
    var spotlight = filtered ? "" :
      '<section class="af-store-spotlight">'+
      '<div><small>'+mt("Sélection AfriFlow","AfriFlow selection")+'</small><h1>'+mt("Du territoire africain<br>vers le monde","From Africa<br>to the world")+'</h1>'+
      '<button type="button" data-browse-offers>'+mt("Explorer les produits","Explore products")+' <span aria-hidden="true">→</span></button></div></section>';
    return '<div class="af-hub'+(filtered?' is-filtered':'')+'"><div class="af-depts"><strong>'+mt("Catégories","Categories")+'</strong>'+publicCategoriesHtml()+'</div>'+spotlight+
      '<aside class="af-trade"><small>'+mt("Achats en gros","Wholesale")+'</small><strong>'+mt("Un besoin précis ?","Looking for something?")+'</strong><p>'+mt("Indiquez le produit, la quantité et le pays de livraison pour obtenir une offre.","Specify the product, quantity and destination to get an offer.")+'</p>'+
      '<button type="button" class="af-request" data-pub-quote>'+mt("Demander un devis","Request a quote")+'</button><div class="af-tools">'+marketInstallButton("af-store-install")+'<nav class="afm-social-links" aria-label="'+mt("Réseaux sociaux AfriFlow","AfriFlow social media")+'"><a href="https://www.facebook.com/profile.php?id=61597298624718" target="_blank" rel="noopener noreferrer" aria-label="AfriFlow sur Facebook" title="Facebook"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M22 12a10 10 0 1 0-11.56 9.88v-6.99H7.9V12h2.54V9.8c0-2.51 1.49-3.9 3.78-3.9 1.1 0 2.24.2 2.24.2v2.47H15.2c-1.25 0-1.64.78-1.64 1.58V12h2.79l-.45 2.89h-2.34v6.99A10 10 0 0 0 22 12Z"/></svg></a><a href="https://www.linkedin.com/company/afriflow/" target="_blank" rel="noopener noreferrer" aria-label="AfriFlow sur LinkedIn" title="LinkedIn"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M5.2 7.6a2 2 0 1 1 0-4 2 2 0 0 1 0 4ZM3.55 9h3.3v11.4h-3.3V9Zm5.55 0h3.16v1.56h.05A3.47 3.47 0 0 1 15.43 8.8c3.34 0 3.97 2.2 3.97 5.06v6.54h-3.3v-5.8c0-1.38-.03-3.16-1.93-3.16-1.94 0-2.24 1.51-2.24 3.06v5.9H9.1V9Z"/></svg></a></nav><div class="afm-theme-control afm-theme-icons" role="group" aria-label="'+mt("Thème","Theme")+'"><button type="button" data-afm-theme="light" aria-pressed="'+(publicTheme()==="light")+'" aria-label="'+mt("Clair","Light")+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2m0 15v2M2.5 12h2m15 0h2M5.28 5.28l1.42 1.42m10.6 10.6 1.42 1.42M18.72 5.28l-1.42 1.42M6.7 17.3l-1.42 1.42"/></svg></button><button type="button" data-afm-theme="dark" aria-pressed="'+(publicTheme()==="dark")+'" aria-label="'+mt("Sombre","Dark")+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true"><path d="M20.2 15.15A8.8 8.8 0 0 1 8.85 3.8 8.9 8.9 0 1 0 20.2 15.15Z"/></svg></button></div></div></aside></div>';
  }
  function publicHeader(){
    var legacy=top(), currency=legacy.match(/<label class="af-currency"[\s\S]*?<\/label>/)?.[0]||"";
    return '<header class="afm-head af-market-top"><a class="afm-logo" href="#" id="afMarketHome"><img src="./logo.svg?v=2" width="56" height="56" alt=""><div><strong>AfriFlow</strong><span>Marketplace</span></div></a>'+
      '<form class="afm-searchform" id="afMarketSearch" role="search"><input class="afm-search" id="afMarketSearchInput" value="'+esc(state.term)+'" type="search" aria-label="'+mt("Recherche","Search")+'" placeholder="'+mt("Produit, catégorie ou pays","Product, category, or country")+'"><button type="submit">'+icon("search")+'<span>'+mt("Rechercher","Search")+'</span></button></form>'+
      '<div class="afm-head-actions">'+currency+'<div class="afm-languages" role="group" aria-label="'+mt("Langue","Language")+'"><button type="button" data-pub-lang="fr" aria-pressed="'+(publicLang()==="fr")+'">FR</button><button type="button" data-pub-lang="en" aria-pressed="'+(publicLang()==="en")+'">EN</button></div>'+
      '<button type="button" class="afm-cart" id="afMarketCart">'+icon("bag")+'<span>'+mt("Panier","Cart")+'</span> <b class="afm-count">'+cartCount()+'</b></button></div></header>'+
      '<aside class="afm-welcome afm-welcome-strip">'+publicPhoto("mascotte")+'<div><h2 class="afm-welcome-word">'+mt("Bienvenue","Welcome")+'</h2><p>'+mt("Bienvenue sur la Marketplace, où que vous soyez.","Welcome to the marketplace, wherever you are.")+'</p></div>'+
      '<div class="afm-pub-account"><button type="button" class="afm-quote-trigger" data-market-favorites aria-pressed="'+!!state.favoriteOnly+'">'+icon("heart")+'<span data-favorite-count>'+mt("Favoris","Favourites")+' ('+state.favorites.length+')</span></button>'+
      (!marketAccountSignedIn()?'<button type="button" class="afm-quote-trigger" id="afMarketSignIn">'+mt("Se connecter","Sign in")+'</button>':'<button type="button" class="afm-quote-trigger" id="afMarketAccount">'+mt("Mon compte","My account")+'</button><button type="button" class="afm-quote-trigger" id="afMarketSignOut">'+mt("Déconnexion","Sign out")+'</button>')+
      marketInstallButton("afm-quote-trigger")+'</div></aside>';
  }
  function publicBoard(items,fr,en){
    return '<div class="afm-mini-board"><strong class="afm-mini-heading">'+mt(fr,en)+'</strong>'+items.slice(0,4).map(function(p){
      return '<button type="button" class="afm-mini-tile"'+publicKey(p)+'><span class="afm-mini-picture af-media"'+publicImgSlot(p)+'>'+publicCover(p)+'</span><span class="afm-mini-name">'+esc(publicName(p))+'</span><span class="afm-mini-price">'+esc(publicPrice(p))+'</span></button>';
    }).join("")+'</div>';
  }
  function publicEditorial(rows){
    var items=publicOffers(rows||state.products), byKey=new Map();
    items.forEach(function(p){var key=publicAssetKey(p);if(!byKey.has(key))byKey.set(key,p);});
    function pick(keys){return keys.map(function(key){return byKey.get(key);}).filter(Boolean);}
    function board(keys,fr,en){var group=pick(keys);return group.length?publicBoard(group,fr,en):"";}
    function card(key){var p=byKey.get(key);return p?publicCard(p):"";}
    function story(key,title,copy){
      var p=byKey.get(key);
      return p?'<button type="button" class="afm-story-card"'+publicKey(p)+'><span class="af-media"'+publicImgSlot(p)+'>'+publicCover(p)+'</span><span class="afm-story-copy"><strong>'+esc(title)+'</strong><span>'+esc(copy)+'</span><span class="afm-story-link">'+mt("Voir la fiche","View product")+'</span></span></button>':"";
    }
    var feature=items.find(publicCanBuy)||byKey.get("cajou")||items[0];
    if(!feature)return "";
    var discoveries=pick(["hibiscus","cacao"]).filter(function(p){return p!==feature;}).map(function(p){
      var hibiscus=publicAssetKey(p)==="hibiscus";
      return '<button class="afm-mix-discovery" type="button"'+publicKey(p)+'><span class="af-media"'+publicImgSlot(p)+'>'+publicCover(p)+'</span>'+
        '<span class="afm-mix-card-copy"><small>'+ (hibiscus?mt("SÉLECTION · INFUSIONS","SELECTION · INFUSIONS"):mt("SÉLECTION · ÉPICERIE","SELECTION · PANTRY"))+'</small><strong>'+
        (hibiscus?mt("Découvrir le bissap","Discover hibiscus"):mt("Sur la route du cacao","Follow the cocoa trail"))+'</strong><span>'+esc(publicName(p))+'</span></span></button>';
    }).join("");
    return '<section class="afm-market-mix" aria-labelledby="afm-public-mix"><div class="afm-mix-heading"><div class="afm-mix-heading-copy"><p class="afm-mix-kicker">'+mt("ACHETER & DÉCOUVRIR","SHOP & EXPLORE")+'</p><h3 id="afm-public-mix">'+mt("Le marché en sélection","The market edit")+'</h3><p>'+mt("Des offres et des savoir-faire à découvrir.","Offers and craftsmanship to explore.")+'</p></div></div>'+
      '<div class="afm-mix-grid"><article class="afm-mix-offer"><div class="af-media"'+publicImgSlot(feature)+'>'+publicCover(feature)+'</div><div class="afm-mix-offer-copy"><h4>'+esc(publicName(feature))+'</h4><strong class="afm-mix-price">'+esc(publicPrice(feature))+'</strong><span class="afm-mix-caption">'+esc(feature.origin_country||"")+'</span><button type="button" class="afm-mix-go"'+publicKey(feature)+'>'+mt("Voir l’offre","View the offer")+'</button></div></article>'+discoveries+'</div></section>'+
      '<section class="afm-editorial-select afm-selection-revealed"><div class="afm-selection-lead"><div><p class="afm-selection-kicker">'+mt("À DÉCOUVRIR","DISCOVER AFRIFLOW")+'</p><h3>'+mt("Les sélections AfriFlow","AfriFlow selections")+'</h3><p>'+mt("Parcours les saveurs et les savoir-faire. Sélectionne une mini-carte pour ouvrir sa fiche.","Explore by flavour or craft. Select any mini-card to open the full offer.")+'</p></div>'+
      '<button type="button" class="afm-selection-feature"'+publicKey(feature)+'><span class="af-media"'+publicImgSlot(feature)+'>'+publicCover(feature)+'</span><span><small>'+mt("OFFRE MISE EN AVANT","FEATURED OFFER")+'</small><strong>'+esc(publicName(feature))+'</strong><span class="afm-selection-feature-price">'+esc(publicPrice(feature))+'</span></span></button></div><div class="afm-editorial-rhythm">'+
      card("cacao")+board(["cajou","karite","cafe","ananas"],"Saveurs et ingrédients","Flavours and ingredients")+
      board(["karite","moringa","wax","panier"],"Matières et savoir-faire","Materials and craftsmanship")+
      board(["cafe","baobab","hibiscus","wax"],"À découvrir","Discover more")+
      story("wax",mt("Le wax, côté textile","Explore wax-print fabric"),mt("Un imprimé à découvrir en détail.","Take a closer look at a wax-print design."))+
      board(["cafe","hibiscus","baobab","moringa"],"Boissons et infusions","Drinks and infusions")+card("panier")+
      board(["karite","cacao","ananas","wax"],"Produits et savoir-faire","Products and craftsmanship")+
      story("cacao",mt("Le cacao du Ghana","Cocoa from Ghana"),mt("Retrouve son origine et sa fiche produit.","See the product’s origin and details."))+
      board(["cajou","cacao","miel","baobab"],"La sélection épicerie","Pantry selection")+'</div></section>';
  }
  function publicFooter(){
    return '<section class="afm-regards" id="afm-regards"><h3>'+mt("Regards d’Afrique · Les richesses de nos pays","Across Africa · Our countries")+'</h3><div class="afm-regards-grid">'+
      [["benin","Bénin · Patrimoine","Voodoo_Temple_(Ouidah,_Benin).jpg"],["cacao-pays","Côte d’Ivoire · Cacao","Cacao_fruit_in_C%C3%B4te_d%27Ivoire_(6).JPG"],["senegal","Sénégal · Île de Gorée","Island_of_Gor%C3%A9e,_Senegal.jpg"],["kenya","Kenya · Thé","Tea_Plantations_Kenya.jpg"]].map(function(a){return '<figure>'+publicPhoto(a[0],a[1])+'<figcaption><a href="https://commons.wikimedia.org/wiki/File:'+a[2]+'" target="_blank" rel="noopener noreferrer">'+a[1]+'</a></figcaption></figure>';}).join("")+
      '</div></section><section class="afm-steps" id="afm-commander"><h3>'+mt("Commander, c’est simple","How to order")+'</h3><ol><li>'+mt("Choisissez vos produits","Choose products")+'</li><li>'+mt("Demandez confirmation du total et de la livraison","Confirm your total and shipping")+'</li><li>'+mt("Recevez et vérifiez","Receive and check")+'</li></ol></section>'+
      '<section class="afm-trust" id="afm-confiance"><h3>'+mt("Acheter en confiance","Buy with confidence")+'</h3><p>'+mt("AfriFlow confirme les frais, le délai et les conditions de retour avant votre commande. Aucun paiement par carte ou Mobile Money n’est activé dans cette vitrine.","AfriFlow confirms shipping costs, dates and return terms before your order. Online card and mobile payments are not enabled in this storefront.")+'</p></section>'+
      '<footer class="afm-foot afm-foot-v2"><div class="afm-foot-brand"><img src="logo.svg?v=2" alt="AfriFlow" loading="lazy"><strong>AfriFlow</strong><p>'+mt("Du territoire africain vers le monde.","From Africa to the world.")+'</p></div>'+
      '<div class="afm-foot-lang" role="group" aria-label="'+mt("Langue","Language")+'"><button type="button" data-pub-lang="fr" aria-pressed="'+(publicLang()==="fr")+'">Français</button><button type="button" data-pub-lang="en" aria-pressed="'+(publicLang()==="en")+'">English</button></div>'+
      '<nav class="afm-foot-social" aria-label="'+mt("Réseaux sociaux AfriFlow","AfriFlow social media")+'"><a href="https://www.facebook.com/profile.php?id=61597298624718" target="_blank" rel="noopener noreferrer" aria-label="AfriFlow sur Facebook" title="Facebook"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M22 12a10 10 0 1 0-11.56 9.88v-6.99H7.9V12h2.54V9.8c0-2.51 1.49-3.9 3.78-3.9 1.1 0 2.24.2 2.24.2v2.47H15.2c-1.25 0-1.64.78-1.64 1.58V12h2.79l-.45 2.89h-2.34v6.99A10 10 0 0 0 22 12Z"/></svg></a><a href="https://www.linkedin.com/company/afriflow/" target="_blank" rel="noopener noreferrer" aria-label="AfriFlow sur LinkedIn" title="LinkedIn"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M5.2 7.6a2 2 0 1 1 0-4 2 2 0 0 1 0 4ZM3.55 9h3.3v11.4h-3.3V9Zm5.55 0h3.16v1.56h.05A3.47 3.47 0 0 1 15.43 8.8c3.34 0 3.97 2.2 3.97 5.06v6.54h-3.3v-5.8c0-1.38-.03-3.16-1.93-3.16-1.94 0-2.24 1.51-2.24 3.06v5.9H9.1V9Z"/></svg></a></nav>'+
      '<nav class="afm-foot-links" aria-label="'+mt("Découvrir AfriFlow","Discover AfriFlow")+'"><a href="#afm-regards">'+mt("Regards d’Afrique","Across Africa")+'</a><a href="#afm-commander">'+mt("Commander, c’est simple","How to order")+'</a><a href="#afm-confiance">'+mt("Acheter en confiance","Buy with confidence")+'</a></nav>'+
      '<nav class="afm-foot-links afm-foot-legal" aria-label="'+mt("Aide et informations","Help and information")+'"><a href="mailto:afriflow.info@gmail.com">Contact AfriFlow</a><a href="#cookies" data-af-cookies>'+mt("Gérer mes cookies","Cookie settings")+'</a></nav>'+
      '<div class="afm-foot-trust"><span>'+mt("Paiement à la livraison","Cash on delivery")+'</span><span>'+mt("Produits africains authentiques","Authentic African products")+'</span><span>'+mt("Réponse par e-mail","Email support")+'</span></div>'+
      '<button type="button" class="afm-foot-top" data-afm-top aria-label="'+mt("Retour en haut de page","Back to top")+'">↑ '+mt("Retour en haut","Back to top")+'</button>'+
      '<p class="afm-foot-copy">Copyright © AfriFlow 2027 · '+mt("Du territoire africain vers le monde.","From Africa to the world.")+'</p></footer>';
  }
  var mobileStoreView="home";
  var mobileStoreMedia=window.matchMedia("(max-width: 700px)");
  var mobileStoreTabs=[["home","Accueil","Home","home"],["categories","Catégories","Categories","grid"],["cart","Panier","Cart","bag"],["favorites","Favoris","Favourites","heart"],["account","Compte","Account","user"]];
  function mobileStoreDock(){
    return '<nav class="afm-customer-dock'+(publicTheme()==='dark'?' afm-night':'')+'" aria-label="'+mt("Navigation Marketplace","Marketplace navigation")+'">'+mobileStoreTabs.map(function(item){
      return '<button type="button" data-mobile-store="'+item[0]+'"'+(mobileStoreView===item[0]?' aria-current="page"':'')+'>'+icon(item[3])+'<span>'+mt(item[1],item[2])+'</span></button>';
    }).join("")+'</nav>';
  }
  function mobileStoreLink(view,fr,en,glyph){
    return '<button type="button" class="afm-mobile-jump" data-mobile-store="'+view+'">'+icon(glyph)+'<span>'+mt(fr,en)+'</span></button>';
  }
  function mobileStoreGroup(title,content){
    return '<section class="afm-mobile-group"><h3>'+title+'</h3>'+content+'</section>';
  }
  function mobileStoreDiscover(items){
    return items.length?mobileStoreGroup(mt("À découvrir","Discover more"),'<div class="afm-mobile-discover">'+items.slice(0,4).map(function(item){
      return '<button type="button"'+publicKey(item)+'><span class="af-media"'+publicImgSlot(item)+'>'+publicCover(item)+'</span><span>'+esc(publicName(item))+'</span></button>';
    }).join("")+'</div>'):"";
  }

  function accountRoleLabel(){
    var mode=window.afriMarketSession?.access_mode||state.context.market?.access_mode||"";
    if(isAdmin())return mt("Administrateur","Administrator");
    return {shareholder_approved:mt("Actionnaire approuvé","Approved shareholder"),collaborator:mt("Collaborateur","Collaborator"),partner_approved:mt("Partenaire approuvé","Approved partner"),partner_waiting:mt("Partenariat en attente","Partnership pending"),shareholder_pending:mt("Actionnariat en attente","Shareholder application pending"),client:mt("Client","Customer")}[mode]||mt("Membre AfriFlow","AfriFlow member");
  }
  function accountDisplayName(email){
    var market=window.afriMarketSession||{};
    var greet=(document.getElementById("sideGreeting")?.textContent||"").replace(/^Hey\s*/i,"").trim();
    var candidates=[window.USER_NAME,market.display_name,[market.first_name,market.last_name].filter(Boolean).join(" "),greet];
    for(var i=0;i<candidates.length;i++){
      var name=String(candidates[i]||"").trim();
      if(name&&!/^(administrateur|administrator|membre|member)$/i.test(name)&&!name.includes("@"))return name;
    }
    return mt("Membre AfriFlow","AfriFlow member");
  }
  function accountAvatarHtml(name,email){
    var host=document.getElementById("sideAvatar");
    var img=host&&host.dataset.profileOwner===email?host.querySelector("img"):null;
    var src=img?String(img.getAttribute("src")||""):"";
    if(src&&window.AfriAvatar?.isTrustedSource?.(src))return '<span class="afm-account-avatar"><img src="'+esc(src)+'" alt="" referrerpolicy="no-referrer"></span>';
    var initials=String(name).trim().split(/\s+/).slice(0,2).map(function(x){return x[0]||"";}).join("").toUpperCase()||"A";
    return '<span class="afm-account-avatar afm-account-initials" aria-hidden="true">'+esc(initials)+'</span>';
  }
  function deviceCountry(){
    var zone="",lang="";
    try{zone=Intl.DateTimeFormat().resolvedOptions().timeZone||"";}catch(e){}
    try{lang=navigator.language||"";}catch(e){}
    var byZone={"Europe/Paris":"FR","Europe/Brussels":"BE","Europe/Luxembourg":"LU","Europe/Zurich":"CH","Europe/London":"GB","Europe/Dublin":"IE","Europe/Madrid":"ES","Europe/Lisbon":"PT","Europe/Rome":"IT","Europe/Berlin":"DE","Europe/Amsterdam":"NL","Africa/Abidjan":"CI","Africa/Bamako":"ML","Africa/Bissau":"GW","Africa/Conakry":"GN","Africa/Dakar":"SN","Africa/Lome":"TG","Africa/Niamey":"NE","Africa/Ouagadougou":"BF","Africa/Porto-Novo":"BJ","Africa/Douala":"CM","Africa/Libreville":"GA","Africa/Brazzaville":"CG","Africa/Kinshasa":"CD","Africa/Bangui":"CF","Africa/Ndjamena":"TD","Africa/Casablanca":"MA","Africa/Algiers":"DZ","Africa/Tunis":"TN","America/Toronto":"CA","America/New_York":"US"};
    var code=byZone[zone]||"";
    if(!code){var m=String(lang).match(/[-_]([A-Za-z]{2})$/);if(m)code=m[1].toUpperCase();}
    if(!code)return "";
    try{return new Intl.DisplayNames([publicLang()==="en"?"en":"fr"],{type:"region"}).of(code)||code;}catch(e){return code;}
  }
  function deviceCountryCode(){
    var zone="",lang="";
    try{zone=Intl.DateTimeFormat().resolvedOptions().timeZone||"";}catch(e){}
    try{lang=navigator.language||"";}catch(e){}
    var byZone={"Europe/Paris":"FR","Europe/Brussels":"BE","Europe/Luxembourg":"LU","Europe/Zurich":"CH","Europe/London":"GB","Europe/Dublin":"IE","Europe/Madrid":"ES","Europe/Lisbon":"PT","Europe/Rome":"IT","Europe/Berlin":"DE","Europe/Amsterdam":"NL","Africa/Abidjan":"CI","Africa/Bamako":"ML","Africa/Bissau":"GW","Africa/Conakry":"GN","Africa/Dakar":"SN","Africa/Lome":"TG","Africa/Niamey":"NE","Africa/Ouagadougou":"BF","Africa/Porto-Novo":"BJ","Africa/Douala":"CM","Africa/Libreville":"GA","Africa/Brazzaville":"CG","Africa/Kinshasa":"CD","Africa/Bangui":"CF","Africa/Ndjamena":"TD","Africa/Casablanca":"MA","Africa/Algiers":"DZ","Africa/Tunis":"TN","America/Toronto":"CA","America/New_York":"US"};
    if(byZone[zone])return byZone[zone];
    var m=String(lang).match(/[-_]([A-Za-z]{2})$/);return m?m[1].toUpperCase():"";
  }
  function accountCountryHtml(){
    var name=deviceCountry();if(!name)return "";
    return '<span class="afm-account-country"><span class="afm-account-country-logo" data-account-country-logo aria-hidden="true"></span><span>'+esc('AfriFlow '+name)+'</span></span>';
  }
  function accountIdentityEmail(fallback){
    var candidates=[];
    try{candidates.push(window.AfriProfessionalIdentity?.email(),window.AfriProfessionalIdentity?.reservation?.()?.address);}catch(e){}
    for(var i=0;i<candidates.length;i++){
      var candidate=String(candidates[i]||"").trim().toLowerCase();
      if(/^[a-z0-9]+([.-][a-z0-9]+)*@afriflow\.cc\.cd$/.test(candidate))return candidate;
    }
    return fallback;
  }
  function accountCardHtml(){
    var email=String(window.loggedUserEmail||"").trim().toLowerCase();
    var identityEmail=accountIdentityEmail(email);
    var name=accountDisplayName(email);
    return '<div class="afm-mobile-account-card afm-account-rich" data-account-owner="'+esc(email)+'">'+
      '<div class="afm-account-identity">'+accountAvatarHtml(name,email)+
      '<div class="afm-account-who"><h4 data-account-name>'+esc(name)+'</h4><p data-account-email>'+esc(identityEmail)+'</p>'+
      '<span class="afm-account-role">'+esc(accountRoleLabel())+'</span></div></div>'+
      '<dl class="afm-account-facts">'+
      (accountCountryHtml()?'<div class="afm-account-country-row"><dd>'+accountCountryHtml()+'</dd></div>':'')+
      '<div><dt>'+mt("Adresse","Address")+'</dt><dd data-account-address>'+mt("À compléter dans Mon profil","Add it in My profile")+'</dd></div>'+
      '<div><dt>'+mt("Paiement","Payment")+'</dt><dd>'+mt("Paiement à la livraison · aucun moyen de paiement enregistré","Cash on delivery · no payment method saved")+'</dd></div>'+
      '</dl>'+
      '<div class="afm-account-actions"><button type="button" id="afMarketAccount" class="afm-add">'+mt("Mon profil","My profile")+'</button>'+
      '<button type="button" id="afMarketSignOut" class="afm-quote-trigger">'+mt("Déconnexion","Sign out")+'</button></div></div>';
  }
  var accountIdentityRun=0;
  function mountAccountCountryLogo(){
    var host=document.querySelector("[data-account-country-logo]");
    if(host&&window.AfriMarketCountryLogo)window.AfriMarketCountryLogo.mount(host,deviceCountryCode(),deviceCountry());
  }
  async function enrichAccountCard(){
    mountAccountCountryLogo();
    var card=document.querySelector(".afm-account-rich[data-account-owner]");
    if(!card||inCustomerPreview())return;
    var email=card.dataset.accountOwner,run=++accountIdentityRun;
    var client=sb(),id=window.afriMarketSession?.user_id;
    if(!client||!id)return;
    try{
      var rows=await Promise.all([
        client.from("afriflow_profiles").select("first_name,last_name,address,city,country").eq("user_id",id).maybeSingle(),
        client.from("afriflow_active_member_directory").select("display_name,first_name,last_name,avatar_kind,avatar_value,city,country,professional_email,identity_email").eq("user_id",id).maybeSingle()
      ]);
      if(rows[1].error)rows[1]=await client.from("afriflow_member_directory").select("display_name,first_name,last_name,avatar_kind,avatar_value,city,country").eq("user_id",id).maybeSingle();
      if(run!==accountIdentityRun||!card.isConnected||card.dataset.accountOwner!==email||email!==String(window.loggedUserEmail||"").toLowerCase())return;
      var profile=!rows[0].error&&rows[0].data||{},directory=!rows[1].error&&rows[1].data||{};
      var directoryIdentity=[directory.professional_email,directory.identity_email].map(function(v){return String(v||"").trim().toLowerCase();}).find(function(v){return /^[a-z0-9]+([.-][a-z0-9]+)*@afriflow\.cc\.cd$/.test(v);});
      var identityEmail=accountIdentityEmail(directoryIdentity||email);
      var emailEl=card.querySelector("[data-account-email]");if(emailEl)emailEl.textContent=identityEmail;
      var name=[profile.first_name||directory.first_name,profile.last_name||directory.last_name].filter(Boolean).join(" ").trim()||String(directory.display_name||"").trim();
      if(name&&!/^(administrateur|administrator|membre|member)$/i.test(name)){
        var nameEl=card.querySelector("[data-account-name]");if(nameEl)nameEl.textContent=name;
        var initials=card.querySelector(".afm-account-initials");
        if(initials)initials.textContent=name.split(/\s+/).slice(0,2).map(function(x){return x[0]||"";}).join("").toUpperCase();
      }
      var src="";try{src=window.AfriAvatar?.source(directory.avatar_kind,directory.avatar_value)||"";}catch(e){}
      if(src){var slot=card.querySelector(".afm-account-avatar");if(slot){slot.classList.remove("afm-account-initials");slot.innerHTML='<img src="'+esc(src)+'" alt="" referrerpolicy="no-referrer">';}}
      var address=[profile.address,profile.city||directory.city,profile.country||directory.country].filter(Boolean).join(", ").trim();
      if(address){var addressEl=card.querySelector("[data-account-address]");if(addressEl)addressEl.textContent=address;}
    }catch(e){}
  }
  function mobileStorePanel(){
    var tab=mobileStoreTabs.find(function(item){return item[0]===mobileStoreView;}), items=publicOffers(state.products);
    if(!tab||tab[0]==="home")return "";
    var body="",intro="";
    if(tab[0]==="categories"){
      intro=mt("Trouve une offre par univers.","Find offers by category.");
      var links='<div class="afm-mobile-jumps">'+mobileStoreLink("home","Toutes les offres","All offers","grid")+mobileStoreLink("favorites","Mes favoris","My favourites","heart")+'</div>';
      body=mobileStoreGroup(mt("Vos raccourcis","Quick links"),links)+mobileStoreGroup(mt("Parcourir par catégorie","Browse by category"),'<div class="afm-mobile-directory">'+[["","All products","hero"]].concat(publicCategories).map(function(cat){
        var label=cat[0]?mt(cat[0],cat[1]):mt("Tout le marché","All products");
        return '<button type="button" data-mobile-category="'+esc(cat[0])+'">'+publicPhoto(cat[2])+'<span>'+esc(label)+'</span>'+icon("down")+'</button>';
      }).join("")+'</div>');
    }else if(tab[0]==="cart"){
      intro=mt("Retrouve tes articles et les conditions de commande.","Review your items and order details.");
      var rows=state.cart.filter(function(row){return items.some(function(item){return item.id===row.id&&publicCanBuy(item);});});
      if(!rows.length)body=mobileStoreGroup(mt("Mes articles","My items"),'<div class="afm-mobile-empty">'+icon("bag")+'<h4>'+mt("Ton panier est vide","Your cart is empty")+'</h4><button type="button" class="afm-add" data-mobile-store="home">'+mt("Découvrir les offres","Browse offers")+'</button></div>')+mobileStoreDiscover(items);
      else {
        var subtotal=rows.reduce(function(total,row){return total+convertedPrice(row.price,row.currency)*row.quantity;},0);
        var count=rows.reduce(function(n,row){return n+Number(row.quantity||0);},0);
        body='<section class="afm-mobile-cart-summary"><h3>'+mt("Récapitulatif","Order summary")+'</h3><div><span>'+mt("Sous-total indicatif","Estimated subtotal")+'</span><b>'+esc(formatPrice(subtotal,currentCurrency()))+'</b></div><p>'+mt("Frais et délai de livraison à confirmer avant toute commande.","Shipping costs and timing must be confirmed before ordering.")+'</p><button type="button" class="afm-add" id="afMarketCart">'+mt("Ouvrir les options du panier","Open cart options")+'</button></section>'+
        mobileStoreGroup(mt("Mes articles","My items")+' ('+count+')','<div class="afm-mobile-cart-rows">'+rows.map(function(row){
          var item=items.find(function(p){return p.id===row.id;});
          return '<article><div class="af-media"'+publicImgSlot(item)+'>'+publicCover(item)+'</div><div><button type="button" class="afm-mobile-item-title"'+publicKey(item)+'>'+esc(publicName(item))+'</button><p><strong>'+esc(publicPrice(item))+'</strong></p><p>'+mt("Quantité : ","Quantity: ")+esc(row.quantity)+'</p><button type="button" class="afm-quote-trigger" data-mobile-remove="'+esc(item.id)+'">'+mt("Retirer","Remove")+'</button></div></article>';
        }).join("")+'</div>');
      }
    }else if(tab[0]==="favorites"){
      intro=mt("Retrouve les produits que tu as mis de côté.","Find the products you saved.");
      var saved=items.filter(function(p){return state.favorites.indexOf(p.id)!==-1;});
      body=mobileStoreGroup(mt("Mes produits enregistrés","Saved products")+' ('+saved.length+')',saved.length?'<div class="afm-grid">'+saved.map(publicCard).join("")+'</div>':'<div class="afm-mobile-empty">'+icon("heart")+'<h4>'+mt("Pas encore de favoris","No favourites yet")+'</h4><p>'+mt("Touche le cœur d’une fiche pour la retrouver ici.","Tap the heart on a product to save it here.")+'</p></div>')+(saved.length?"":mobileStoreDiscover(items));
    }else{
      var guest=!marketAccountSignedIn();
      intro=mt("Ton espace client AfriFlow","Your AfriFlow account");
      body=roleActions()+mobileStoreGroup(mt("Mon profil","My profile"),guest?'<div class="afm-mobile-account-card afm-account-guest">'+icon("user")+'<p>'+mt("Connecte-toi pour accéder à ton profil.","Sign in to access your profile.")+'</p><p class="afm-account-device">'+accountCountryHtml()+'</p><button type="button" id="afMarketSignIn" class="afm-add">'+mt("Se connecter","Sign in")+'</button></div>':accountCardHtml())+
      mobileStoreGroup(mt("Retrouver mes achats","Shopping shortcuts"),'<div class="afm-mobile-jumps">'+mobileStoreLink("cart","Mon panier ("+cartCount()+")","My cart ("+cartCount()+")","bag")+mobileStoreLink("favorites","Mes favoris ("+state.favorites.length+")","My favourites ("+state.favorites.length+")","heart")+mobileStoreLink("categories","Catégories","Categories","grid")+'</div>'+(guest?"":'<button type="button" class="afm-quote-trigger afm-account-orders" data-account-orders>'+mt("Mes commandes","My orders")+'</button>'))+
      mobileStoreGroup(mt("Aide et contact","Help and contact"),'<div class="afm-mobile-account-links"><a href="mailto:afriflow.info@gmail.com">'+mt("Contacter AfriFlow","Contact AfriFlow")+'</a><a href="#cookies" data-af-cookies>'+mt("Gérer mes cookies","Cookie settings")+'</a></div>');
    }
    return '<main class="afm-customer-panel afm-customer-panel-'+tab[0]+'" aria-labelledby="afMobileStoreTitle"><header><div><h2 id="afMobileStoreTitle" tabindex="-1">'+mt(tab[1],tab[2])+'</h2><p>'+intro+'</p></div><button type="button" class="afm-customer-close" data-mobile-store="home" aria-label="'+mt("Fermer","Close")+'">×</button></header>'+body+'</main>';
  }
  function openMobileStore(view,category){
    if(!mobileStoreMedia.matches||!mobileStoreTabs.some(function(t){return t[0]===view;}))return;
    if(view==="home"){
      state.favoriteOnly=false;state.term="";clearCatalogFilters();state.category=category||"";
    }
    rolePanel=false;mobileStoreView=view;privacy.track('navigation');render();scheduleImages();
    window.scrollTo(0,0);
    if(category)el("afProductsTop")?.scrollIntoView({block:"start"});
    else if(view==="home")document.querySelector('.afm-customer-dock [data-mobile-store="home"]')?.focus({preventScroll:true});
    else el("afMobileStoreTitle")?.focus({preventScroll:true});
  }
  mobileStoreMedia.addEventListener("change",function(){
    if(!mobileStoreMedia.matches&&mobileStoreView!=="home"){mobileStoreView="home";if(document.body.classList.contains("af-market-mode")&&publicMode())render();}
  });
  function roleActions(){
    var mode=roleMode(state.context.market);
    if(inCustomerPreview())return "";
    var approved=mode==="partner_approved";
    var label=approved?mt("Espace partenaire","Partner dashboard"):
      mode==="partner_waiting"?mt("Partenariat en attente","Partnership pending"):
      mode==="shareholder_pending"?mt("Actionnariat en attente","Shareholder application pending"):"";
    if(!label)return "";
    return '<div class="af-role-links">'+
      (label&&!(approved&&marketAccountSignedIn()&&window.afriMarketSession?.access_mode==="partner_approved")?'<button type="button" class="afm-quote-trigger" data-role-tools>'+label+'</button>':"")+
      (label?'<button type="button" class="afm-quote-trigger" id="afCODOrders">'+mt("Commandes","Orders")+'<b data-cod-count hidden></b></button>':"")+
      '</div>'+(approved?orderNotice():"");
  }
  function orderNotice(){
    return '<section id="afPartnerOrderAlert" class="af-cod-alert" hidden aria-live="polite">'+icon("bag")+'<div><b>Commandes à valider</b><p data-cod-alert-text></p></div><button type="button" id="afPartnerOrderAction" class="af-market-primary">Traiter</button></section>';
  }
  function showRolePanel(){
    if(!["partner_approved","partner_waiting","shareholder_pending"].includes(roleMode(state.context.market))||inCustomerPreview())return;
    rolePanel=true;mobileStoreView="home";state.favoriteOnly=false;state.category="";state.term="";clearCatalogFilters();
    render();window.scrollTo(0,0);
    if(roleMode(state.context.market)==="partner_approved")loadPartnerPortal();
    else loadHero();
  }
  function returnToStore(){
    rolePanel=false;mobileStoreView="home";render();window.scrollTo(0,0);loadCatalog();
  }
  function publicHome(){
    var filtered=catalogNarrowed(),products=publicOffers(filteredProducts());
    var loading=publicCatalogStatus==="loading";
    if(!state.catalogSort||state.catalogSort==="default"){
      var rank=new Map(["mango"].concat(publicImageLabels.map(function(x){return x.key;})).map(function(key,index){return [key,index];}));
      const preferred=new Set();
      if(!filtered && privacy.allowed('recommendations')){
        for(const p of state.products)if(p.category && state.favorites.includes(p.id))preferred.add(p.category);
      }
      products.sort(function(a,b){return Number(preferred.has(b.category))-Number(preferred.has(a.category)) || (rank.get(publicAssetKey(a))??100)-(rank.get(publicAssetKey(b))??100);});
    }
    queueMicrotask(privacy.visit);
    var shell='<section class="afm-public-shell afm-public-wax afm-public-sourcing'+(publicTheme()==="dark"?" afm-night":"")+'" lang="'+publicLang()+'">';
    if(mobileStoreMedia.matches&&mobileStoreView!=="home")return shell+mobileStorePanel()+'</section>'+mobileStoreDock();
    shell=shell.replace("afm-public-shell","afm-public-shell af-shop");
    return shell+publicHeader()+roleActions()+publicIntro(filtered)+
      '<main><div id="afProductsTop" tabindex="-1" class="af-results"><h2>'+esc(state.favoriteOnly?mt("Mes favoris","Favourites"):filtered?mt("Résultats","Results"):mt("À découvrir","Featured products"))+'</h2>'+
      (loading?'':'<span>'+products.length+' '+mt(products.length===1?"offre":"offres",products.length===1?"offer":"offers")+'</span>')+'</div>'+
      '<details class="af-refine"'+(state.catalogOrigin||state.catalogStock?' open':'')+'><summary>'+mt("Filtrer et trier","Filter and sort")+'</summary><div class="afm-pub-filters">'+catalogFiltersHtml()+'</div></details><section id="afMarketGrid" class="afm-grid" aria-busy="'+loading+'">'+
      (loading&&!state.products.length?'<div class="afm-pub-skeleton" role="status"><span>'+mt("Chargement des offres…","Loading offers…")+'</span>'+Array.from({length:6},function(){return '<i aria-hidden="true"></i>';}).join("")+'</div>':
        (products.length?products.map(publicCard).join(""):'<p class="afm-pub-empty">'+mt("Aucune offre ne correspond à ces filtres.","No matching products.")+'</p>'))+'</section>'+
      (publicCatalogStatus==="error"?'<p class="afm-pub-failure" role="status">'+mt("Le catalogue en ligne n’a pas répondu.","The online catalogue did not respond.")+' <button type="button" data-pub-retry>'+mt("Réessayer","Retry")+'</button></p>':'')+
      (filtered?"":publicEditorial()+publicFooter())+'</main></section>'+mobileStoreDock();
  }
  var deliveryCountryDraft="";
  function showPublicOffer(p){
    privacy.track('view_item');
    var canBuy=publicCanBuy(p),minimum=Math.max(1,Math.ceil(Number(p.minimum_order_quantity)||1));
    var material=p.description||mt("Contacte AfriFlow pour confirmer les caractéristiques, la disponibilité et les conditions de livraison.","Contact AfriFlow to confirm specifications, availability and delivery terms.");
    var mail="mailto:afriflow.info@gmail.com?subject="+encodeURIComponent("AfriFlow · "+p.name);
    var m=modal('<div class="afm-pub-sheet'+(publicTheme()==="dark"?' afm-night':'')+'"><button type="button" class="af-modal-x" aria-label="'+mt("Fermer","Close")+'">×</button><section class="afm-pub-gallery af-media"'+publicImgSlot(p)+'>'+publicCover(p)+'</section><section class="afm-pub-sheet-info"><p class="afm-product-cat">'+esc(publicCategoryLabel(publicCategory(p)))+'</p><h2>'+esc(publicName(p))+'</h2><div class="afm-offer-price-line"><strong>'+esc(publicPrice(p))+'</strong>'+publicMark(p)+'</div><h3>'+mt("À propos du produit","About this product")+'</h3><p>'+esc(material)+'</p>'+(p.origin_country?'<p>'+mt("Origine : ","Origin: ")+esc(p.origin_country)+'</p>':'')+(p.id&&p.delivery_info?'<p>'+esc(p.delivery_info)+'</p>':'')+'</section><aside class="afm-pub-sheet-order"><label for="afDetailCountry">'+mt("Pays de livraison","Delivery country")+'</label><input id="afDetailCountry" type="text" autocomplete="country-name" maxlength="100" placeholder="'+mt("Écris ton pays de livraison","Enter your delivery country")+'" value="'+esc(deliveryCountryDraft)+'" aria-describedby="afDetailDelivery"><p id="afDetailDelivery">'+mt("Délai à confirmer","Delivery time to confirm")+'</p>'+ (canBuy?
      '<label for="afDetailQty">'+mt("Quantité","Quantity")+'</label><input id="afDetailQty" type="number" min="'+minimum+'" max="1000000" step="1" value="'+minimum+'" inputmode="numeric"><button type="button" id="afDetailAdd" class="afm-add">'+mt("Confirmer l’ajout au panier","Confirm add to cart")+'</button>':
      '<a class="afm-quote-trigger" href="'+esc(mail)+'">'+mt("Contact","Contact")+'</a>')+'</aside></div>');
    m.classList.add("af-market-public-modal");
    m.querySelector(".af-modal-x").onclick=closeModal;
    var country=m.querySelector("#afDetailCountry"),contact=m.querySelector("a.afm-quote-trigger");
    function updateDeliveryDraft(){
      deliveryCountryDraft=country.value;
      var destination=country.value.trim().slice(0,100);
      if(contact)contact.href=mail+(destination?"&body="+encodeURIComponent(mt("Pays de livraison : ","Delivery country: ")+destination):"");
    }
    country.addEventListener("input",updateDeliveryDraft);
    updateDeliveryDraft();
    var q=m.querySelector("#afDetailQty"),a=m.querySelector("#afDetailAdd");
    if(a&&q){a.onclick=function(){if(!q.reportValidity()||!publicCanBuy(p))return;addToCart(p,Number(q.value));closeModal();};}
    if(p.id&&p.original_path)requestMarketImage(p,0,false);
  }
  function bindPublic(root){
    var browse=root.querySelector("[data-browse-offers]");
    if(browse)browse.onclick=function(){
      var section=root.querySelector("#afProductsTop");
      section.scrollIntoView({block:"start"});
      section.focus({preventScroll:true});
    };
    root.querySelectorAll("[data-mobile-store]").forEach(function(b){b.onclick=function(){openMobileStore(b.dataset.mobileStore);};});
    root.querySelectorAll("[data-mobile-category]").forEach(function(b){b.onclick=function(){openMobileStore("home",b.dataset.mobileCategory);};});
    root.querySelectorAll("[data-mobile-remove]").forEach(function(b){b.onclick=function(){
      state.cart=state.cart.filter(function(row){return row.id!==b.dataset.mobileRemove;});persistShop();openMobileStore("cart");
    };});
    root.querySelector('[data-afm-top]')?.addEventListener('click',function(){var sc=root.closest('.afm-public-shell,.afm-sourcing')||root;sc.scrollTo({top:0,behavior:'smooth'});window.scrollTo({top:0,behavior:'smooth'});});
    root.querySelectorAll("[data-afm-theme],[data-pub-lang]").forEach(function(b){b.onclick=function(){
      var theme=b.dataset.afmTheme,lang=b.dataset.pubLang;
      try{privacy.set(theme?"af_market_theme":"af_market_lang",theme||lang);}catch(_){}
      var pos=window.scrollY||0;render();window.scrollTo(0,pos);
      root.querySelector(theme?'[data-afm-theme="'+theme+'"]':'[data-pub-lang="'+lang+'"]')?.focus({preventScroll:true});
    };});
    root.querySelector("[data-pub-quote]")?.addEventListener("click",function(){var p=state.products.filter(publicListed).find(publicCanBuy);if(p)openQuote(p,1);else window.location.href="mailto:afriflow.info@gmail.com?subject=Demande%20de%20devis%20AfriFlow";});
    root.querySelector("[data-pub-retry]")?.addEventListener("click",function(){loadCatalog();});
    if(window.IntersectionObserver&&!matchMedia("(max-width: 700px), (prefers-reduced-motion: reduce)").matches){
      if(publicCueObserver)publicCueObserver.disconnect();
      publicCueObserver=new IntersectionObserver(function(rows,obs){rows.forEach(function(r){if(r.isIntersecting){r.target.classList.add("afm-card-service-motion");obs.unobserve(r.target);}});},{threshold:.45});
      root.querySelectorAll("[data-pub-cues]").forEach(function(c){publicCueObserver.observe(c);});
    }
  }
  var publicCueObserver=null;

  function removeCustomerDock(){
    document.querySelectorAll("body>nav[data-af-customer-dock]").forEach(function(nav){nav.remove();});
  }
  function portalCustomerDock(root){
    // Like the management dock, the public dock must be a viewport sibling,
    // not a child of a scrolling/composited storefront (notably iOS PWA).
    var nav=root.querySelector(":scope > nav.afm-customer-dock");
    if(!nav)return;
    nav.dataset.afCustomerDock="";
    document.body.appendChild(nav);
  }
  function render() {
    var root = el("market-view"); if (!root) return;
    removeCustomerDock();
    clearHero();
    if (africaGalleryTimer) clearInterval(africaGalleryTimer);
    africaGalleryTimer = null;
    clearWelcomeAnimation();
    var mode = roleMode(state.context.market);
    root.classList.toggle("af-market-public-layout", publicMode());
    if(publicMode()){
      root.innerHTML=marketReturn()+publicHome();bind();bindPublic(root);portalCustomerDock(root);bindOrderTools(mode);observeMarketImages();return;
    }
    root.innerHTML = (rolePanel?'<div class="af-role-links"><button type="button" class="af-market-primary" data-store-return>'+mt("Retour à la Marketplace","Back to marketplace")+'</button></div>':"")+top() + '<main class="af-market-main">' + (mode === "partner_approved"
      ? orderNotice()+'<div class="af-partner-top-section">'+partnerLandingHeader()+'<button type="button" class="af-partner-scroll-cue" data-partner-scroll="afProductsTop" aria-label="Défiler vers les produits">'+icon("down")+'<span>Défiler</span></button></div>'
        + partnerLandingProducts()
        + partnerContent() + announcementsHtml()
      : mode === "partner_waiting"
      ? '<section class="af-ali">' + catsHtml() + heroHtml() + sideHtml() + scrollCueHtml() + '</section>' + waitContent() + announcementsHtml()
      : mode === "shareholder_pending"
      ? '<section class="af-ali">' + catsHtml() + heroHtml() + sideHtml() + scrollCueHtml() + '</section>' + shareholderWaitContent() + announcementsHtml()
      : catalogContent()) + "</main>";
    if(rolePanel){
      root.insertAdjacentHTML("beforeend",mobileStoreDock());
      root.querySelectorAll("[data-mobile-store]").forEach(function(b){b.onclick=function(){openMobileStore(b.dataset.mobileStore);};});
      root.querySelector("[data-store-return]").onclick=returnToStore;portalCustomerDock(root);
    }
    bind();bindOrderTools(mode);
    if (mode === "partner_approved" && window.AfriMarketCountryLogo) {
      var market = assignedPartnerMarket();
      window.AfriMarketCountryLogo.mount(el("afPartnerCountryLogo"),market.code,market.name);
    }
    startHero(); startWelcomeAnimation(); startAfricaGallery();observeMarketImages();
  }
  function bindOrderTools(mode){
    var trigger=document.querySelector("#market-view [data-role-tools]");
    if(trigger)trigger.onclick=showRolePanel;
    var codOrders=el("afCODOrders");if(codOrders)codOrders.onclick=function(){if(!window.AfriCOD)return notice("Module de commande indisponible.");var dialog=modal('<button type="button" class="af-modal-x" aria-label="Fermer">×</button><div id="afCODList"></div>');dialog.querySelector(".af-modal-x").onclick=closeModal;window.AfriCOD.mount(dialog.querySelector("#afCODList"),false);dialog.querySelector("details").open=true;};
    var orderAction=el("afPartnerOrderAction");if(orderAction&&codOrders)orderAction.onclick=function(){codOrders.click();};
    document.querySelectorAll("[data-account-orders]").forEach(function(button){button.onclick=function(){if(!window.AfriCOD)return notice(mt("Module de commande indisponible.","Orders are unavailable."));var dialog=modal('<button type="button" class="af-modal-x" aria-label="'+mt("Fermer","Close")+'">×</button><div id="afCODList"></div>');dialog.querySelector(".af-modal-x").onclick=closeModal;window.AfriCOD.mount(dialog.querySelector("#afCODList"),false);dialog.querySelector("details").open=true;};});
    enrichAccountCard();
    if(mode==="partner_approved")refreshOrderAlerts();
  }
  function startHero() {
    var hero = el("afHero"); if (!hero) return;
    var slides = hero.querySelectorAll(".af-slide"); if (slides.length < 2) return;
    function go(i) {
      state.heroIdx = (i + slides.length) % slides.length;
      slides.forEach(function (s, k) { s.classList.toggle("on", k === state.heroIdx); });
      hero.querySelectorAll(".af-dot").forEach(function (d, k) { d.classList.toggle("on", k === state.heroIdx); });
      rotateVisibleHero();
    }
    go(Math.min(state.heroIdx, slides.length - 1));
    hero.querySelectorAll(".af-dot").forEach(function (d) { d.onclick = function () { go(+d.dataset.go); }; });
    var paused = false; hero.onmouseenter = function () { paused = true; }; hero.onmouseleave = function () { paused = false; };
    if (window.matchMedia && matchMedia("(max-width: 700px), (prefers-reduced-motion: reduce)").matches) return;
    state.heroTimer = setInterval(function () { if (!paused && !document.hidden) go(state.heroIdx + 1); }, 10000);
  }
  function bind() {
    function scrollMarketTo(id) {
      var target = el(id);
      if (!target && id === "afProductsTop") target = document.querySelector("#market-view .af-ali + *");
      if (!target) return;
      var reduced=window.matchMedia&&window.matchMedia("(max-width: 700px), (prefers-reduced-motion: reduce)").matches;
      var header=document.querySelector("#market-view .af-market-top");
      var top=target.getBoundingClientRect().top+window.scrollY-(header?header.getBoundingClientRect().height:96)-12;
      if (reduced) { window.scrollTo(0,Math.max(0,top)); return; }
      // Explicit eased animation for hosts where native scrollIntoView is abrupt.
      var from=window.scrollY,to=Math.max(0,top),start=null,duration=Math.min(950,Math.max(420,Math.abs(to-from)*0.65));
      function frame(now){
        if(start===null)start=now;
        var t=Math.min(1,(now-start)/duration);
        var ease=t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
        window.scrollTo(0,from+(to-from)*ease);
        if(t<1)window.requestAnimationFrame(frame);
      }
      window.requestAnimationFrame(frame);
    }
    document.querySelectorAll("[data-market-jump]").forEach(function (button) {
      button.onclick = function () {
        var jump = button.dataset.marketJump;
        if(jump==="categories"&&!el("afMarketCategories")){scrollMarketTo("afProductsTop");var category=el("afCatalogCategory");if(category)category.focus({preventScroll:true});return;}
        scrollMarketTo(jump === "categories" ? "afMarketCategories" : jump === "news" ? "afMarketNews" : "afProductsTop");
      };
    });
    document.querySelectorAll("[data-partner-scroll]").forEach(function(button){
      button.onclick=function(){scrollMarketTo(button.dataset.partnerScroll);};
    });
    bindDisputeEvidenceLinks(el("market-view"));
    document.querySelectorAll("[data-market-scroll]").forEach(function (button) {
      button.onclick = function () { scrollMarketTo("afProductsTop"); };
    });
    document.querySelectorAll("[data-showcase-gifts]").forEach(function (button) {
      button.onclick = openGiftSelection;
    });
    document.querySelectorAll(".af-showcase-picture[data-market-image]").forEach(function (box) {
      var url = state.imgs[box.dataset.marketImage];
      if (url) box.style.setProperty("--showcase-bg", 'url("' + String(url).replace(/"/g,"%22") + '")');
    });
    var home = el("afMarketHome"); if (home) home.onclick = function (event) { event.preventDefault(); state.favoriteOnly=false; state.category = ""; state.term = ""; clearCatalogFilters(); render(); loadCatalog(); };
    var back = el("afMarketBack"); if (back) back.onclick = closeToWorkspace;
    var signIn = el("afMarketSignIn"); if (signIn) signIn.onclick = function () { if(inCustomerPreview())return notice("Tu es dans la vue client de prévisualisation.");openAuth("login"); };
    var sideIn = el("afSideSignIn"); if (sideIn) sideIn.onclick = function () { openAuth("login"); };
    var sideUp = el("afSideSignUp"); if (sideUp) sideUp.onclick = function () { openAuth("register"); };
    [el("afMarketProfile"), el("afMarketAccount")].forEach(function (button) { if (button) button.onclick = function () { if(!marketAccountSignedIn()){notice("Votre session n’est plus disponible. Rechargez AfriFlow.");return;} if (window.AfriProfileOpen) window.AfriProfileOpen(); else notice("Votre profil est indisponible pour le moment."); }; });
    var signOut = el("afMarketSignOut"); if (signOut) signOut.onclick = function () { if (window.logout) window.logout(); };
    var cart = el("afMarketCart"); if (cart) cart.onclick = function(){if(publicMode()&&mobileStoreMedia.matches&&mobileStoreView!=="cart")openMobileStore("cart");else openCart();};
    var currency = el("afCurrency"); if (currency) currency.onchange = function () { try { privacy.set("afriflow_market_currency", currency.value); } catch (error) {} state.currency.code = currency.value; state.currency.rates = {}; render(); loadCurrencyRates(); };
    var partner = el("afPartnerCatalog"); if (partner) partner.onclick = returnToStore;
    var shareholder = el("afShareholderCatalog"); if (shareholder) shareholder.onclick = returnToStore;
    var refreshPartner = el("afPartnerRefresh"); if (refreshPartner) refreshPartner.onclick = loadPartnerPortal;
    var orderForm=el("afPartnerOrder");
    if(orderForm)orderForm.onsubmit=async function(event){
      event.preventDefault();
      var button=orderForm.querySelector('button[type="submit"]'),status=el("afPartnerOrderStatus"),form=new FormData(orderForm);
      if(!orderForm.reportValidity())return;
      button.disabled=true;
      if(status)status.textContent="Envoi de votre demande…";
      try{
        var result=await partnerCall("request_order",{productId:form.get("productId"),quantity:form.get("quantity"),note:form.get("note")});
        if(status)status.textContent=result.message||"Demande envoyée.";
        notice(result.message||"Demande envoyée.");
        await loadPartnerPortal();
      }catch(error){button.disabled=false;if(status)status.textContent=error.message||"Demande impossible";notice(error.message||"Demande impossible");}
    };
    var simulator=el("afPartnerSimulator");
    if(simulator){
      simulator.querySelector('[name="productId"]').onchange=runPartnerSaleSimulation;
      simulator.querySelector('[name="quantity"]').oninput=runPartnerSaleSimulation;
      simulator.onsubmit=function(event){event.preventDefault();runPartnerSaleSimulation()};
      runPartnerSaleSimulation();
    }
    var saleForm=el("afPartnerSale");
    if(saleForm){
      saleForm.querySelector('[name="quantity"]').oninput=updatePartnerCalculation;
      saleForm.querySelector('[name="orderId"]').onchange=updatePartnerCalculation;
      saleForm.onsubmit=async function(event){
        event.preventDefault();
        var button=saleForm.querySelector('button[type="submit"]'),status=el("afPartnerSaleStatus"),form=new FormData(saleForm);
        if(!saleForm.reportValidity())return;
        var order=(state.partner&&state.partner.orders||[]).find(function(o){return o.id===form.get("orderId")&&["approved","supplied"].includes(o.status)});
        if(!order||!Number.isFinite(Number(order.unit_price))){notice("Choisissez une allocation validée avec un prix unitaire défini.");return}
        button.disabled=true;
        if(status)status.textContent="Enregistrement de la vente…";
        try{
          var result=await partnerCall("report_sale",{orderId:form.get("orderId"),quantity:form.get("quantity"),note:form.get("note")});
          if(status)status.textContent=result.message||"Vente enregistrée.";
          notice(result.message+" Net partenaire : "+partnerFormatEarnings(result.calculation.partnerNet,result.calculation.currency));
          loadPartnerPortal();
        }catch(error){button.disabled=false;if(status)status.textContent=error.message||"Déclaration impossible";notice(error.message||"Déclaration impossible");}
      };
      updatePartnerCalculation();
    }
    var disputeForm=el("afPartnerDisputeForm");
    if(disputeForm)disputeForm.onsubmit=async function(ev){
      ev.preventDefault();
      var fields=new FormData(disputeForm),button=disputeForm.querySelector('button[type="submit"]'),status=el("afPartnerDisputeStatus");
      var orderId=String(fields.get("orderId")||""),description=String(fields.get("description")||"").trim();
      var files=Array.from(disputeForm.querySelector('[name="evidence"]').files||[]);
      var types=["image/jpeg","image/png","image/webp","video/mp4","video/webm"];
      var allowed=state.partner&&state.partner.orders&&state.partner.orders.some(function(o){return o.id===orderId});
      if(!allowed||description.length<15){notice("Sélectionnez votre allocation et décrivez le défaut (15 caractères minimum).");return}
      if(files.length>3||files.some(function(file){return file.size>26214400||file.size===0||types.indexOf(file.type)<0;})){
        if(status)status.textContent="Jusqu’à 3 photos ou vidéos JPEG, PNG, WebP, MP4 ou WebM, de 25 Mo maximum par fichier.";
        return;
      }
      var auth=await sb().auth.getUser(),userId=auth.data&&auth.data.user&&auth.data.user.id;
      if(!userId){notice("Connexion requise.");return}
      button.disabled=true;
      if(status)status.textContent="Enregistrement du signalement…";
      try{
        var result=await sb().from("afriflow_partner_disputes").insert({
          partner_user_id:userId,order_id:orderId,category:String(fields.get("category")),
          description:description,batch_reference:String(fields.get("batch")||"").trim()||null
        }).select("id").single();
        if(result.error)throw result.error;
        var failures=[],archived=false;
        try{await partnerDropboxCall({action:"archive",disputeId:result.data.id});archived=true;}
        catch(error){failures.push("Dossier AfriFlow : "+error.message);}
        if(archived)for(var i=0;i<files.length;i++){
          var file=files[i];
          try{
            if(status)status.textContent="Transfert AfriFlow : "+(i+1)+"/"+files.length+"…";
            await partnerDropboxUpload(result.data.id,file,function(sent,total){
              if(status)status.textContent="Transfert AfriFlow "+(i+1)+"/"+files.length+" : "+Math.round(sent/total*100)+" %";
            });
          }catch(error){failures.push(file.name+" : "+error.message);}
        }
        var summary=failures.length?"Signalement enregistré, mais certaines pièces ou informations n’ont pas pu être archivées : "+failures.join("; "):"Signalement enregistré auprès d’AfriFlow"+(files.length?" avec "+files.length+" pièce(s) jointe(s).":".");
        if(status)status.textContent=summary;
        notice(summary);
        await loadPartnerDisputes();
      }catch(error){
        if(status)status.textContent="Envoi impossible : "+error.message;
        notice("Envoi impossible : "+error.message);
        button.disabled=false;
      }
    };
    [["afCatalogCategory","category"],["afCatalogOrigin","catalogOrigin"],["afCatalogSort","catalogSort"],["afCatalogStock","catalogStock"]].forEach(function(pair){var input=el(pair[0]);if(input)input.onchange=function(){state[pair[1]]=input.type==="checkbox"?input.checked:input.value;render();var next=el(pair[0]);if(next)next.focus({preventScroll:true});scrollMarketTo("afProductsTop");};});
    var buying=el("afBuyFilters");
    if(buying)buying.onsubmit=function(event){
      event.preventDefault();
      state.maxUnitPrice=buying.elements.budget.value;
      state.wantedUnits=buying.elements.units.value;
      state.buyingMode=buying.elements.mode.value;
      render();scrollMarketTo("afProductsTop");
      var summary=document.querySelector(".af-buy-filters summary");if(summary)summary.focus({preventScroll:true});
    };
    var reset=el("afCatalogReset");if(reset)reset.onclick=function(){state.category="";state.term="";state.favoriteOnly=false;clearCatalogFilters();render();scrollMarketTo("afProductsTop");};
    var search = el("afMarketSearch"); if (search) search.onsubmit = function (event) { event.preventDefault(); state.favoriteOnly=false; state.term = el("afMarketSearchInput").value; render(); scrollMarketTo("afProductsTop"); };
    document.querySelectorAll("[data-market-category]").forEach(function (button) { button.onclick = function () { state.favoriteOnly=false; state.category = button.dataset.marketCategory || ""; render(); scrollMarketTo("afProductsTop"); }; });
    document.querySelectorAll("[data-market-favorites]").forEach(function(button){button.onclick=function(){state.favoriteOnly=!state.favoriteOnly;state.term="";state.category="";clearCatalogFilters();render();scrollMarketTo("afProductsTop");};});
    document.querySelectorAll("[data-market-detail]").forEach(function (button) {
      var open = function (event) { if (button.matches("article[role=button]") && event && event.target.closest("button")) return; var p = productById(button.dataset.marketDetail); if (p) openDetail(p); };
      button.onclick = open;
      if (button.matches("article[role=button]")) button.onkeydown = function (event) { if (event.target===button&&(event.key === "Enter" || event.key === " ")) { event.preventDefault(); open(event); } };
    });
    document.querySelectorAll("[data-market-quote]").forEach(function (button) { button.onclick = function () { var p = productById(button.dataset.marketQuote); if (p) openQuote(p); }; });
    document.querySelectorAll("[data-add-cart]").forEach(function (button) { button.onclick = function (event) { event.stopPropagation(); addToCart(productById(button.dataset.addCart)); }; });
    document.querySelectorAll("[data-favorite]").forEach(function (button) { button.onclick = function (event) { event.stopPropagation(); toggleFavorite(productById(button.dataset.favorite)); }; });
    document.querySelectorAll("[data-act]").forEach(function (button) {
      button.onclick = function () {
        var a = button.dataset.act;
        if (a === "products") { scrollMarketTo("afProductsTop"); }
        else if (a === "quote") { var f = filteredProducts()[0] || state.products[0]; if (f) openQuote(f); else notice("Le catalogue est en préparation."); }
        else if (a === "hero-edit") heroEditor();
      };
    });
    if (isAdmin()) bindAdmin();
  }
  /* Inclinaison 3D douce sur la carte vedette et les cartes produits */
  if (!window.__afTilt) {
    window.__afTilt = 1;
    document.addEventListener("pointermove", function (e) {
      if (e.pointerType !== "mouse") return;
      var c = e.target.closest && e.target.closest(".af-feature,.af-product"); if (!c) return;
      var r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      c.style.setProperty("--ry", (x * 8).toFixed(1) + "deg"); c.style.setProperty("--rx", (-y * 8).toFixed(1) + "deg");
    }, { passive: true });
    document.addEventListener("pointerout", function (e) {
      var c = e.target.closest && e.target.closest(".af-feature,.af-product");
      if (c && !c.contains(e.relatedTarget)) { c.style.setProperty("--rx", "0deg"); c.style.setProperty("--ry", "0deg"); }
    }, { passive: true });
  }

  var catalogRequest=0;
  // Bound only public, read-only catalogue operations. Keep write/payment flows unchanged.
  async function readPublicCatalog(query) {
    var controller=typeof AbortController==="function"?new AbortController():null, timer;
    try {
      if(controller&&typeof query.abortSignal==="function")query=query.abortSignal(controller.signal);
      var deadline=new Promise(function(resolve){
        timer=setTimeout(function(){
          resolve({data:null,error:new Error("Délai de chargement du catalogue dépassé.")});
          if(controller)controller.abort();
        },15000);
      });
      return await Promise.race([Promise.resolve(query),deadline]);
    } finally { clearTimeout(timer); }
  }
  var catalogFields = "id,name,description,category,listing_type,price,compare_at_price,currency,minimum_order_quantity,origin_country,delivery_info,promotion_label,is_in_stock,original_path,news_sources,news_relevance,created_at,is_active,afriflow_badge";
  async function loadCatalog(refresh) {
    var request=++catalogRequest, context=state.context;
    if (!sb()) { showCatalogError("Le catalogue sera disponible dès que le service est connecté."); return; }
    if(publicMode()&&publicCatalogStatus==="error"){publicCatalogStatus="loading";render();}
    var grid = el("afMarketGrid"); if (!publicMode()&&refresh !== false && grid) grid.innerHTML = '<div class="af-market-empty">Chargement de la Marketplace…</div>';
    try {
      var fields=catalogFields;
      var publicCatalog = sb().from("afriflow_market_products").select(fields,{count:"exact"}).eq("is_active", true).order("created_at", { ascending: false }).limit(100);
      var allCatalog = isAdmin() && !publicMode() ? sb().from("afriflow_market_products").select(fields).order("created_at", { ascending: false }).limit(100) : null;
      function newsCatalog(){
        return sb().from("afriflow_market_products").select(fields).eq("is_active",true).eq("listing_type","announcement").order("created_at",{ascending:false}).limit(6);
      }
      // Only skip the duplicate lookup when the exact, RLS-filtered total
      // proves the initial response contains the whole active catalogue.
      function needsNewsFallback(catalog){
        var rows=catalog.data||[];
        return rows.length>=100||!Number.isSafeInteger(catalog.count)||catalog.count!==rows.length;
      }
      if(publicMode()){
        var available=await readPublicCatalog(publicCatalog);
        if(request!==catalogRequest||context!==state.context)return;
        if(available.error)throw available.error;
        state.products=available.data||[];publicCatalogStatus="ready";
        if(!el("afModal"))render();scheduleImages();
        if(context.selection&&inCustomerPreview()){
          var action=context.selection;context.selection=null;
          var selected=state.products.find(function(p){return p.id===action.id&&publicListed(p);});
          if(selected){if(action.favorite)toggleFavorite(selected);else openDetail(selected);}
          else notice(mt("Offre indisponible","Offer unavailable"));
        }
        if(request!==catalogRequest||context!==state.context||!needsNewsFallback(available))return;
        var news=await readPublicCatalog(newsCatalog());
        if(request!==catalogRequest||context!==state.context||news.error)return;
        var seen=new Set(state.products.map(function(p){return p.id;})),extra=(news.data||[]).filter(function(p){return isAnnouncement(p)&&!seen.has(p.id);});
        if(extra.length){state.products=state.products.concat(extra);if(!el("afModal"))render();scheduleImages();}
        return;
      }
      var result=await Promise.all([publicCatalog,allCatalog]);
      if(request!==catalogRequest||context!==state.context)return;
      if (result[0].error) throw result[0].error;
      if (result[1] && result[1].error) throw result[1].error;
      var supplement=needsNewsFallback(result[0])?await newsCatalog():null;
      if(request!==catalogRequest||context!==state.context)return;
      state.products = result[0].data || [];
      var ids=new Set(state.products.map(function(item){return item.id}));
      var extraNews=(supplement&&!supplement.error?supplement.data||[]:[]).filter(function(item){return isAnnouncement(item)&&!ids.has(item.id)});
      state.products=state.products.concat(extraNews);
      state.adminProducts = result[1] ? result[1].data || [] : [];
      render(); scheduleImages(); if (isAdmin()) loadAdminList();
    } catch (error) { if(request===catalogRequest&&context===state.context)showCatalogError("Le catalogue est momentanément indisponible."); }
  }
  function showCatalogError(message) {
    if(publicMode()){publicCatalogStatus="error";if(!el("afModal"))render();return;}
    var grid=el("afMarketGrid");
    if(!grid)return;
    grid.innerHTML='<div class="af-market-error"><p role="status">'+esc(message)+'</p><button type="button" class="af-market-secondary">Réessayer</button></div>';
    grid.querySelector("button").onclick=function(){loadCatalog()};
  }

  /* ---------- Administration (inchangée) ---------- */
  function toBase64(file) { return new Promise(function (resolve, reject) { var reader = new FileReader(); reader.onload = function () { resolve(String(reader.result).split(",")[1]); }; reader.onerror = reject; reader.readAsDataURL(file); }); }
  async function adminCall(action, body) {
    var result = await sb().functions.invoke("afriflow-market-admin", { body: Object.assign({ action: action }, body || {}) });
    if (result.error) { var message = result.error.message || "Service Marketplace indisponible"; try { var details = await result.error.context.json(); message = details.error || message; } catch (error) {} throw new Error(message); }
    if (result.data && result.data.error) throw new Error(result.data.error); return result.data;
  }
  function bindAdmin() {
    var announcement = el("afPublishAnnouncement"); if (announcement) announcement.onclick = function () { var type = document.querySelector('#afProductUpload select[name="listingType"]'), form = el("afProductUpload"); if (type) type.value = "announcement"; if (form) { form.scrollIntoView({ behavior: "smooth", block: "start" }); var title = form.querySelector('[name="name"]'); if (title) title.focus(); } };
    var original = el("afProductUpload"); if (original) original.onsubmit = async function (event) { event.preventDefault(); var form = new FormData(original), file = form.get("image"); if (!(file instanceof File) || !file.size) return notice("Choisissez une photo originale."); try { var data = await toBase64(file); var result = await adminCall("upload_original", { product: { listingType: form.get("listingType"), name: form.get("name"), category: form.get("category"), price: form.get("price"), compareAtPrice: form.get("compareAtPrice"), currency: form.get("currency"), minimumOrderQuantity: form.get("minimumOrderQuantity"), originCountry: form.get("originCountry"), deliveryInfo: form.get("deliveryInfo"), promotionLabel: form.get("promotionLabel"), description: form.get("description") }, data: data, mime: file.type }); notice(result.message); original.reset(); loadCatalog(); if (result.autoJob && result.autoJob.id) pollAiJob(result.autoJob.id); } catch (error) { notice(error.message || "Envoi impossible"); } };
    var variant = el("afVariantUpload"); if (variant) variant.onsubmit = async function (event) { event.preventDefault(); var form = new FormData(variant), file = form.get("image"); if (!(file instanceof File) || !file.size) return notice("Choisissez une image de variante."); try { var result = await adminCall("upload_variant", { productId: form.get("productId"), data: await toBase64(file), mime: file.type, source: form.get("source"), prompt: form.get("prompt") }); notice(result.message); variant.reset(); loadAdminList(); } catch (error) { notice(error.message || "Envoi impossible"); } };
    var ai = el("afAiRequest"); if (ai) ai.onsubmit = async function (event) { event.preventDefault(); var form = new FormData(ai); try { var result = await adminCall("request_ai_variant", { productId: form.get("productId"), prompt: form.get("prompt") }); notice(result.message); loadAdminList(); if (result.job && result.job.id) pollAiJob(result.job.id); } catch (error) { notice(error.message || "Aucune génération n'a été lancée."); loadAdminList(); } };
    var reconnect = el("afDropboxReconnect"); if (reconnect) reconnect.onclick = async function () { try { var result = await adminCall("dropbox_authorize"); var nonce = crypto.randomUUID(); sessionStorage.setItem("afriflow_dropbox_oauth_state", nonce); window.location.assign(result.url + "&state=" + encodeURIComponent(nonce)); } catch (error) { notice(error.message || "Connexion Dropbox indisponible."); } };
    var query = new URLSearchParams(window.location.search), code = query.get("code"), oauthState = query.get("state"); if (code && oauthState && oauthState === sessionStorage.getItem("afriflow_dropbox_oauth_state")) { sessionStorage.removeItem("afriflow_dropbox_oauth_state"); history.replaceState({}, "", window.location.pathname + window.location.hash); adminCall("dropbox_complete", { code: code }).then(function (result) { notice(result.message); render(); }).catch(function (error) { notice(error.message || "Connexion Dropbox impossible."); }); }
    adminCall("status").then(function (result) { var status = el("afAiStatus"), imageAI = result.imageAI || {}; if (status) status.textContent = imageAI.message || (result.aiConfigured ? "IA d’images configurée côté serveur. Chaque résultat reste à votre approbation." : "L’IA d’images n’est pas configurée."); var dropbox = el("afDropboxStatus"); if (dropbox) dropbox.textContent = result.dropboxConnected ? "Dropbox est connecté." : "Dropbox doit être reconnecté avant tout envoi."; }).catch(function () { var status = el("afAiStatus"); if (status) status.textContent = "État du connecteur IA indisponible."; });
  }
  function jobLabel(job) { return job.status === "ready" ? "Variante prête à examiner" : job.status === "failed" ? "Génération refusée : " + (job.error_message || "erreur inconnue") : "Génération automatique en cours"; }
  function editorField(value) { return esc(value == null ? "" : value); }
  function openProductEditor(product) {
    if (!product) return;
    var currencies = ["XOF", "XAF", "EUR", "USD", "GBP", "CHF", "CAD", "CNY", "JPY", "ZAR"].map(function (currency) { return '<option' + ((product.currency || "XOF") === currency ? " selected" : "") + '>' + currency + "</option>"; }).join("");
    var m = modal('<button type="button" class="af-modal-x" aria-label="Fermer">×</button><form class="af-product-edit" id="afProductEdit"><h3>Modifier la fiche</h3><label>Type<select name="listingType"><option value="product"' + (!isAnnouncement(product) ? ' selected' : '') + '>Produit commercial</option><option value="announcement"' + (isAnnouncement(product) ? ' selected' : '') + '>Annonce / actualité</option></select></label><label>Nom du produit ou titre de l’annonce<input required name="name" maxlength="160" value="' + editorField(product.name) + '"></label><label>Catégorie<input required name="category" maxlength="80" value="' + editorField(product.category) + '"></label><div class="af-edit-grid"><label>Prix<input name="price" type="number" min="0" step="0.01" value="' + editorField(product.price) + '"></label><label>Ancien prix<input name="compareAtPrice" type="number" min="0" step="0.01" value="' + editorField(product.compare_at_price) + '"></label><label>Devise<select name="currency">' + currencies + '</select></label><label>Quantité minimale<input name="minimumOrderQuantity" type="number" min="1" step="1" value="' + editorField(product.minimum_order_quantity) + '"></label></div><label>Pays / origine<input name="originCountry" maxlength="80" value="' + editorField(product.origin_country) + '"></label><label>Délai ou livraison<input name="deliveryInfo" maxlength="160" value="' + editorField(product.delivery_info) + '"></label><label>Badge promotion<input name="promotionLabel" maxlength="40" value="' + editorField(product.promotion_label) + '"></label><label>Description<textarea name="description" maxlength="4000">' + editorField(product.description) + '</textarea></label><label>Remplacer la photo (facultatif)<input name="image" type="file" accept="image/jpeg,image/png,image/webp"></label><small>Une annonce ne sera pas proposée au panier.</small><div class="af-actions"><button type="submit" class="af-market-primary">Enregistrer les modifications</button><button type="button" class="af-market-secondary" data-cancel>Annuler</button></div></form>');
    m.querySelector(".af-modal-x").onclick = closeModal; m.querySelector("[data-cancel]").onclick = closeModal;
    m.querySelector("#afProductEdit").onsubmit = async function (event) { event.preventDefault(); var form = new FormData(this), button = this.querySelector("button[type=submit]"), file = form.get("image"); button.disabled = true; try { var payload = { productId: product.id, product: { listingType: form.get("listingType"), name: form.get("name"), category: form.get("category"), price: form.get("price"), compareAtPrice: form.get("compareAtPrice"), currency: form.get("currency"), minimumOrderQuantity: form.get("minimumOrderQuantity"), originCountry: form.get("originCountry"), deliveryInfo: form.get("deliveryInfo"), promotionLabel: form.get("promotionLabel"), description: form.get("description") } }; if (file instanceof File && file.size) { payload.data = await toBase64(file); payload.mime = file.type; } var result = await adminCall("update_product", payload); closeModal(); notice(result.message); loadCatalog(); } catch (error) { button.disabled = false; notice(error.message || "Modification impossible"); } };
  }
  function pollAiJob(id, attempt) {
    if (!id || state.aiPolling[id]) return;
    state.aiPolling[id] = true;
    (async function () {
      try {
        var result = await adminCall("poll_ai_variant", { jobId: id });
        if (result.status === "ready") { delete state.aiPolling[id]; notice("Variante IA prête : visualisez-la puis approuvez-la ou refusez-la."); loadAdminList(); loadCatalog(false); return; }
        if (result.status === "failed") { delete state.aiPolling[id]; notice("La génération IA n’a pas abouti : " + (result.message || "réessayez plus tard.")); loadAdminList(); return; }
        if ((attempt || 0) >= 39) { delete state.aiPolling[id]; loadAdminList(); return; }
        var timer = setTimeout(function () { delete state.aiPolling[id]; pollAiJob(id, (attempt || 0) + 1); }, 15000); state.timers.push(timer);
      } catch (error) { delete state.aiPolling[id]; loadAdminList(); }
    })();
  }
  function statusTag(status) { return '<span class="af-market-tag ' + esc(status) + '">' + esc(status === "approved" ? "Approuvée" : status === "rejected" ? "Refusée" : "En attente") + "</span>"; }
  async function loadQuotes() {
    var box = el("afMarketQuotes"); if (!box || !sb()) return;
    try {
      var r = await sb().from("afriflow_state").select("key,value,updated_at").like("key", "quote:%").order("updated_at", { ascending: false }).limit(50);
      if (r.error) throw r.error; var rows = r.data || [];
      box.innerHTML = "<h3>Demandes de devis (" + rows.length + ")</h3>" + (rows.length ? rows.map(function (x) { var v = x.value || {}; return '<div class="af-market-admin-row"><div><b>' + esc(v.product) + "</b><small>" + esc(v.name || "") + " · " + esc(v.email) + " · " + new Date(v.ts || x.updated_at).toLocaleString("fr-FR") + "</small><small>" + esc(v.qty ? "Quantité : " + v.qty : "") + "</small><small>" + esc(v.message || "") + "</small></div></div>"; }).join("") : "<small>Aucune demande pour le moment.</small>");
    } catch (error) { box.innerHTML = ""; }
  }
  var ADMIN_LIST_PAGE_SIZE=20, adminListPage=0, adminListRequest=0, adminListContext=null, adminListOwner="";
  function adminProductPageQuery(client,page){
    var offset=page*ADMIN_LIST_PAGE_SIZE;
    return client.from("afriflow_market_products").select("id,name,description,category,listing_type,price,compare_at_price,currency,minimum_order_quantity,origin_country,delivery_info,promotion_label,is_in_stock,is_active,created_at",{count:"exact"})
      .order("created_at",{ascending:false}).order("id",{ascending:false}).range(offset,offset+ADMIN_LIST_PAGE_SIZE-1);
  }
  function adminListPager(page,total){
    var pages=Math.max(1,Math.ceil(total/ADMIN_LIST_PAGE_SIZE));
    if(pages===1)return "";
    return '<nav class="af-market-admin-actions" aria-label="Pages du catalogue administrateur">'
      +'<button type="button" class="af-market-secondary" data-admin-list-page="'+(page-1)+'"'+(page===0?' disabled':'')+'>Précédent</button>'
      +'<span role="status">Page '+(page+1)+' / '+pages+' · '+total+' entrées</span>'
      +'<button type="button" class="af-market-secondary" data-admin-list-page="'+(page+1)+'"'+(page+1>=pages?' disabled':'')+'>Suivant</button></nav>';
  }
  async function loadAdminList(page) {
    var list=el("afMarketAdminList"),client=sb(),context=state.context,owner=String(window.loggedUserEmail||"").toLowerCase();
    if(!list||!client||!isAdmin()||publicMode()||!owner)return;
    var navigation=Number.isSafeInteger(page)&&page>=0;
    if(adminListContext!==context||adminListOwner!==owner){adminListPage=0;adminListContext=context;adminListOwner=owner;}
    var requested=navigation?page:adminListPage,request=++adminListRequest;
    adminListPage=requested; // Refreshes during navigation retain the requested page.
    function stillHere(){return request===adminListRequest&&context===state.context&&list===el("afMarketAdminList")&&client===sb()&&isAdmin()&&!publicMode()&&owner===String(window.loggedUserEmail||"").toLowerCase();}
    if(!navigation){loadQuotes(); loadPartnerAdmin(); loadAccessAdmin();}
    list.setAttribute("aria-busy","true");
    try {
      var both = await Promise.all([
        adminProductPageQuery(client,requested),
        sb().from("afriflow_market_variants").select("id,product_id,approval_status,source,created_at").order("created_at", { ascending: false }).limit(200),
        sb().from("afriflow_market_variant_jobs").select("id,product_id,status,error_message,created_at").order("created_at", { ascending: false }).limit(100)
      ]);
      if(!stillHere())return;
      if(both[0].error){
        if(requested>0&&both[0].error.code==="PGRST103")return loadAdminList(requested-1);
        throw both[0].error;
      }
      if(both[1].error)throw both[1].error;if(both[2].error)throw both[2].error;
      var products=both[0].data||[],variants=both[1].data||[],jobs=both[2].data||[];
      if(!Number.isSafeInteger(both[0].count)||both[0].count<0)throw new Error("Nombre de fiches indisponible.");
      var total=both[0].count,last=Math.max(0,Math.ceil(total/ADMIN_LIST_PAGE_SIZE)-1);
      if(requested>last)return loadAdminList(last);
      adminListPage=requested;
      list.innerHTML = products.length ? products.map(function (product) {
        var sub = variants.filter(function (variant) { return variant.product_id === product.id; }), pending = jobs.filter(function (job) { return job.product_id === product.id; });
        return '<div class="af-market-admin-row"><div><b>' + esc(product.name) + "</b><small>" + (isAnnouncement(product) ? "Annonce" : "Produit") + " " + (product.is_active ? "visible" : "brouillon") + " · " + (isAnnouncement(product) ? "hors panier" : (inStock(product) ? "en stock" : "rupture")) + " · " + sub.length + " variante" + (sub.length > 1 ? "s" : "") + "</small>"
          + sub.map(function (variant) { return "<small>Variante " + esc(variant.source) + " · " + statusTag(variant.approval_status) + ' <button type="button" class="af-market-secondary" data-variant="' + esc(variant.id) + '" data-status="approved">Approuver</button> <button type="button" class="af-market-secondary" data-variant="' + esc(variant.id) + '" data-status="rejected">Refuser</button></small>'; }).join("")
          + pending.map(function (job) { return '<small class="af-market-job">' + esc(jobLabel(job)) + ((job.status === "queued" || job.status === "processing") ? ' <button type="button" class="af-market-secondary" data-job="' + esc(job.id) + '">Actualiser</button>' : "") + "</small>"; }).join("") + "</div>"
          + '<div class="af-market-admin-actions"><button type="button" class="af-market-secondary" data-edit="' + esc(product.id) + '">Modifier</button><button type="button" class="af-market-secondary" data-stock="' + esc(product.id) + '" data-in-stock="' + (inStock(product) ? "false" : "true") + '">' + (inStock(product) ? "Rupture" : "Remettre en stock") + '</button><button type="button" class="af-market-secondary" data-product="' + esc(product.id) + '" data-active="' + (product.is_active ? "false" : "true") + '">' + (product.is_active ? "Retirer" : "Publier") + '</button><button type="button" class="af-market-danger" data-delete="' + esc(product.id) + '">Supprimer</button></div></div>';
      }).join("") : '<div class="af-market-empty"><b>Aucun brouillon à publier.</b><br><small>Le bouton « Publier » apparaît ici dès qu’un original a été enregistré avec succès dans Dropbox.</small></div>';
      list.insertAdjacentHTML("beforeend",adminListPager(requested,total));
      list.querySelectorAll("[data-admin-list-page]").forEach(function(button){
        button.onclick=function(){
          if(!stillHere()||button.disabled)return;
          var next=Number(button.dataset.adminListPage);
          if(!Number.isSafeInteger(next)||next<0||next>last)return;
          list.querySelectorAll("[data-admin-list-page]").forEach(function(b){b.disabled=true;});
          loadAdminList(next);
        };
      });
      list.querySelectorAll("[data-product]").forEach(function (button) { button.onclick = async function () { var response = await sb().from("afriflow_market_products").update({ is_active: button.dataset.active === "true" }).eq("id", button.dataset.product); if (response.error) notice(response.error.message); else { notice("Visibilité mise à jour."); loadCatalog(); } }; });
      list.querySelectorAll("[data-edit]").forEach(function (button) { button.onclick = function () { openProductEditor(products.filter(function (product) { return product.id === button.dataset.edit; })[0]); }; });
      list.querySelectorAll("[data-stock]").forEach(function (button) { button.onclick = async function () { button.disabled = true; try { var result = await adminCall("set_stock", { productId: button.dataset.stock, inStock: button.dataset.inStock === "true" }); notice(result.message); loadCatalog(); } catch (error) { button.disabled = false; notice(error.message || "Mise à jour du stock impossible"); } }; });
      list.querySelectorAll("[data-delete]").forEach(function (button) { button.onclick = async function () { var product = products.filter(function (item) { return item.id === button.dataset.delete; })[0]; if (!product || !confirm('Supprimer définitivement « ' + product.name + ' » et ses images ? Cette action est irréversible.')) return; button.disabled = true; try { var result = await adminCall("delete_product", { productId: product.id }); notice(result.message); loadCatalog(); } catch (error) { button.disabled = false; notice(error.message || "Suppression impossible"); } }; });
      list.querySelectorAll("[data-variant]").forEach(function (button) { button.onclick = async function () { var update = { approval_status: button.dataset.status, approved_at: button.dataset.status === "approved" ? new Date().toISOString() : null }; var response = await sb().from("afriflow_market_variants").update(update).eq("id", button.dataset.variant); if (response.error) notice(response.error.message); else { notice(button.dataset.status === "approved" ? "Variante approuvée : elle participera à la rotation horaire." : "Variante refusée."); loadAdminList(); } }; });
      list.querySelectorAll("[data-job]").forEach(function (button) { button.onclick = function () { pollAiJob(button.dataset.job); }; });
      jobs.filter(function (job) { return job.status === "queued" || job.status === "processing"; }).slice(0, 3).forEach(function (job) { pollAiJob(job.id); });
    } catch(error) {
      if(stillHere()){
        list.innerHTML='<p class="af-market-error">Gestion du catalogue indisponible : '+esc(error.message||error)+'</p><button type="button" class="af-market-secondary" data-admin-list-retry>Réessayer</button>';
        list.querySelector("[data-admin-list-retry]").onclick=function(){if(stillHere())loadAdminList(requested);};
      }
    } finally {if(stillHere())list.removeAttribute("aria-busy");}
  }

  // A restored admin route may precede the verified-role event. The existing public preview
  // is usable immediately; management is exposed only when the verified loader is ready.
  function openRoleAware(context){
    if(isAdmin()&&window.loggedUserEmail){
      if(openCustomerPreview())return;
      return window.AfriAdminMarketOpen?.();
    }
    return open(context);
  }
  // Management keeps its own tools. Only anonymous, published offers feed the shop sections.
  function mountStorefront(root){
    if(!isAdmin()||!window.AfriAdminMarketAuthorized?.()||!root?.isConnected)return;
    removeCustomerDock();
    var owner=window.loggedUserEmail;
    function current(){return root.isConnected&&owner===window.loggedUserEmail&&window.AfriAdminMarketAuthorized?.();}
    var host=root.querySelector("[data-store-selections]");
    if(!host)return;
    var rows=null,nav=null,observer=null;
    // Keep the fixed dock outside the independently scrolling fixed management surface.
    // Nested fixed/overflow compositing in mobile Safari must not move this viewport control.
    function disposeDock(){
      if(nav){nav.remove();nav=null;}
      if(observer){observer.disconnect();observer=null;}
      window.removeEventListener("afriflow:verified-role",checkDock);
    }
    function checkDock(){if(!current())disposeDock();}
    function draw(){
      if(!current())return;
      if(rows)host.innerHTML=publicEditorial(rows);
      if(nav)nav.remove();
      root.querySelector(".afm-customer-dock")?.remove();
      document.body.insertAdjacentHTML("beforeend",mobileStoreDock());
      nav=document.body.lastElementChild;
      nav.dataset.afManagementDock="";
      nav.classList.toggle("afm-night",root.classList.contains("afm-night"));
      if(!observer){
        observer=new MutationObserver(checkDock);
        observer.observe(document.body,{childList:true});
        window.addEventListener("afriflow:verified-role",checkDock);
      }
      nav.querySelectorAll("button").forEach(function(b){
        if(b.dataset.mobileStore==="home")b.setAttribute("aria-current","page");
        else b.removeAttribute("aria-current");
        b.onclick=function(){
          if(!current())return;
          if(b.dataset.mobileStore==="home"){root.scrollTo({top:0,behavior:"instant"});return;}
          if(!openCustomerPreview(b.dataset.mobileStore))window.toast?.(mt("Marketplace indisponible. Réessaie.","Marketplace unavailable. Try again."));
        };
      });
    }
    root.querySelectorAll("[data-afm-lang],[data-afm-theme]").forEach(function(button){
      button.addEventListener("click",function(){
        try{privacy.set(button.dataset.afmLang?"af_market_lang":"af_market_theme",button.dataset.afmLang||button.dataset.afmTheme);}catch(_){}
        draw();
      });
    });
    host.addEventListener("click",function(e){
      var b=e.target.closest("[data-market-detail],[data-favorite]");
      if(!b||!current())return;
      e.stopPropagation();
      var favorite=b.hasAttribute("data-favorite");
      openCustomerPreview("home",{id:favorite?b.dataset.favorite:b.dataset.marketDetail,favorite:favorite});
    });
    draw();
    async function refresh(){
      host.textContent=mt("Chargement des sélections…","Loading selections…");
      try{
        var client=previewDatabase();
        var result=await readPublicCatalog(client.from("afriflow_market_products")
          .select(catalogFields).eq("is_active",true).order("created_at",{ascending:false}).limit(100));
        if(!current())return;
        if(result.error)throw result.error;
        rows=result.data||[];draw();
      }catch(_){
        if(!current())return;
        var retry=document.createElement("button");retry.type="button";retry.className="afm-quote-trigger";
        retry.textContent=mt("Recharger les sélections","Reload selections");retry.onclick=refresh;
        host.replaceChildren(retry);
      }
    }
    refresh();
  }
  function viewportContext(){
    if(!publicMode()||!document.body.classList.contains("af-market-mode"))return null;
    return {tab:mobileStoreView,ready:publicCatalogStatus!=="loading",filtered:mobileStoreView==="home"&&catalogNarrowed()};
  }
  window.AfriMarket = { viewportContext:viewportContext, mountStorefront:mountStorefront, open: openRoleAware, openPublic: openPublic, openCustomerPreview: openCustomerPreview, closeToWorkspace: closeToWorkspace, openAuth: openAuth, closeAuth: closeAuth, shouldUseMarket: shouldUseMarket, renderAccessAdmin: loadAccessAdmin, renderPartnerTermsAdmin: loadPartnerTermsAdmin, renderDisputesAdmin: loadAdminDisputes, renderPartnerManagement: loadPartnerManagement, renderMarketAssignmentsAdmin: loadPartnerAssignmentsAdmin, renderCertificatesAdmin: loadCertificateAdmin };
  window.afriMarketInitial = function () {
    var initial = window.afriMarketInitial;
    if (initial.done) return;
    if (window.AfriStartup) {
      // Absence of a profile while session restoration is pending does not mean guest.
      if (window.AfriStartup.state() !== "guest") return;
      window.AfriStartup.whenDomReady(function () {
        if (initial.done || window.AfriStartup.state() !== "guest") return;
        initial.done = true;
        openPublic();
      }).catch(function (error) { window.AfriStartup.fail(error.message); });
      return;
    }
    initial.done = true;
    if (window.afriMarketSession) {
      if (!isAdmin() && shouldUseMarket(window.afriMarketSession)) open({ kind: "authenticated", market: window.afriMarketSession });
      return;
    }
    openPublic();
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", window.afriMarketInitial); else window.afriMarketInitial();
  window.addEventListener("afriflow:auth-ready", window.afriMarketInitial);
})();

/* AfriFlow market showcase: independent from catalogue and payments. */
(function(){
"use strict";
const roots=".afm-sourcing, .afm-public-shell", title=".afm-market-intro h1, .afm-market-intro h2";
const media=matchMedia("(prefers-reduced-motion: reduce)");
const bannerLogo="./logo.svg?v=2";
let warmed=false;
function warmLogo(){if(warmed)return;warmed=true;const link=document.createElement("link");link.rel="preload";link.as="image";link.href=bannerLogo;document.head.append(link);}
const phases=["slogan","logo","product"], times=[8000,12000,6500], fade=680;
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
 const ordered=[];[/mangue|mango/i,/caf[eé]|coffee/i,/bissap|hibiscus/i].forEach(re=>{const pick=result.find(p=>re.test(p.name));if(pick&&!ordered.includes(pick))ordered.push(pick);});
 return ordered.concat(result.filter(p=>!ordered.includes(p)));
}
function mount(root,heading){
 const parent=heading.parentNode, intro=heading.closest('.afm-market-intro');
 intro.dataset.afmShowcase='';
 const wrap=node("div","afm-showcase-heading"); wrap.dataset.phase="slogan";
 heading.before(wrap); wrap.append(heading);
 const overlay=node("div","afm-showcase-overlay");overlay.setAttribute("aria-hidden","true");wrap.append(overlay);
 const logo=node("img","afm-showcase-logo");logo.decoding="async";logo.alt="";overlay.append(logo);
 const product=node("div","afm-showcase-product");
 const photo=node("img","");photo.alt="";photo.decoding="async";const caption=node("span","");
 const photoFrame=node("div","afm-showcase-photo");photoFrame.setAttribute("aria-hidden","true");
 photoFrame.append(photo);intro.append(photoFrame);product.append(caption);overlay.append(product);
 const button=node("button","afm-showcase-toggle");button.type="button";wrap.append(button);
 let timer=0, unloadLogo=0, step=0, inView=true;
 const state={heading,refresh,dispose,labels};
 function labels(){
  const en=(root.lang||document.documentElement.lang).toLowerCase().startsWith("en");
  button.hidden=media.matches;
  button.setAttribute("aria-label",userPaused?(en?"Resume the banner animation":"Reprendre l’animation du bandeau"):(en?"Pause the banner animation":"Mettre l’animation du bandeau en pause"));
 }
 function paint(phase){
  wrap.dataset.phase=phase;
  intro.dataset.afmScene=phase;
 }
 function draw(phase,ready){
  clearTimeout(unloadLogo);logo.onload=null;logo.onerror=null;
  if(phase==="logo"){
   const asset=bannerLogo;
   let begun=false;
   const showLogo=()=>{
    if(begun||step!==1||userPaused||media.matches||!heading.isConnected||!logo.naturalWidth)return;
    begun=true;paint("logo");ready(times[1]);
   };
   logo.onload=showLogo;
   logo.onerror=()=>{if(!begun){begun=true;ready(0);}};
   logo.src=asset;if(logo.complete)showLogo();
   return;
  }
  if(phase==="product"){
   const products=cards(root);
   if(!products.length){phase="slogan";}else{
    const selected=products[nextProduct++%products.length];
    photo.src=selected.src;caption.textContent=selected.name;
   }
  }
  paint(phase);
  unloadLogo=setTimeout(function(){logo.removeAttribute("src");},fade+40);
 }
 function tick(){
  if(!heading.isConnected||media.matches||userPaused||!inView||document.hidden){refresh();return;}
  step=(step+1)%phases.length;
  if(step===1){
   timer=setTimeout(tick,9000);
   draw("logo",function(duration){clearTimeout(timer);timer=setTimeout(tick,duration);});
  }else{
   draw(phases[step]);timer=setTimeout(tick,times[step]);
  }
 }
 function refresh(){
  clearTimeout(timer);step=0;labels();draw("slogan");
  if(!media.matches&&!userPaused&&inView&&!document.hidden){warmLogo();timer=setTimeout(tick,times[0]);}
 }
 button.addEventListener("click",()=>{userPaused=!userPaused;instances.forEach(i=>i.refresh());});
 photo.addEventListener("error",()=>{if(wrap.dataset.phase==="product")draw("slogan");});
 const observer=typeof IntersectionObserver==="function"?new IntersectionObserver(es=>{
  const v=es[0].isIntersecting;if(inView!==v){inView=v;refresh();}
 }):null;
 if(observer)observer.observe(wrap);
 function dispose(){
  clearTimeout(timer);clearTimeout(unloadLogo);observer?.disconnect();photoFrame.remove();delete intro.dataset.afmShowcase;delete intro.dataset.afmScene;
  if(heading.isConnected){wrap.before(heading);wrap.remove();}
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


/* AF_ADMIN_MARKET_LOADER — do not download catalogue-management code for public or member sessions. */
(function(){
  "use strict";
  var owner="",role="",loaded=false,pending=null,queuedOpen=null;
  function account(){return String(window.loggedUserEmail||"").trim().toLowerCase();}
  function allowed(){return !!owner&&owner===account()&&role==="admin"&&window.USER_ROLE==="admin";}
  function fetchAdmin(){
    if(!allowed())return Promise.resolve(false);
    if(loaded)return Promise.resolve(true);
    if(pending)return pending.then(function(ready){return ready&&allowed();});
    var slot=document.getElementById("afAdminMarketAssets"),src=slot?.dataset.marketSrc||"";
    if(!/^\.\/afriflow-admin-market\.js\?v=[A-Za-z0-9._-]+$/.test(src))return Promise.resolve(false);
    pending=new Promise(function(resolve){
      var script=document.createElement("script");script.src=src;
      script.onload=function(){loaded=window.AfriAdminMarketOpen!==openWhenReady&&typeof window.AfriAdminMarketOpen==="function";resolve(loaded);};
      script.onerror=function(){script.remove();resolve(false);};
      document.head.appendChild(script);
    }).finally(function(){pending=null;});
    return pending.then(function(ready){return ready&&allowed();});
  }
  function route(){return window.AfriNav?.current();}
  function openWhenReady(){
    var expected=account(),expectedRoute=route();
    if(!allowed()){
      // The verified-role event follows the initial route restoration.
      if(expected&&window.USER_ROLE==="admin")queuedOpen={owner:expected,route:expectedRoute};
      return Promise.resolve(false);
    }
    return fetchAdmin().then(function(ready){
      if(!ready||!allowed()||account()!==expected||route()!==expectedRoute||window.AfriAdminMarketOpen===openWhenReady){
        if(!ready&&allowed()&&account()===expected)window.toast?.("Gestion du catalogue indisponible. Réessayez.");
        return false;
      }
      window.AfriAdminMarketOpen();return true;
    });
  }
  window.AfriAdminMarketAuthorized=allowed;
  window.AfriAdminMarketLoad=fetchAdmin;
  window.AfriAdminMarketReady=function(){return loaded&&allowed();};
  window.AfriAdminMarketOpen=openWhenReady;
  function closePreviousAdminView(){
    // A loaded script stays cached, but a seller overlay must never survive an account change.
    var roots=Array.from(document.querySelectorAll("body > .afm.afm-sourcing"));
    roots.forEach(function(root){root.querySelector(".afm-close")?.click();if(root.isConnected)root.remove();});
    var bars=Array.from(document.querySelectorAll("body > .afm-sourcing-bottom"));
    bars.forEach(function(bar){bar.remove();});
    if(roots.length||bars.length)document.body.classList.remove("afm-open");
  }
  window.addEventListener("afriflow:verified-role",function(event){
    var nextOwner=account(),nextRole=String(event.detail?.role||"");
    if(owner&&role==="admin"&&(owner!==nextOwner||nextRole!=="admin"))closePreviousAdminView();
    owner=nextOwner;role=nextRole;
    var queued=queuedOpen;queuedOpen=null;
    window.AfriAdminMarketLoadFailed=false;
    if(!allowed())return;
    var expected=owner;
    fetchAdmin().then(function(ready){
      if(!allowed()||account()!==expected)return;
      window.AfriAdminMarketLoadFailed=!ready;
      // Preserve direct restored routes: the workspace waits until the wrappers are installed.
      window.dispatchEvent(new CustomEvent("afriflow:navigation-ready"));
      if(ready&&queued?.owner===expected&&queued.route===route())window.AfriAdminMarketOpen();
    });
  });
})();

/* Actualisation mobile : une traction volontaire au sommet du catalogue.
   Aucun rechargement au milieu d'un défilement, d'un formulaire ou d'un paiement. */
(function(){
  "use strict";
  if(typeof window.matchMedia!=="function"||typeof document.addEventListener!=="function")return;
  const mobile=window.matchMedia("(max-width: 700px) and (pointer: coarse)");
  const ROOT="#market-view .afm-public-shell, body > .afm.afm-sourcing, #view-home";
  const BLOCK="dialog[open], #afModal, #auth-screen:not(.off), #afPwaHelp:not([hidden]), #xm.on, #customizer-modal.on, .afm-pay:not([hidden]), .afm-draft-panel, .af-partner-landing, #afMobileStoreTitle, #afm-mobile-panel:not([hidden])";
  const INTERACTIVE="input, select, textarea, button, a, label, [contenteditable]:not([contenteditable=false]), form, .afm-cats, #afMarketCategories, .afm-customer-dock, .afm-bottom, .map-panel, #flowMap";
  const HOME_BLOCK="#side.on,#scrim.on,#profilePanel.open,#profilePanel[aria-hidden=false],#aiBox,#af-meet-call,#mPreview,#msgBox,#afRoleChooser,#afDownloadPanel:not([hidden]),.af-modal";
  const THRESHOLD=64;
  let gesture=null, indicator=null, reloading=false, reloadTimer=null;

  function visible(el){return !!(el&&el.isConnected&&el.getClientRects().length&&getComputedStyle(el).visibility!=="hidden");}
  function blocked(root){
    if(!mobile.matches||!visible(root)||document.documentElement.classList.contains("af-startup-pending"))return true;
    if(root.matches("#view-home")){
      var route=window.AfriNav?.current?.();
      // Closing the Marketplace can reveal the home page before the saved route
      // is updated. Only allow the gesture when the actual home is visible.
      if(!window.loggedUserEmail||!["home","market"].includes(route)||
        visible(document.getElementById?.("viewHost"))||
        document.documentElement.classList.contains("af-role-checking")||
        document.body.matches(".af-market-mode,.afm-open,.af-auth-open,.af-mail-open")||
        window.W?.open||Array.from(document.querySelectorAll(HOME_BLOCK)).some(visible))return true;
    }
    if(Array.from(document.querySelectorAll(BLOCK)).some(visible))return true;
    const active=document.activeElement;
    if(root.contains(active)&&active?.matches?.("input,textarea,select,[contenteditable]:not([contenteditable=false])"))return true;
    if(window.visualViewport?.scale>1.01)return true;
    // The local administrator demo basket is not persistent; never discard it.
    if(root.matches(".afm-sourcing")&&!root.matches(".afm-public-shell")&&Array.from(root.querySelectorAll(".afm-cart .afm-count")).some(n=>Number(n.textContent)>0))return true;
    return false;
  }
  function scrollAtTop(target,root,light){
    if(!target?.isConnected||!root.contains(target))return false;
    if(!root.matches("body > .afm.afm-sourcing")&&Math.max(0,window.scrollY||0,document.scrollingElement?.scrollTop||0)>1)return false;
    for(let n=target;n&&n!==document.body;n=n.parentElement){
      if(n.scrollTop>1)return false;
      if(!light&&n!==root&&n.scrollHeight>n.clientHeight+2&&/auto|scroll/.test(getComputedStyle(n).overflowY))return false;
      if(!light&&n!==root&&n.scrollWidth>n.clientWidth+2&&/auto|scroll/.test(getComputedStyle(n).overflowX))return false;
    }
    return root.scrollTop<=1;
  }
  function show(root,distance,stage){
    if(!indicator){
      indicator=document.createElement("div");
      indicator.id="afPullRefresh";
      indicator.setAttribute("role","status");
      indicator.setAttribute("aria-live","polite");
      const icon=document.createElement("span");
      icon.className="af-ptr-icon";icon.setAttribute("aria-hidden","true");icon.textContent="↓";
      const label=document.createElement("span");label.className="af-ptr-label";
      indicator.append(icon,label);document.body.append(indicator);
    }
    indicator.classList.toggle("af-ptr-dark",root.classList.contains("afm-night")||(root.matches("#view-home")&&document.documentElement.getAttribute("data-theme")==="dark"));
    indicator.dataset.stage=stage;
    indicator.style.setProperty("--af-ptr-progress",Math.min(distance/THRESHOLD,1).toFixed(3));
    const en=root.lang==="en",label=indicator.querySelector(".af-ptr-label");
    const text=stage==="refresh"?(en?"Refreshing…":"Actualisation…"):stage==="ready"?(en?"Release to refresh":"Relâche pour actualiser"):(en?"Pull to refresh":"Tire pour actualiser");
    if(label.textContent!==text)label.textContent=text;
  }
  function detachMove(){
    document.removeEventListener("touchmove",move,true);
    document.removeEventListener("touchend",end,true);
  }
  function reset(){
    detachMove();gesture=null;
    if(indicator){indicator.remove();indicator=null;}
  }
  function start(e){
    if(reloading)return;
    reset();
    if(!mobile.matches||e.touches.length!==1)return;
    const target=e.target instanceof Element?e.target:e.target?.parentElement;
    let root=target?.closest(ROOT),origin=target;
    // The sky above the home cards is part of the home viewport, not a second page.
    if(!root&&(target===document.body||target===document.documentElement||target?.closest("#afBg"))){
      root=document.getElementById("view-home");origin=root;
    }
    if(!root||target?.closest(INTERACTIVE)||blocked(root)||!scrollAtTop(origin,root))return;
    const t=e.touches[0];
    gesture={root,target:origin,id:t.identifier,x:t.clientX,y:t.clientY,claimed:false,ready:false};
    document.addEventListener("touchmove",move,{capture:true,passive:false});
    document.addEventListener("touchend",end,{capture:true,passive:false});
  }
  function move(e){
    const g=gesture;
    if(!g||e.touches.length!==1||reloading||!scrollAtTop(g.target,g.root,true)){reset();return;}
    const t=e.touches[0];
    if(t.identifier!==g.id){reset();return;}
    const dy=t.clientY-g.y,dx=Math.abs(t.clientX-g.x);
    if(!g.claimed){
      if(dy < -5||dx>10&&dx>Math.max(0,dy)*1.15){reset();return;}
      if(dy<10||dy<dx*1.35)return;
      if(!e.cancelable){reset();return;}
      g.claimed=true;
    }
    if(!e.cancelable||dx>Math.max(dy,10)*1.25){reset();return;}
    e.preventDefault();
    g.ready=dy>=THRESHOLD;
    show(g.root,Math.max(0,dy),g.ready?"ready":"pull");
  }
  function end(e){
    const g=gesture;
    if(!g)return;
    if(!g.claimed||!g.ready||e.touches.length||!Array.from(e.changedTouches).some(t=>t.identifier===g.id&&t.clientY-g.y>=THRESHOLD)||!scrollAtTop(g.target,g.root,true)){reset();return;}
    if(e.cancelable)e.preventDefault();
    detachMove();gesture=null;reloading=true;show(g.root,THRESHOLD,"refresh");
    // Give the indicator one paint; preserve normal navigation/auth restoration on reload.
    reloadTimer=setTimeout(function(){
      if(!g.root.isConnected||blocked(g.root)){reloading=false;reset();return;}
      if(g.root.matches("#view-home")){window.AfriNav?.remember?.("home");window.AfriStartup?.layout?.("home");}
      window.location.reload();
    },180);
  }
  function cancel(){
    if(reloadTimer!==null){clearTimeout(reloadTimer);reloadTimer=null;}
    reloading=false;reset();
  }
  document.addEventListener("touchstart",start,{capture:true,passive:true});
  document.addEventListener("touchcancel",cancel,{capture:true,passive:true});
  window.addEventListener("afriflow:navigate",cancel);
  window.addEventListener("afriflow:verified-role",cancel);
  window.addEventListener("pagehide",cancel);
  mobile.addEventListener?.("change",cancel);
})();

;/* AfriFlow — a successful start is a receipt, not a read receipt for individual features. */
(function(){
  "use strict";
  const label=document.getElementById("afBuildLabel");
  const seed=label?.dataset.buildSeed;
  if(!/^[a-f0-9]{8}$/.test(seed||""))return;
  // Include shared, versioned bundles even if the page label was not bumped.
  // Exclude optional role-specific assets inserted dynamically.
  let code=0;
  const assets=["afriflow-core.js","afriflow-workspace.js","afriflow-profile.js","market.js","updates.js","afriflow-versions.js","afriflow-holder-card.js","afriflow-member-card.js","afriflow-snow.js","modules/collaboration/meetings.js","modules/auth/account-management.js","afriflow-holder-card.css","afriflow-member-card.css"];
  const signature=seed+assets.map(path=>{
    const key=path.endsWith(".js")?"src":"href";
    return document.querySelector('['+key+'^="./'+path+'?v="]')?.getAttribute(key)||"";
  }).join("|");
  for(const c of signature)code=(Math.imul(code,31)+c.charCodeAt(0))>>>0;
  const release=code.toString(16).padStart(8,"0");
  // The technical release is only sent as a receipt; the sidebar displays the owner’s AFW reference.
  let last="",at=0,busy=false;
  const admin=()=>window.USER_ROLE==="admin"&&!!window.loggedUserEmail;
  const member=()=>window.afriMarketSession?.access_mode==="shareholder_approved"&&!!window.loggedUserEmail;
  function installation(owner){
    const key="af_build_install_v1:"+owner;
    try{
      let token=localStorage.getItem(key);
      if(!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(token)){
        token=crypto.randomUUID();
        localStorage.setItem(key,token);
      }
      return token;
    }catch(_){return null;}
  }
  async function report(){
    const sb=window.__sb,owner=window.afriMarketSession?.user_id;
    if(!member()||!owner||!sb||busy||document.hidden||!navigator.onLine||
       (last===owner&&Date.now()-at<300000))return;
    if(!window.AfriProfileOpen||!window.AfriMarket||!window.AfriHolderCard||!window.AfriMemberCardSharing)return;
    const token=installation(owner);
    if(!token)return;
    busy=true;
    try{
      const session=(await sb.auth.getSession()).data?.session;
      if(session?.user?.id!==owner||sb!==window.__sb||window.afriMarketSession?.user_id!==owner||!member())return;
      const mobile=/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
      const result=await sb.rpc("af_report_build",{p_installation:token,p_build:release,p_device:mobile?"mobile":"desktop"});
      if(result.data===true&&!result.error){last=owner;at=Date.now();}
    }catch(_){}finally{busy=false;}
  }
  for(const ev of ["pageshow","online","afriflow:startup-ready","afriflow:verified-role"])window.addEventListener(ev,report);
  document.addEventListener("visibilitychange",report);
  setInterval(report,60000);
  report();

  const date=value=>new Date(value).toLocaleString("fr-FR",{dateStyle:"short",timeStyle:"short"});
  function node(tag,text,parent){
    const el=document.createElement(tag);el.textContent=text;parent.append(el);return el;
  }
  // Isolate preview controls from application event delegation, snow and admin CSS.
  // Never switch the current user, obtain member credentials or replay member requests.
  function previewMember(u,rows,valid,trigger){
    if(!valid()||u.access_mode!=="shareholder_approved"||document.getElementById("afMemberPreview"))return;
    const dialog=document.createElement("dialog");
    dialog.id="afMemberPreview";
    dialog.setAttribute("aria-label","Aperçu de l’espace actionnaire");
    dialog.style.cssText="width:min(1100px,96vw);height:min(870px,94dvh);max-height:94%;max-width:96vw;padding:0;border:0;border-radius:20px;overflow:hidden;background:#eff4ef;color:#173c31;margin:auto";
    const shell=document.createElement("div");shell.style.height="100%";dialog.append(shell);
    const root=shell.attachShadow({mode:"open"});
    const css=document.querySelector('link[href^="./afriflow-holder-card.css?"]');
    
    root.innerHTML=`<style>
      *{box-sizing:border-box} .layout{font:14px/1.45 system-ui,sans-serif;display:flex;flex-direction:column;height:100%;overflow:auto;overscroll-behavior:contain}
      header,.bar,.who{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
      header{background:#123d32;color:white;padding:13px 18px;justify-content:space-between}
      h2,p,h3{margin:0}h2{font-size:18px;overflow-wrap:anywhere} small{font-size:12px}
      button{border:1px solid #b5cfc4;background:#fff;color:#164836;cursor:pointer;min-height:42px;padding:8px 13px;border-radius:12px;font:inherit;font-weight:600}
      button:focus-visible{outline:3px solid #db8416;outline-offset:-3px}
      .bar{padding:10px 16px}.bar output{flex:1 1 270px;font-size:13px}
      .bar button[aria-pressed=true],nav button[aria-current=page]{background:#145943;color:white}
      .view{width:100%;margin:0 auto;container-type:inline-size;flex:1;min-height:300px;overflow:auto;background:linear-gradient(155deg,#dceff6,#f3f5e9 56%,#bfdcbc);border-radius:16px}
      .view.mobile{max-width:375px}.view:not(.mobile) .grid{min-width:800px}@container(max-width:680px){.view:not(.mobile) .grid{display:grid}.view:not(.mobile) .grid nav{display:flex}.view:not(.mobile) .grid main{display:block}.view:not(.mobile) .grid main>button{display:none}}
      .grid{display:grid;grid-template-columns:265px minmax(0,1fr);min-height:100%}
      nav{background:#ffffffbd;padding:16px;display:flex;flex-direction:column;gap:4px}
      .who{font-weight:750;font-size:17px;padding-bottom:12px;overflow-wrap:anywhere}
      .who span{display:grid;place-items:center;background:#ffdd96;border-radius:50%;width:43px;height:43px;color:#194433}
      nav button{text-align:left;background:transparent;border-color:transparent}
      nav button:hover{border-color:#356451}nav button[data-page=market]{background:linear-gradient(100deg,#ffd569,#ed8544);color:#163d32;text-align:center}
      main{min-width:0;padding:22px}main>button{display:none}h3{font-size:20px;margin-bottom:12px}
      .note,footer{padding:12px 16px;font-size:13px} .note{background:#ffffffb8;border-radius:14px}
      .step{margin:12px 0;padding:16px;background:white;border-left:4px solid #edab41;border-radius:12px}
      .step small{display:block;color:#426856}
      #profileMain [data-holder-card] .afv2-card::after{content:"APERÇU";position:absolute;inset:0;display:grid;place-items:center;transform:rotate(-18deg);font:bold 10cqw system-ui;color:#25544240;pointer-events:none}
      #profileMain [data-holder-card] .afv2-cardactions,#profileMain [data-holder-card] [data-af-card-sharing],.afv-photo-label{display:none!important}
      @container(max-width:680px){.grid{display:block}.grid:not(.show) nav,.show main{display:none}main{padding:12px}main>button{display:block;margin-bottom:12px}nav{min-height:100%}}
      @media(max-width:600px){header{padding:10px}h2{font-size:16px}.bar,footer{padding:8px 10px}.bar{gap:5px}.bar button{min-height:35px}.layout{font-size:13px}}
    </style>
    <div class="layout"><header><div><small>LECTURE SEULE · VERSION ACTUELLE</small><h2></h2></div><button id="leave">Quitter l’aperçu</button></header>
    <div class="bar"><button id="desktop">PC</button><button id="phone">Mobile</button><output></output></div>
    <div class="view"><div class="grid show"><nav aria-label="Menu actionnaire"><div class="who"><span></span><b></b></div></nav>
    <main><button id="back">☰ Menu</button><h3></h3><div id="profileMain"></div></main></div></div>
    <footer>Reconstitution du menu et de la carte. Aucun accès aux messages, aux fichiers privés ou à l’écran de cette personne.</footer></div>`;
    if(css)root.prepend(css.cloneNode());
    const q=s=>root.querySelector(s),name=u.name||"Actionnaire",first=u.first||name.split(" ")[0];
    q("h2").textContent="Voir comme "+(u.name||u.email||"cet actionnaire");
    q(".who b").textContent="Hey "+first;
    q(".who span").textContent=first.slice(0,1).toUpperCase();
    const grid=q(".grid"),panel=q("#profileMain");
    function mode(mobile){
      q(".view").classList.toggle("mobile",mobile);
      q("#desktop").setAttribute("aria-pressed",String(!mobile));
      q("#phone").setAttribute("aria-pressed",String(mobile));
      const reports=rows.filter(r=>r.device===(mobile?"mobile":"desktop"));
      q("output").textContent="Aperçu "+release+" · "+(reports.length?reports.map(r=>"Signal "+r.build+" du "+date(r.last_seen)).join(" / "):"Aucun signal pour ce format");
      grid.classList.add("show");q(".view").scrollTop=0;
    }
    function page(key,title){
      if(!valid()){dialog.close();return;}
      q("h3").textContent=title;
      root.querySelectorAll("nav button").forEach(b=>b.dataset.page===key?b.setAttribute("aria-current","page"):b.removeAttribute("aria-current"));
      panel.replaceChildren();
      if(key==="card"&&typeof window.AfriHolderCard==="function"){
        const card=node("section","",panel);card.dataset.holderCard="";
        window.AfriHolderCard(card,{name,job:u.job,preview:true});
      }else if(key==="home"){
        const logo=node("img","",panel);logo.src="logo.svg";logo.width=90;logo.alt="AfriFlow";
        document.querySelectorAll("#roadStepsList .step-card").forEach(el=>{
          const title=el.querySelector("b")?.textContent;
          if(!title)return;
          const part=node("div","",panel);part.className="step";
          node("strong",title,part);node("small",el.querySelector(".date-badge")?.textContent||"",part);
        });
        if(!panel.querySelector(".step"))node("p","Du territoire africain vers le monde.",panel);
      }else{
        node("p","Cette rubrique figure dans le menu. Son contenu reste masqué dans l’aperçu.",panel).className="note";
      }
      grid.classList.remove("show");q(".view").scrollTop=0;
    }
    const items=[["home","Accueil"],["documents","Documents","[data-dv-nav]"],["treasury","Trésorerie"],["direction","Direction et secrétariat"],["presence","Mes présences","[data-jp-nav]"],["marketing","Marketing","[data-fdr-nav]"],["messages","Messagerie"],["market","Marketplace"],["card","Ma carte de membre"]];
    if(u.censor)items.splice(3,0,["censor","Censeur","[data-cs-nav]"]);
    for(const [key,fallback,selector] of items){
      const live=selector||["treasury","direction"].includes(key)?document.querySelector("#navList .nv"+(selector||'[data-id="'+key+'"]')):null;
      const title=live?.textContent.trim().replace(/\s*\(\d+\)$/,"")||fallback;
      const b=node("button",title,q("nav"));b.type="button";b.dataset.page=key;b.onclick=()=>page(key,title);
      if(key==="card"&&typeof window.AfriHolderCard==="function"){
        b.setAttribute("aria-label",title);b.setAttribute("data-card-mini","");
        b.style.cssText="padding:0;background:transparent;border:0;flex:none;width:100%";
        const mini=node("div","",b);mini.setAttribute("data-holder-card","");
        window.AfriHolderCard(mini,{name:u.first||first,job:u.job,compact:true,preview:true});
      }
    }
    q("#back").onclick=()=>{grid.classList.add("show");q(".view").scrollTop=0;};
    q("#desktop").onclick=()=>mode(false);q("#phone").onclick=()=>mode(true);
    q("#leave").onclick=()=>dialog.close();
    const guard=()=>{if(!valid())dialog.close();};
    const watcher=new MutationObserver(guard);
    dialog.onclose=()=>{
      watcher.disconnect();window.removeEventListener("afriflow:verified-role",guard);
      window.removeEventListener("pagehide",closePreview);dialog.remove();
      if(trigger.isConnected)trigger.focus({preventScroll:true});
    };
    function closePreview(){dialog.close();}
    window.addEventListener("pagehide",closePreview);
    window.addEventListener("afriflow:verified-role",guard);
    watcher.observe(document.body,{childList:true,subtree:true});
    document.body.append(dialog);dialog.showModal();
    page("card","Ma carte de membre");mode(window.innerWidth<700);
  }
  function mount(host,users){
    if(!admin()||!host.isConnected)return;
    const owner=window.loggedUserEmail;
    const members=users.filter(u=>u.access_mode==="shareholder_approved").map(u=>({...u}));
    const box=document.createElement("section");box.className="af-versions";
    host.prepend(box);
    node("h3","Mises à jour des actionnaires",box);
    const status=node("p","Vérification en cours…",box);status.setAttribute("role","status");
    const bar=node("div","",box);bar.className="av-tools";
    const search=node("input","",bar);search.type="search";search.placeholder="Nom ou e-mail";search.setAttribute("aria-label","Rechercher un actionnaire");
    const filter=node("select","",bar);filter.setAttribute("aria-label","Filtrer les confirmations");
    const states=["Tous","À jour","Mise à jour partielle","Autre version","Sans confirmation"];
    states.forEach((s,i)=>filter.add(new Option(s,i)));
    const reload=node("button","Actualiser le suivi",bar);reload.type="button";
    const list=node("div","",box);list.className="av-list";
    node("small","Dernier signal par installation sur 90 jours, dans ton fuseau horaire. Une absence de signal ne prouve pas un échec. La confirmation concerne le chargement de la version, pas l’ouverture de la carte.",box);
    let records=[],ready=false,loading=false;
    const valid=()=>box.isConnected&&admin()&&window.loggedUserEmail===owner;
    function draw(){
      if(!valid()||!ready)return;
      const q=search.value.toLowerCase().trim();
      list.replaceChildren();
      for(const {u,rows,state} of records){
        if(+filter.value&&state!==+filter.value)continue;
        if(![u.name,u.email,u.first].join(" ").toLowerCase().includes(q))continue;
        const item=node("article","",list);
        const line=node("div","",item);line.className="av-line";
        const id=node("div","",line);
        node("strong",u.name||u.email||"Actionnaire",id);
        if(u.name&&u.email)node("small",u.email,id);
        const badge=node("b",states[state],line);badge.dataset.state=state;
        for(const row of rows){
          const d=node("div","",item);d.className="av-device";
          node("strong",(row.device==="mobile"?"Mobile":"Ordinateur")+" · "+row.build,d);
          node("span","Reçue le "+date(row.first_seen)+" · Dernier signal le "+date(row.last_seen),d);
        }
        const view=node("button","Voir comme cet actionnaire",item);view.type="button";
        view.style.cssText="margin:5px 8px 5px 0;background:#16563e;color:white";
        view.setAttribute("aria-label","Voir comme cet actionnaire · "+(u.name||u.email||"Membre"));
        view.onclick=()=>previewMember(u,rows,valid,view);
        if(u.email&&u.email.toLowerCase()!==owner.toLowerCase()){
          const invite=node("button","Préparer un partage d’écran",item);invite.type="button";
          invite.onclick=()=>{
            if(!valid())return;
            if(!window.AfriOpenCensor?.({supportEmail:u.email}))
              status.textContent="Planification AfriMeet indisponible pour ce compte.";
          };
        }
      }
      if(!list.children.length)node("p","Aucun actionnaire pour cette sélection.",list);
    }
    search.oninput=filter.onchange=draw;
    async function refresh(){
      if(loading||!valid())return;
      loading=true;reload.disabled=true;
      try{
        const result=await window.__sb.rpc("af_admin_builds");
        if(!valid())return;
        if(result.error||!Array.isArray(result.data))throw Error();
        const byUser=new Map();
        for(const r of result.data){
          if(!byUser.has(r.user_id))byUser.set(r.user_id,[]);
          byUser.get(r.user_id).push(r);
        }
        records=members.map(u=>{
          const rows=byUser.get(u.user_id)||[];
          const current=rows.filter(r=>r.build===release).length;
          return {u,rows,state:!rows.length?4:current===rows.length?1:current?2:3};
        });
        const n=i=>records.filter(r=>r.state===i).length;
        status.textContent="Version de cet espace · "+release+" — "+n(1)+"/"+members.length+" à jour · "+n(2)+" partielle(s) · "+n(3)+" autre version · "+n(4)+" sans confirmation";
        ready=true;draw();
      }catch(_){
        records=members.map(u=>({u,rows:[],state:4}));ready=true;draw();
        status.textContent="Relevés de version indisponibles. L’aperçu indique le rendu actuel.";
      }finally{loading=false;reload.disabled=false;}
    }
    // Resolve only the directory labels used in the view. Never open a member session.
    async function labels(){
      const client=window.__sb;
      const [directory,meeting]=await Promise.allSettled([
        client.from("afriflow_member_directory").select("user_id,first_name,display_name,job_title").limit(1000),
        client.from(window.__TABLE||"afriflow_state").select("value").eq("key","pub:meetcfg").maybeSingle()
      ]);
      if(!valid()||client!==window.__sb)return;
      const byId=new Map((directory.value?.data||[]).map(d=>[d.user_id,d]));
      const censors=meeting.value?.data?.value?.censeurs||[];
      for(const u of members){
        const d=byId.get(u.user_id);
        u.name=d?.display_name||d?.first_name||u.name;
        u.first=d?.first_name;
        u.job=d?.job_title;
        u.censor=!!u.email&&Array.isArray(censors)&&censors.some(e=>String(e).toLowerCase()===u.email.toLowerCase());
      }
      if(!box.contains(document.activeElement)||document.activeElement===search)draw();
    }
    labels().catch(()=>{});
    reload.onclick=refresh;
    refresh();
    window.addEventListener("afriflow-update-ready",warn);
    function warn(){
      if(valid()&&!box.querySelector(".av-warning"))node("p","Mise à jour disponible. Les statuts sont comparés à la version actuellement ouverte.",box).className="av-warning";
    }
    function dispose(){
      clearInterval(timer);box.remove();
      window.removeEventListener("afriflow:verified-role",reset);
      window.removeEventListener("afriflow-update-ready",warn);
    }
    const timer=setInterval(()=>{
      if(!valid()){dispose();return;}
      if(!document.hidden&&box.getClientRects().length&&!box.contains(document.activeElement))refresh();
    },60000);
    function reset(){if(!valid())dispose();}
    window.addEventListener("afriflow:verified-role",reset);
  }
  window.AfriVersions={mount};
})();
