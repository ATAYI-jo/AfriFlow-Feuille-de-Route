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
    released = true;
    clearTimeout(slowTimer);
    var shell = document.getElementById("afStartup");
    if (shell) shell.hidden = true;
    document.documentElement.classList.remove("af-startup-pending");
    window.dispatchEvent(new CustomEvent("afriflow:startup-ready", { detail: { mode: mode } }));
  }
  function ready() {
    domReady = true;
    var button = document.getElementById("afStartupRetry");
    if (button) button.addEventListener("click", function () { window.location.reload(); });
    paint();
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
    resolveAuth: function (next) {
      mode = next;
      if (next === "guest") setLayout("market", true);
      else if (next === "onboarding" || next === "login" || next === "recovery") setLayout("neutral", true);
      else if (next === "authenticated" && layout === "neutral") setLayout("home", true);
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
  if (domReady) ready();
  else document.addEventListener("DOMContentLoaded", ready, { once: true });
})();
