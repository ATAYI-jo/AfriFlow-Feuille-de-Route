/* Show one stable startup screen until both the verified session and its page are ready. */
(function () {
  "use strict";
  var mode = "pending", mounted = false, released = false;
  var domReady = document.readyState === "complete", resolveDom;
  var message = "Chargement de votre espace…", retry = false;
  var dom = new Promise(function (resolve) { resolveDom = resolve; });
  // The only retained hint is a layout category, never an identity or permission.
  var layoutKey = "afriflow_startup_layout_v1", layout = "neutral";
  function setLayout(next, remember) {
    if (["market", "home", "workspace", "neutral", "files", "statement", "dashboard", "timeline"].indexOf(next) === -1) next = "neutral";
    layout = next;
    document.documentElement.setAttribute?.("data-af-start-layout", next);
    if (remember) { try { sessionStorage.setItem(layoutKey, next); } catch (_) {} }
  }
  try { setLayout(sessionStorage.getItem(layoutKey), false); } catch (_) { setLayout("neutral", false); }


  // Shape families correspond to actual page structures, not roles or account records.
  function layoutForRoute(id) {
    switch (id) {
      case "home": return "home";
      case "market": return "market";
      case "treasury": return "statement";
      case "documents": case "direction": return "files";
      case "admin": case "partners": case "censor": case "personal": return "dashboard";
      case "deadlines": case "marketing": return "timeline";
      default: return typeof id === "string" && /^p[a-z0-9]+$/.test(id) ? "files" : "workspace";
    }
  }

  // Geometry only, local to this tab. Never store text, images, identifiers or form values.
  var positionKey = "afriflow_startup_position_v1", initialOwner = "", initialRoute = "", position = null;
  var positionExpiry = 30 * 60 * 1000, restoringPosition = false, interacted = false, captureTimer, restoreTimer;
  var selectors = ".afm-card,.afm-selection-feature,.afm-selection-item,.afm-mobile-group,.afm-mobile-cart-row,.afm-mobile-account-card,.afm-mobile-directory button,.afm-head,.afm-customer-panel header,.afm-customer-dock,.brand,.map-panel,.step-card,.start-pill,.plus-card,.toolbar,.dcard,.dv-row,.stm-sum>div,.stm tr,.mt-box,.af-admin-metrics>button,.af-admin-nav,.af-home-tools";
  function number(n, min, max) { return Number.isInteger(n) && n >= min && n <= max; }
  function dimensions() {
    // Mobile Chromium/Safari can temporarily expand the visual viewport while unstyled
    // hidden children are parsed. The layout viewport is the stable reference.
    var raw=window.innerWidth||0, w=document.documentElement.clientWidth||raw;
    var h=window.innerHeight||0;
    if(window.matchMedia?.("(pointer:coarse)").matches && window.screen?.width>=200 && w>window.screen.width)w=window.screen.width;
    if(raw>w&&w>0)h=h*w/raw;
    return [Math.round(w), Math.round(h)];
  }
  function safePosition(s, ignoreSize) {
    var size = dimensions();
    return s && s.v === 1 && (s.scope === "public" || s.scope === "member") &&
      ["market","home","workspace","files","statement","dashboard","timeline"].includes(s.layout) &&
      (s.scope !== "public" || s.layout === "market") &&
      ["home","categories","cart","favorites","account",""].includes(s.tab) &&
      (s.tone===undefined||s.tone==="light"||s.tone==="dark") &&
      number(s.w, 200, 4096) && number(s.h, 200, 4096) && (ignoreSize || (s.w === size[0] && Math.abs(s.h-size[1]) <= 100)) &&
      number(s.y, 0, 200000) && number(s.at, Date.now()-positionExpiry, Date.now()+1000) &&
      Array.isArray(s.boxes) && s.boxes.length > 0 && s.boxes.length <= 48 &&
      s.boxes.every(function(b){return Array.isArray(b)&&b.length===5&&number(b[0],0,s.w)&&number(b[1],0,s.h)&&number(b[2],1,s.w-b[0])&&number(b[3],1,s.h-b[1])&&number(b[4],0,4);});
  }
  try {
    initialOwner = String(JSON.parse(localStorage.getItem("afriflow_session_v1")||"null")?.e || "").toLowerCase();
    var prior = JSON.parse(sessionStorage.getItem("afriflow_last_view_v1")||"null");
    if(prior && prior.email === initialOwner) initialRoute = String(prior.id || "");
    var candidate = JSON.parse(sessionStorage.getItem(positionKey)||"null");
    if(safePosition(candidate,true)){position=candidate;if(window.history&&"scrollRestoration" in window.history)window.history.scrollRestoration="manual";}
  } catch (_) {}
  function forgetPosition(){
    position=null;
    try{sessionStorage.removeItem(positionKey);}catch(_){}
  }
  function sameOwner() {
    return !!initialOwner && String(window.loggedUserEmail||"").toLowerCase()===initialOwner;
  }
  function visibleRoot(){
    if(!document.body)return null;
    if(document.body.classList.contains("af-market-mode"))return document.getElementById("market-view");
    if(document.querySelector("body > .afm.afm-sourcing"))return null; // temporary management view is not restored by routing
    var home=document.getElementById("view-home"), host=document.getElementById("viewHost");
    if(host&&host.style.display!=="none"&&host.getClientRects().length)return host;
    if(home&&home.style.display!=="none"&&home.getClientRects().length)return home;
    return null;
  }
  function scrollTarget(root) {
    return root && root.scrollHeight>root.clientHeight+1 && /^(auto|scroll)$/.test(getComputedStyle(root).overflowY)
      ? root : document.scrollingElement;
  }
  function selectionMatches() {
    if(!position || position.layout!==layout || !safePosition(position))return false;
    if(position.scope==="public")return mode==="guest"&&!window.loggedUserEmail;
    if(mode!=="authenticated"||!sameOwner())return false;
    if(layout==="market")return !!document.body?.classList.contains("af-market-mode");
    return !!initialRoute && window.AfriNav?.current?.()===initialRoute;
  }
  function canPaintEarly() {
    // The local hint is just a clipped wireframe, with no text, prices,
    // pictures, account identifiers or actual record contents. It does NOT
    // authorize rendering the real page; the verified-session gate remains.
    if(!position)return false;
    if(position.scope==="public")return !initialOwner;
    return !!initialOwner && (position.layout==="market" || (!!initialRoute && layoutForRoute(initialRoute)===position.layout));
  }
  function paintPosition(verified) {
    var shell=document.querySelector?.("#afStartup .af-start-layout");
    if(!shell)return;
    shell.querySelector(".af-start-viewport")?.remove();
    shell.classList.remove("af-start-positioned");
    shell.parentElement?.removeAttribute("data-af-start-tone");
    if(!position||position.layout!==layout||!safePosition(position))return;
    if(verified ? !selectionMatches() : !canPaintEarly())return;
    if(position.tone)shell.parentElement?.setAttribute("data-af-start-tone",position.tone);
    var ns="http://www.w3.org/2000/svg", svg=document.createElementNS(ns,"svg");
    svg.setAttribute("class","af-start-viewport");svg.setAttribute("viewBox","0 0 "+position.w+" "+position.h);
    svg.setAttribute("preserveAspectRatio","xMinYMin meet");svg.setAttribute("aria-hidden","true");
    function rect(x,y,w,h,type) {
      if(w<1||h<1)return;
      var node=document.createElementNS(ns,"rect");
      [["x",x],["y",y],["width",w],["height",h],["rx",Math.min(12,h/4)],["class","af-start-shape-"+type]].forEach(function(a){node.setAttribute(a[0],String(a[1]));});
      svg.appendChild(node);
    }
    position.boxes.forEach(function(b){
      var x=b[0],y=b[1],w=b[2],h=b[3],kind=b[4];
      rect(x,y,w,h,(kind===1||kind===3)?"line":"panel");
      if(kind===1||kind===3||kind===4||h<50||w<60)return;
      var p=Math.min(12,w/10), inner=w-2*p, titleY=y+p;
      if(kind===2&&h>100){var mh=Math.round(h*.46);rect(x+p,y+p,inner,mh,"line");titleY+=mh+p;}
      if(titleY+12<y+h)rect(x+p,titleY,inner*.76,12,"line");
      if(titleY+34<y+h)rect(x+p,titleY+23,inner*.5,9,"line");
    });
    shell.appendChild(svg);shell.classList.add("af-start-positioned");
  }
  function capturePosition(){
    if(!released||mode==="error"||!document.body||document.documentElement.classList.contains("af-role-checking"))return;
    if(document.querySelector("#auth-screen:not(.off),#side.on,#scrim.on,#afModal,dialog[open],#afRoleChooser,#msgBox,#profilePanel.open")){forgetPosition();return;}
    var root=visibleRoot(), size=dimensions();
    if(!root||size[0]<200||size[1]<200||size[0]>4096||size[1]>4096){forgetPosition();return;}
    var market=root.id==="market-view", ctx=market?window.AfriMarket?.viewportContext?.():null;
    if(market&&(!ctx||!ctx.ready||ctx.filtered)){forgetPosition();return;}
    var target=scrollTarget(root), y=Math.round(target?.scrollTop||0);
    if(y<0||y>200000){forgetPosition();return;}
    var owner=String(window.loggedUserEmail||"").toLowerCase(), scope=owner?"member":"public";
    if(!market&&!owner){forgetPosition();return;}
    var shape=market?"market":root.id==="view-home"?"home":layoutForRoute(window.AfriNav?.current?.());
    try{sessionStorage.setItem(layoutKey,shape);}catch(_){}
    var boxes=[], chosen=[];
    function clipBox(el,kind,limit) {
      var r=el.getBoundingClientRect(), left=Math.max(0,Math.round(r.left)), top=Math.max(0,Math.round(r.top)),
        width=Math.min(size[0],Math.round(r.right))-left, height=Math.min(size[1],Math.round(r.bottom))-top;
      if(width<12||height<8||getComputedStyle(el).visibility==="hidden")return null;
      if(limit)height=Math.min(height,limit);
      return [left,top,width,height,kind];
    }
    var elements=Array.from(root.querySelectorAll(selectors));
    if(shape==="home"){
      // The road is a simple anonymous strip; never copy map paths, country
      // labels, stock figures, photos, or internal project text.
      var road=root.querySelector("#roadContainer");
      var rb=road&&clipBox(road,3);
      if(rb){var lineWidth=Math.min(16,rb[2]);boxes.push([rb[0]+Math.round((rb[2]-lineWidth)/2),rb[1],lineWidth,rb[3],3]);}
      var menu=document.getElementById("menuBtn");if(menu)elements.push(menu);
    }
    // Include the fixed Marketplace bar if it is portalled outside of the root.
    if(market) {var dock=document.querySelector(".afm-customer-dock");if(dock&&!root.contains(dock))elements.push(dock);}
    elements.slice(0,480).forEach(function(el){
      if(boxes.length>=48||chosen.some(function(parent){return parent.contains(el);}))return;
      var product=el.matches(".afm-card"), map=el.matches(".map-panel"), brand=el.matches(".brand"), kind=el.matches(".afm-selection-feature")?2:el.matches(".toolbar,.afm-head,.afm-customer-dock,.af-home-tools,.stm tr")?1:0;
      var b=clipBox(el,(product||map||brand)?4:kind);if(!b)return;
      // Product panels and their image/title regions retain their actual viewport
      // coordinates, including when a card is partially cut off by the top edge.
      if(product||map||brand){
        b[4]=4;boxes.push(b);chosen.push(el);
        var parts=product?[[".afm-img",0],["h3",14],[".afm-card-service",14],[".afm-add",14]]:
          map?[[".map-head",26],[".legend",30],["#flowMap",0],["#shSummary",16]]:
          [[".logo-img",0],["h1",18],[".sub",14],["#afHomeUrgent",25]];
        parts.forEach(function(part){
          var child=el.querySelector(part[0]), box=child&&clipBox(child,3,part[1]);
          if(box&&boxes.length<48)boxes.push(box);
        });
      }else{boxes.push(b);chosen.push(el);}
    });
    // For a sparse viewport, preserve the page location even if no card intersects.
    if(!boxes.length)boxes.push([Math.round(size[0]*.1),Math.round(size[1]*.4),Math.round(size[0]*.8),Math.min(56,Math.round(size[1]*.15)),0]);
    var dark=market?!!root.querySelector(".afm-night"):document.documentElement.getAttribute("data-theme")==="dark"||document.body.classList.contains("afv-night");
    var saved={v:1,scope:scope,layout:shape,tab:ctx?.tab||"",tone:dark?"dark":"light",y:y,w:size[0],h:size[1],at:Date.now(),boxes:boxes};
    if(safePosition(saved)){try{sessionStorage.setItem(positionKey,JSON.stringify(saved));}catch(_){}}
  }
  function scheduleCapture(){if(!released)return;clearTimeout(captureTimer);captureTimer=setTimeout(capturePosition,250);}
  function finishRelease() {
    if(released)return;
    released=true;restoringPosition=false;clearTimeout(restoreTimer);clearTimeout(slowTimer);
    var shell=document.getElementById("afStartup");if(shell)shell.hidden=true;
    document.documentElement.classList.remove("af-startup-pending");
    window.dispatchEvent(new CustomEvent("afriflow:startup-ready",{detail:{mode:mode}}));
  }
  function restoreVisiblePosition() {
    if(!selectionMatches()){paintPosition(true);finishRelease();return;}
    if(restoringPosition)return;
    restoringPosition=true;paintPosition(true);
    var desired=position.y, start=Date.now(), market=layout==="market", readySince=0;
    var docRoot=document.documentElement;
    docRoot.classList.add?.("af-start-restoring");
    function settle(){
      finishRelease();
      // The verified home landscape is deliberately constructed after startup;
      // retain the same offset until its geometry settles, unless the user acts.
      [80,250,550,1000].forEach(function(delay){setTimeout(function(){
        if(!interacted&&selectionMatches()){
          var target=scrollTarget(visibleRoot());
          if(target&&Math.abs(target.scrollTop-desired)>1)target.scrollTop=desired;
        }
        if(delay===1000)docRoot.classList.remove("af-start-restoring");
      },delay);});
    }
    function step(){
      if(released||mode==="error")return;
      if(interacted||!selectionMatches()){docRoot.classList.remove("af-start-restoring");finishRelease();return;}
      var root=visibleRoot(), target=scrollTarget(root), ctx=market?window.AfriMarket?.viewportContext?.():null;
      if(market&&ctx&&ctx.tab!==position.tab){docRoot.classList.remove("af-start-restoring");finishRelease();return;}
      var ready=desired===0||!market||(ctx&&ctx.ready);
      if(ready&&target){
        if(!readySince)readySince=Date.now();
        target.scrollTop=desired;
        if(Math.abs(target.scrollTop-desired)<=1){settle();return;}
        if(Date.now()-readySince>1200){settle();return;}
      }
      // Never trap the user on a skeleton if content shrank, failed or the route changed.
      if(Date.now()-start>(market?15500:2200)){docRoot.classList.remove("af-start-restoring");finishRelease();return;}
      restoreTimer=setTimeout(step,80);
    }
    step();
  }
  if(window.addEventListener){
    window.addEventListener("scroll",scheduleCapture,{passive:true,capture:true});
    window.addEventListener("pagehide",capturePosition);
    document.addEventListener("visibilitychange",function(){if(document.hidden)capturePosition();});
    ["pointerdown","touchstart","wheel","keydown"].forEach(function(ev){window.addEventListener(ev,function(){interacted=true;},{passive:true});});
  }

  function paint() {
    var shell = document.getElementById("afStartup");
    if (shell) {
      if (mode === "error") shell.setAttribute("data-af-start-failed", "");
      else shell.removeAttribute("data-af-start-failed");
      if (retry) shell.setAttribute("data-af-start-retry", "");
      else shell.removeAttribute("data-af-start-retry");
    }
    var label = document.getElementById("afStartupMessage");
    var button = document.getElementById("afStartupRetry");
    if (label) label.textContent = message;
    if (button) button.hidden = !retry;
  }
  function reveal() {
    if (released || !domReady || !mounted || mode === "pending" || mode === "error") return;
    restoreVisiblePosition();
  }
  function ready() {
    domReady = true;
    var button = document.getElementById("afStartupRetry");
    if (button) button.addEventListener("click", function () { window.location.reload(); });
    paint();
    paintPosition(false);
    resolveDom();
    reveal();
  }
  var slowTimer = setTimeout(function () {
    if (released) return;
    message = "Le chargement prend plus de temps que prévu. Vérifiez votre connexion ou réessayez.";
    retry = true;
    paint();
  }, 20000);

  window.AfriStartup = {
    whenDomReady: function (fn) { return dom.then(fn); },
    state: function () { return mode; },
    layout: function (next) { setLayout(next, true); },
    layoutForRoute: function (id) { setLayout(layoutForRoute(id), true); },
    clearPosition: forgetPosition,
    marketTab: function () {
      if(released || !position || position.layout!=="market" || !safePosition(position))return "home";
      if(position.scope==="public" ? !window.loggedUserEmail&&!initialOwner : sameOwner())return position.tab||"home";
      return "home";
    },
    resolveAuth: function (next) {
      mode = next;
      if(position && ((next==="guest"&&position.scope!=="public") || (next==="authenticated"&&position.scope==="member"&&!sameOwner()) || !["guest","authenticated"].includes(next)))forgetPosition();
      if (next === "guest") setLayout("market", true);
      else if (next === "onboarding" || next === "login" || next === "recovery") setLayout("neutral", true);
      else if (next === "authenticated" && layout === "neutral") setLayout("home", true);
      // A stale local hint must immediately disappear on a failed or changed session.
      paintPosition(true);
      window.dispatchEvent(new CustomEvent("afriflow:auth-ready", { detail: { mode: mode } }));
      reveal();
    },
    routeReady: function () { mounted = true; reveal(); },
    fail: function (reason) {
      if (released) return;
      mode = "error";
      clearTimeout(slowTimer);
      message = reason || "Impossible de charger votre espace pour le moment. Veuillez réessayer.";
      retry = true;
      paint();
    }
  };
  if(typeof MutationObserver!=="undefined"&&canPaintEarly()){
    var early=new MutationObserver(function(){if(document.querySelector("#afStartup .af-start-layout")){early.disconnect();paintPosition(false);}});
    if(document.querySelector("#afStartup .af-start-layout"))paintPosition(false);
    else early.observe(document.documentElement,{childList:true,subtree:true});
  }
  if (domReady) ready();
  else document.addEventListener("DOMContentLoaded", ready, { once: true });
})();
