/* AfriFlow: apply web releases automatically in the shared website, desktop app,
   Android WebView and installed PWA. Wait for a safe, idle browsing surface;
   never refresh a live editor, order, call, authentication or active navigation. */
(function () {
  'use strict';
  var WATCH = ['./', './updates.js', './document-excel-editor.js',
    './document-permissions.js', './document-urgency.js', './afriflow-push.js',
    './afriflow-alerts.js', './afriflow-first-use.js'];
  WATCH = Array.from(new Set(WATCH));
  var IDLE_MS = 60000, STABLE_MS = 5000, RETRY_MS = 30000;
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
    // Visible or active overlays remain blockers even when their fields blur.
    return anyVisible('#dwApp:not([hidden]),.dw-app:not([hidden]),.dw-modal.on,#xm.on,#ov.on,#afExcel:not([hidden]),#afPermOverlay,#af-first-use:not([hidden]),#af-first-use-overlay,#afFirstUseOverlay,#auth-screen:not(.off),#afRoleChooser,#afModal,dialog[open],[role="dialog"][aria-modal="true"],#intro,#afVisio,#af-meet-call,#aiBox,#msgBox,#profilePanel[aria-hidden="false"],#profilePanel.open,#customizer-modal.on,#side.on,#scrim.on,#afDownloadPanel:not([hidden]),#afPwaHelp:not([hidden]),.afm-pub-sheet,.afm.afm-sourcing');
  }
  function authenticating() {
    return /(?:^|[?#&])(?:code|access_token|refresh_token|token_hash|error_description|meeting|message)=/.test(location.search+'&'+location.hash);
  }
  function safeSurface() {
    if(!document.body||document.documentElement.classList.contains('af-startup-pending')||
      document.documentElement.classList.contains('af-role-checking'))return false;
    var state=window.AfriStartup?.state?.();
    if(state&&state!=='guest'&&state!=='authenticated')return false;
    if(document.body.classList.contains('af-market-mode')){
      var context=window.AfriMarket?.viewportContext?.();
      // Search filters and open cart/account/favourites are not restored by every client.
      // Let the user finish the task and return to the ordinary catalogue.
      if(!context||context.ready!==true||context.filtered||context.tab!=='home')return false;
      if(document.body.classList.contains('af-customer-preview')&&window.AfriNav?.current?.()!=='market')return false;
      return visible(document.getElementById('market-view'));
    }
    // Treasury, member administration and all document routes are conservatively
    // excluded, even if they have no visibly focused input.
    return Boolean(window.loggedUserEmail&&window.AfriNav?.current?.()==='home'&&
      visible(document.getElementById('view-home'))&&!visible(document.getElementById('viewHost')));
  }
  function safeToReload() {
    return !inProgress&&navigator.onLine&&!document.hidden&&!pointerHeld&&
      Date.now()-lastInteraction>=IDLE_MS&&!authenticating()&&!editing()&&safeSurface();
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
  // An old tab may first check after the rollout. Compare the loaded script
  // revisions with the served HTML instead of assuming that first read is current.
  function differsFromPage(html) {
    return ['afriflow-snow.js','updates.js'].some(function(file){
      var prefix='./'+file+'?v=';
      var tag=document.querySelector('script[src^="'+prefix+'"]');
      return Boolean(tag && html.includes('src="'+prefix) &&
        !html.includes('src="'+tag.getAttribute('src')+'"'));
    });
  }
  function showUpdate(available) {
    var menu=document.getElementById('side');
    if(!menu)return;
    var note=document.getElementById('afReleaseNotice');
    if(!available){if(note)note.remove();return;}
    if(note)return;
    note=document.createElement('p');
    note.id='afReleaseNotice';
    note.setAttribute('role','status');
    note.style.cssText='font:500 13px/1.45 system-ui;padding:10px 12px;border-radius:12px;background:#eff8f2;color:#144633;margin:0 0 12px';
    note.textContent='Mise à jour disponible. Enregistre ton travail, puis actualise la page.';
    menu.querySelector('.side-h')?.after(note);
  }
  async function fetchFingerprint() {
    var stale=false;
    // All sources remain same-origin. A partial failed deploy is not an update.
    var values=await Promise.all(WATCH.map(async function(name){
      var url=new URL(name,location.href);
      if(url.origin!==location.origin)throw new Error('cross-origin update source');
      var res=await fetch(url.href,{cache:'no-store',credentials:'same-origin'});
      if(!res.ok)throw new Error('update source unavailable: '+res.status);
      var text=await res.text();
      if(name==='./')stale=differsFromPage(text);
      return name+':'+await fingerprint(text);
    }));
    var result=await fingerprint(values.join('|'));
    if(stale && baseline===null)baseline='older-page';
    return result;
  }
  function observe(current) {
    if(baseline===null)baseline=current;
    var next=current===baseline?null:current;
    if(next!==pending){pending=next;pendingSince=Date.now();showUpdate(Boolean(next));}
    if(pending&&pending!==announced){
      announced=pending;
      window.dispatchEvent(new CustomEvent('afriflow-update-ready'));
    }
  }
  async function check(force) {
    if(inProgress||checking||!navigator.onLine||document.hidden)return;
    if(!force&&Date.now()-lastFetch<30000)return;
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
      var current=await fetchFingerprint();lastFetch=Date.now();observe(current);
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
  window.addEventListener('focus',function(){pointerHeld=false;touch();check(true);});
  window.addEventListener('afriflow:refresh',function(){touch();check(true);});
  window.addEventListener('afriflow:navigate',touch);
  document.addEventListener('visibilitychange',function(){
    pointerHeld=false;touch();if(!document.hidden)check(true);
  });
  window.addEventListener('pageshow',function(e){if(e.persisted){touch();check(true);}});
  window.addEventListener('click',function(e){
    if(e.target.closest?.('#menuBtn'))check(false);
  },{capture:true,passive:true});
  setInterval(function(){check(false);},120000);
  setInterval(maybeApply,5000);
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){check(true);},{once:true});
  else check(true);
})();
