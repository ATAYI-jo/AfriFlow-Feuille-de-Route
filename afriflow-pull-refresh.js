/* Pull-to-refresh global AfriFlow : un glissement franc vers le bas, au sommet
   de la vue où l'on se trouve, recharge l'application.
   La Marketplace et l'accueil ont déjà leur propre geste (market.js) : on ne
   les double pas. Jamais pendant un appel AfriMeet, un dialogue, un paiement
   ou dans un formulaire, pour ne rien perdre. */
(function () {
  "use strict";
  if (typeof window.matchMedia !== "function" || typeof document.addEventListener !== "function") return;
  var coarse = window.matchMedia("(pointer: coarse)");
  var THRESHOLD = 92;
  // Zones déjà couvertes par le geste de market.js.
  var OWNED = "#market-view .afm-public-shell, body > .afm.afm-sourcing, #view-home";
  // Ne jamais recharger par-dessus : appel AfriMeet (dialogue plein écran),
  // sonnerie, authentification, paiement, modales.
  var BLOCK = "dialog[open], #af-meet-call:not([hidden]), #afModal, #auth-screen:not(.off), " +
    "#afPwaHelp:not([hidden]), #xm.on, #customizer-modal.on, .afm-pay:not([hidden]), #afVisio";
  var NO_START = "input, select, textarea, [contenteditable]:not([contenteditable=false]), form, " +
    "canvas, video, [draggable=true], .map-panel, #flowMap";
  var gesture = null, indicator = null, reloading = false;

  function visible(el) {
    return !!(el && el.isConnected && el.getClientRects().length &&
      getComputedStyle(el).visibility !== "hidden" && getComputedStyle(el).display !== "none");
  }
  function blocked() {
    if (!coarse.matches || reloading) return true;
    if (document.documentElement.classList.contains("af-startup-pending")) return true;
    if (Array.prototype.some.call(document.querySelectorAll(BLOCK), visible)) return true;
    var active = document.activeElement;
    if (active && active.matches && active.matches("input,textarea,select,[contenteditable]:not([contenteditable=false])")) return true;
    if (window.visualViewport && window.visualViewport.scale > 1.01) return true;
    return false;
  }
  // Au sommet partout : ni la page ni aucun conteneur défilant ancêtre
  // ne doit pouvoir encore remonter, sinon le geste reste un défilement.
  function atTop(target) {
    if (Math.max(0, window.scrollY || 0,
        (document.scrollingElement && document.scrollingElement.scrollTop) || 0) > 1) return false;
    for (var n = target; n && n !== document.body && n !== document.documentElement; n = n.parentElement) {
      if (n.scrollTop > 1) return false;
    }
    return true;
  }
  function show(distance, stage) {
    if (!indicator) {
      indicator = document.createElement("div");
      indicator.id = "afPullRefresh";
      indicator.setAttribute("role", "status");
      indicator.setAttribute("aria-live", "polite");
      var icon = document.createElement("span");
      icon.className = "af-ptr-icon"; icon.setAttribute("aria-hidden", "true"); icon.textContent = "↓";
      var label = document.createElement("span"); label.className = "af-ptr-label";
      indicator.append(icon, label); document.body.append(indicator);
    }
    indicator.classList.toggle("af-ptr-dark",
      document.documentElement.getAttribute("data-theme") === "dark");
    indicator.dataset.stage = stage;
    indicator.style.setProperty("--af-ptr-progress", Math.min(distance / THRESHOLD, 1).toFixed(3));
    var text = stage === "refresh" ? "Actualisation…" :
      stage === "ready" ? "Relâche pour actualiser" : "Tire pour actualiser";
    var labelEl = indicator.querySelector(".af-ptr-label");
    if (labelEl.textContent !== text) labelEl.textContent = text;
  }
  function detach() {
    document.removeEventListener("touchmove", move, true);
    document.removeEventListener("touchend", end, true);
  }
  function reset() {
    detach(); gesture = null;
    if (indicator) { indicator.remove(); indicator = null; }
  }
  function suppressClick() {
    var kill = function (e) { e.preventDefault(); e.stopPropagation(); };
    document.addEventListener("click", kill, { capture: true, once: true });
    setTimeout(function () { document.removeEventListener("click", kill, true); }, 350);
  }
  function start(e) {
    if (reloading || gesture) return;
    if (e.touches.length !== 1 || blocked()) return;
    var target = e.target instanceof Element ? e.target :
      (e.target && e.target.parentElement);
    if (!target || target.closest(NO_START) || target.closest(OWNED)) return;
    if (!atTop(target)) return;
    var t = e.touches[0];
    gesture = { id: t.identifier, x: t.clientX, y: t.clientY, target: target, claimed: false, ready: false };
    document.addEventListener("touchmove", move, { capture: true, passive: false });
    document.addEventListener("touchend", end, { capture: true, passive: false });
  }
  function move(e) {
    var g = gesture;
    if (!g) return;
    if (e.touches.length !== 1 || blocked() || !atTop(g.target)) { reset(); return; }
    var t = e.touches[0];
    if (t.identifier !== g.id) { reset(); return; }
    var dy = t.clientY - g.y, dx = Math.abs(t.clientX - g.x);
    if (!g.claimed) {
      if (dy < -5 || (dx > 10 && dx > Math.max(0, dy) * 1.15)) { reset(); return; }
      if (dy < 8 || dy < dx * 1.35) return;
      if (!e.cancelable) { reset(); return; }
      g.claimed = true;
    }
    if (!e.cancelable || dx > Math.max(dy, 10) * 1.25) { reset(); return; }
    e.preventDefault();
    g.ready = dy >= THRESHOLD;
    show(Math.max(0, dy), g.ready ? "ready" : "pull");
  }
  function end(e) {
    var g = gesture;
    if (!g) return;
    var released = Array.prototype.some.call(e.changedTouches, function (t) {
      return t.identifier === g.id && t.clientY - g.y >= THRESHOLD;
    });
    if (!g.claimed || !g.ready || e.touches.length || !released || blocked() || !atTop(g.target)) {
      if (g.claimed) suppressClick();
      reset(); return;
    }
    if (e.cancelable) e.preventDefault();
    suppressClick();
    detach(); gesture = null; reloading = true;
    show(THRESHOLD, "refresh");
    setTimeout(function () { window.location.reload(); }, 180);
  }
  function cancel() { if (!reloading) reset(); }
  document.addEventListener("touchstart", start, { capture: true, passive: true });
  document.addEventListener("touchcancel", cancel, { capture: true, passive: true });
  window.addEventListener("afriflow:navigate", cancel);
})();
