/* AfriFlow: apply web releases automatically in the shared website, desktop app,
   Android WebView and installed PWA. Wait for a safe, idle browsing surface;
   never refresh a live editor, order, call, authentication or active navigation. */
(function () {
  'use strict';
  var WATCH = ['./', './updates.js', './document-excel-editor.js',
    './document-permissions.js', './document-urgency.js', './afriflow-push.js',
    './afriflow-alerts.js', './afriflow-first-use.js', './afriflow-profile.js',
    './afriflow-holder-card.js', './afriflow-holder-card.css',
    './afriflow-member-card.js', './afriflow-member-card.css', './afriflow-snow.js',
    './afriflow-admin-profile.js', './afriflow-admin-profile.css', './sw.js'];
  WATCH = Array.from(new Set(WATCH));
  var IDLE_MS = 15000, STABLE_MS = 5000, RETRY_MS = 30000;
  var ATTEMPT_KEY = 'afriflow_web_update_attempt_v1', ATTEMPT_TTL = 600000;
  var checking=false, pending=null, baseline=null, announced=null, pendingSince=0;
  var inProgress=false, lastFetch=0, lastInteraction=Date.now(), retryAt=0, pointerHeld=false;

  function visible(node) {
    return Boolean(node && !node.hidden && node.getClientRects().length &&
      getComputedStyle(node).visibility !== 'hidden');
  }
  function anyVisible(selector) {
    return Array.from(document.querySelectorAll(selector)).some(visible);
  }
  function editing() {
    var focused=document.activeElement;
    if(focused&&(focused.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(focused.tagName)))return true;
    if(anyVisible('[contenteditable="true"]:focus,[contenteditable=""]:focus'))return true;
    if(document.getElementById('afWinter')?.shadowRoot?.querySelector('dialog[open]'))return true;
    if(Array.from(document.querySelectorAll('input,textarea,select,[contenteditable=true]')).some(function(el){
      if(el.disabled||el.readOnly||!visible(el)||el.type==='hidden')return false;
      if(el.isContentEditable)return true;
      if(el.type==='checkbox'||el.type==='radio')return el.checked!==el.defaultChecked;
      if(el.tagName==='SELECT')return el.form && Array.from(el.options).some(function(o){return o.defaultSelected;}) &&
        Array.from(el.options).some(function(o){return o.selected!==o.defaultSelected;});
      return el.type==='file'?el.files.length>0:el.value!==el.defaultValue;
    }))return true;
    // Visible or active overlays remain blockers even when their fields blur.
    return anyVisible('#dwApp:not([hidden]),.dw-app:not([hidden]),.dw-modal.on,#xm.on,#ov.on,#afExcel:not([hidden]),#afPermOverlay,#af-first-use:not([hidden]),#af-first-use-overlay,#afFirstUseOverlay,#auth-screen:not(.off),#afRoleChooser,#afModal,dialog[open],[role="dialog"][aria-modal="true"],#intro:not(.out),#afVisio,#af-meet-call,#aiBox,#msgBox,#customizer-modal.on,#afDownloadPanel:not([hidden]),#afPwaHelp:not([hidden]),.afm-pub-sheet,.afm.afm-sourcing');
  }
  function authenticating() {
    return /(?:^|[?#&])(?:code|access_token|refresh_token|token_hash|error_description|meeting|message)=/.test(location.search+'&'+location.hash);
  }
  function safeSurface() {
    if(!document.body||document.documentElement.classList.contains('af-startup-pending')||
      document.documentElement.classList.contains('af-role-checking'))return false;
    if(document.querySelector('#side.on') && window.AfriNav?.current?.()!=='home')return false;
    var state=window.AfriStartup?.state?.();
    if(state&&state!=='guest'&&state!=='authenticated')return false;
    if(document.body.classList.contains('af-market-mode')){
      var context=window.AfriMarket?.viewportContext?.();
      // Search filters and open cart/account/favourites are not restored by every client.
      // Let the user finish the task and return to the ordinary catalogue.
      if(anyVisible('.af-cart,.afm-order-form,.afm-cart-drawer,[data-checkout]'))return false;
      if(!context||context.ready!==true||context.filtered||context.tab!=='home')return false;
      if(document.body.classList.contains('af-customer-preview')&&window.AfriNav?.current?.()!=='market')return false;
      return visible(document.getElementById('market-view'));
    }
    // Treasury, member administration and all document routes are conservatively
    // excluded, even if they have no visibly focused input.
    if(window.loggedUserEmail&&visible(document.getElementById('profilePanel')))return true;
    return Boolean(window.loggedUserEmail&&window.AfriNav?.current?.()==='home'&&
      visible(document.getElementById('view-home'))&&!visible(document.getElementById('viewHost')));
  }
  function safeToReload() {
    return !inProgress&&navigator.onLine&&!document.hidden&&!pointerHeld&&
      Date.now()-lastInteraction>=(visible(document.getElementById('profilePanel'))?3000:IDLE_MS)&&!authenticating()&&!editing()&&safeSurface();
  }
  function touch(){lastInteraction=Date.now();}
  function startPointer(){pointerHeld=true;touch();}
  function endPointer(){pointerHeld=false;touch();}
  function attemptedRecently(version) {
    try {
      var a=JSON.parse(sessionStorage.getItem(ATTEMPT_KEY)||'null');
      return Boolean(a&&a.version===version&&Number.isFinite(a.at)&&a.at<=Date.now()&&Date.now()-a.at<ATTEMPT_TTL);
    } catch(_){return false;}
  }
  function markAttempt(version) {
    try {
      sessionStorage.setItem(ATTEMPT_KEY,JSON.stringify({version:version,at:Date.now()}));
      return attemptedRecently(version);
    } catch(_){return false;} // no automatic loop if the browser blocks storage
  }
  async function fingerprint(content) {
    var bytes=new TextEncoder().encode(content);
    var dig=await crypto.subtle.digest('SHA-256',bytes);
    return Array.from(new Uint8Array(dig)).map(function(b){return b.toString(16).padStart(2,'0')}).join('');
  }
  // Compare only local revision identifiers. Never inject markup from a poll.
  function differsFromPage(html) {
    var tags=document.querySelectorAll('script[src^="./"][src*="?v="],link[rel="stylesheet"][href^="./"][href*="?v="],#afAdminProfileAssets');
    return Array.from(tags).some(function(tag){
      return ['src','href','data-profile-src','data-profile-href'].some(function(attr){
        var url=tag.getAttribute(attr);
        if(!url || !/^\.\/[\w./-]+\.(js|css)\?v=[\w.-]+$/.test(url))return false;
        var prefix=attr+'="'+url.split('?')[0]+'?v=';
        return html.includes(prefix) && !html.includes(attr+'="'+url+'"');
      });
    });
  }
  var initialPageId=null;
  var known=new Map(), firstOutdated=false, lastAssets=0;
  async function revision(name,signal) {
    var url=new URL(name,location.href);
    if(url.origin!==location.origin)throw new Error('Invalid origin');
    var prior=known.get(name);
    var opts={cache:'no-store',credentials:'same-origin',redirect:'error',signal:signal};
    // Cloudflare exposes ETags. Reuse an already validated revision on 304.
    if(name!=='./')opts.method='HEAD';
    if(prior?.etag)opts.headers={'If-None-Match':prior.etag};
    var res=await fetch(url.href,opts);
    if(opts.method==='HEAD' && (res.status===405 || res.status===501)){
      delete opts.method;
      res=await fetch(url.href,opts);
    }
    if(res.status===304 && prior)return prior;
    if(!res.ok)throw new Error('Asset not available');
    var type=res.headers.get('content-type')||'';
    var html=name==='./';
    if(html?!type.includes('text/html'):!(name.endsWith('.css')?type.includes('text/css'):type.includes('javascript')))
      throw new Error('Unexpected release content');
    if(!html && res.headers.get('etag')){
      var asset={etag:res.headers.get('etag'),id:res.headers.get('etag')};
      known.set(name,asset);
      return asset;
    }
    if(!html && opts.method==='HEAD'){
      delete opts.method;
      res=await fetch(url.href,opts);
      if(!res.ok)throw new Error('Missing asset');
    }
    var text=await res.text();
    if(!text.trim() || (html && (!text.includes('id="market-view"') || !text.includes('id="view-home"'))))
      throw new Error('Incomplete deployment');
    var entry={etag:res.headers.get('etag'),id:await fingerprint(text),stale:html && differsFromPage(text)};
    known.set(name,entry);
    return entry;
  }
  async function fetchFingerprint(confirm) {
    var controller=new AbortController();
    var timeout=setTimeout(function(){controller.abort();},20000);
    try {
      var previous=known.get('./');
      var page=await revision('./',controller.signal);
      // A confirmed change to the entry page is sufficient. An unrelated
      // optional script or a WebView rejecting HEAD must not veto it.
      if(initialPageId===null && !page.stale)initialPageId=page.id;
      if(page.stale || (initialPageId && initialPageId!==page.id)){
        if(baseline===null)firstOutdated=true;
        return 'page:'+page.id;
      }
      var full=confirm || !baseline || previous?.id!==page.id || Date.now()-lastAssets>=120000;
      if(full){
        await Promise.all(WATCH.slice(1).map(function(name){return revision(name,controller.signal);}));
        lastAssets=Date.now();
      }
      var result=await fingerprint(WATCH.map(function(name){return name+':'+known.get(name).id;}).join('|'));
      if(baseline===null)firstOutdated=page.stale;
      return result;
    } finally {clearTimeout(timeout);controller.abort();}
  }
  function observe(current) {
    if(baseline===null)baseline=current;
    var next=current===baseline&&!firstOutdated?null:current;
    if(next!==pending){pending=next;pendingSince=Date.now();}
    if(pending&&pending!==announced){
      announced=pending;
      window.dispatchEvent(new CustomEvent('afriflow-update-ready'));
    }
  }
  async function check(force) {
    if(inProgress||checking||!navigator.onLine||document.hidden)return;
    if(!force&&Date.now()-lastFetch<20000)return;
    checking=true;
    try{var current=await fetchFingerprint();lastFetch=Date.now();observe(current);}
    catch(_){/* poor connectivity is not a reason to interrupt the user */}
    finally{checking=false;}
  }
  async function maybeApply() {
    // No network confirmation while a form or meeting is open, or while reading,
    // typing, dragging, scrolling, returning from background or moving between tabs.
    if(!pending||checking||Date.now()<retryAt||Date.now()-pendingSince<STABLE_MS||
      attemptedRecently(pending)||!safeToReload())return;
    var target=pending;
    checking=true;retryAt=Date.now()+RETRY_MS;
    try {
      var current=await fetchFingerprint(true);lastFetch=Date.now();observe(current);
      // A second independent read confirms the same release. Recheck safety
      // AFTER the wait: a user may have started interacting during the fetch.
      if(current!==target||pending!==target||!safeToReload()||attemptedRecently(target))return;
      if(!markAttempt(target))return;
      inProgress=true;
      location.reload();
    } catch(_){/* a transient network failure or denied storage never reloads */}
    finally{checking=false;}
  }

  ['input','change','keydown','wheel','scroll','touchmove'].forEach(function(ev){
    window.addEventListener(ev,touch,{passive:true,capture:true});
  });
  window.addEventListener('pointerdown',startPointer,{passive:true,capture:true});
  ['pointerup','pointercancel','lostpointercapture'].forEach(function(ev){window.addEventListener(ev,endPointer,{passive:true,capture:true});});
  window.addEventListener('online',function(){check(true);});
  window.addEventListener('focus',function(){pointerHeld=false;touch();check(false);});
  window.addEventListener('afriflow:refresh',function(){touch();check(true);});
  window.addEventListener('afriflow:navigate',function(){touch();check(false);});
  window.addEventListener('afriflow:verified-role',function(){touch();check(false);});
  document.addEventListener('visibilitychange',function(){
    pointerHeld=false;touch();if(!document.hidden)check(true);
  });
  window.addEventListener('pageshow',function(e){if(e.persisted){touch();check(true);}});
  window.addEventListener('click',function(e){
    if(e.target.closest?.('#menuBtn'))check(false);
  },{capture:true,passive:true});
  setInterval(function(){check(false);},30000);
  setInterval(maybeApply,5000);
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){check(true);},{once:true});
  else check(true);
})();
