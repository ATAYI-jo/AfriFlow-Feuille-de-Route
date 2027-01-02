/* AfriFlow — œil Accueil : historique des personnes déjà connectées.
   Données réelles : signaux de démarrage enregistrés côté serveur
   (af_app_state.version_receipts, 90 jours). Admin : tous les associés
   approuvés. Membre approuvé : ses propres connexions seulement. */
(function () {
  "use strict";
  if (window.__afEyeHistory) return;
  window.__afEyeHistory = true;

  var CSS = [
    /* .af-home-tools est en pointer-events:none : réactiver le bouton,
       sinon le clic traverse et rien ne s'ouvre. */
    /* Contraste forcé : jour encre très foncée sur fond clair (jamais
       blanc sur clair), nuit encre blanche sur fond foncé. !important
       car le thème global peignait l'icône en blanc en plein jour. */
    "#afEyeBtn{width:44px;height:44px;min-width:44px;border-radius:50%;border:1.5px solid rgba(11,36,23,.55);",
    "background:#f2faef!important;color:#0b2417!important;display:inline-flex;align-items:center;justify-content:center;",
    "cursor:pointer;touch-action:manipulation;padding:0;",
    "pointer-events:auto;position:relative;z-index:5;-webkit-tap-highlight-color:transparent;box-shadow:0 4px 16px rgba(16,37,28,.28)}",
    "html[data-theme='dark'] #afEyeBtn,body.afv-night #afEyeBtn{background:#0d2b1e!important;color:#fff!important;border-color:rgba(255,255,255,.55)}",
    "#afEyeBtn svg{width:24px;height:24px;pointer-events:none;overflow:visible;color:inherit}",
    /* Taille du tout premier œil proposé (24px), inchangée : on ajoute
       seulement les cils du dessin d'Ayikoe, trait fin 1.75 arrondi
       comme soleil/lune. Ouvert = œil d'origine + 3 cils du haut ;
       fermé = courbure vers le bas + 3 cils vers le bas. */
    "#afEyeBtn svg .af-eye-stroke{stroke:currentColor;fill:none;stroke-width:1.75;stroke-linecap:round;stroke-linejoin:round}",
    "#afEyeBtn svg .af-eye-iris{stroke:currentColor;fill:none;stroke-width:1.75}",
    ".af-eye-open{opacity:1;animation:afEyeOpenBlink 4.8s ease-in-out infinite}",
    ".af-eye-shut{opacity:0;animation:afEyeShutBlink 4.8s ease-in-out infinite}",
    "@keyframes afEyeOpenBlink{0%,90%,100%{opacity:1}93%,96%{opacity:0}}",
    "@keyframes afEyeShutBlink{0%,90%,100%{opacity:0}93%,96%{opacity:1}}",
    "#afEyeBtn.af-eye-blinking .af-eye-open{animation:afEyeOpenOnce .42s ease-in-out}",
    "#afEyeBtn.af-eye-blinking .af-eye-shut{animation:afEyeShutOnce .42s ease-in-out}",
    "@keyframes afEyeOpenOnce{0%,100%{opacity:1}45%,60%{opacity:0}}",
    "@keyframes afEyeShutOnce{0%,100%{opacity:0}45%,60%{opacity:1}}",
    "#afEyeBtn.af-eye-closed .af-eye-open{animation:none;opacity:0}",
    "#afEyeBtn.af-eye-closed .af-eye-shut{animation:none;opacity:1}",
    "@media (prefers-reduced-motion:reduce){.af-eye-open,.af-eye-shut,#afEyeBtn.af-eye-blinking .af-eye-open,#afEyeBtn.af-eye-blinking .af-eye-shut{animation:none}.af-eye-shut{opacity:0}#afEyeBtn.af-eye-closed .af-eye-open{opacity:0}#afEyeBtn.af-eye-closed .af-eye-shut{opacity:1}}",
    "#afEyeBtn:focus-visible{outline:3px solid #f7a102;outline-offset:2px}",
    /* Panneau recadré : toujours dans l'écran (marges 16px mobile),
       centré PC comme mobile. !important ciblé : les styles globaux
       du site gonflaient la croix (orange énorme) et poussaient
       « Actualiser » hors écran sur mobile (photo Ayikoe). */
    "#afEyeDialog,#afEyeDialog *{box-sizing:border-box!important}",
    "#afEyeDialog{border:0!important;border-radius:22px;padding:0!important;width:min(560px,calc(100vw - 32px))!important;",
    "max-width:calc(100vw - 32px)!important;max-height:min(84dvh,760px);overflow:hidden;",
    "background:#f4fbf2;color:#10251c;box-shadow:0 24px 70px rgba(0,0,0,.45)}",
    "#afEyeDialog[open]{display:block;position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);margin:0;height:fit-content;z-index:100001}",
    "#afEyeDialog::backdrop{background:rgba(4,26,17,.55);backdrop-filter:blur(3px)}",
    "html[data-theme='dark'] #afEyeDialog,body.afv-night #afEyeDialog{background:#0d2b1e;color:#f2fff5}",
    ".af-eye-head{display:flex;align-items:center;gap:12px;padding:16px 18px 10px}",
    ".af-eye-head h2{font-size:19px;margin:0;flex:1 1 auto;min-width:0;line-height:1.25}",
    ".af-eye-close{flex:0 0 auto;width:40px!important;height:40px!important;min-width:40px!important;min-height:40px!important;",
    "max-width:40px!important;max-height:40px!important;border-radius:50%!important;border:0!important;padding:0!important;margin:0!important;",
    "background:rgba(32,110,31,.14)!important;color:inherit!important;font-size:20px!important;line-height:1!important;",
    "display:inline-flex!important;align-items:center;justify-content:center;cursor:pointer;box-shadow:none!important}",
    "html[data-theme='dark'] .af-eye-close,body.afv-night .af-eye-close{background:rgba(255,255,255,.14)!important}",
    ".af-eye-sub{padding:0 18px 10px;font-size:13px;opacity:.82;line-height:1.45}",
    ".af-eye-tools{display:flex;gap:8px;padding:0 18px 12px}",
    ".af-eye-tools input{flex:1 1 auto;min-width:0;width:auto;min-height:44px;border-radius:12px;border:1px solid rgba(32,110,31,.35);padding:0 12px;font-size:15px;background:transparent;color:inherit}",
    ".af-eye-tools button{flex:0 0 auto;min-height:44px;border-radius:12px;border:0;padding:0 14px;margin:0;background:#206e1f!important;color:#fff!important;font-weight:700;cursor:pointer;white-space:nowrap;box-shadow:none!important}",
    ".af-eye-list{overflow:auto;padding:0 12px 16px;max-height:calc(84dvh - 195px)}",
    ".af-eye-row{display:flex;gap:12px;align-items:flex-start;padding:11px 8px;border-top:1px solid rgba(32,110,31,.16)}",
    ".af-eye-ava{flex:0 0 auto;width:42px;height:42px;min-width:42px;border-radius:50%;background:#206e1f;color:#fff;margin-top:1px;",
    "display:flex;align-items:center;justify-content:center;font-weight:800;font-size:15px}",
    ".af-eye-main{flex:1;min-width:0}.af-eye-name{font-weight:750;overflow-wrap:anywhere;line-height:1.3}",
    ".af-eye-meta{font-size:13px;opacity:.8;line-height:1.4;overflow-wrap:anywhere}",
    ".af-eye-badge{flex:0 0 auto;margin-top:2px;font-size:11px;font-weight:800;border-radius:999px;padding:4px 8px;background:#e7f6df;color:#175c18;white-space:nowrap}",
    /* Mobile : recherche et Actualiser empilés pleine largeur,
       rien ne déborde à droite, titre dégagé de la croix. */
    "@media (max-width:520px){.af-eye-head{padding:14px 16px 8px}.af-eye-head h2{font-size:17px}",
    ".af-eye-sub{padding:0 16px 8px}.af-eye-tools{flex-direction:column;padding:0 16px 12px}",
    ".af-eye-tools input,.af-eye-tools button{width:100%!important}",
    ".af-eye-list{padding:0 8px 14px;max-height:calc(84dvh - 255px)}",
    ".af-eye-row{gap:10px;padding:10px 6px}}",
    "html[data-theme='dark'] .af-eye-badge,body.afv-night .af-eye-badge{background:#17452c;color:#bff0c4}",
    ".af-eye-status{padding:18px;text-align:center;line-height:1.5}"
  ].join("");

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function initials(name) {
    return String(name || "?").trim().split(/\s+/).slice(0, 2)
      .map(function (w) { return w.charAt(0).toUpperCase(); }).join("") || "?";
  }
  function fmtDate(iso) {
    var d = new Date(iso);
    if (isNaN(d)) return "";
    return new Intl.DateTimeFormat("fr-FR", {
      day: "numeric", month: "short", hour: "2-digit", minute: "2-digit"
    }).format(d);
  }
  function rel(iso) {
    var s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
    if (s < 300) return "à l’instant";
    if (s < 3600) return "il y a " + Math.round(s / 60) + " min";
    if (s < 86400) return "il y a " + Math.round(s / 3600) + " h";
    var j = Math.round(s / 86400);
    return "il y a " + j + (j > 1 ? " jours" : " jour");
  }

  var dialog = null, listBox = null, statusBox = null, searchBox = null, rows = [];
  var eyeBtn = null, toolsBox = null;
  function isAdmin() { return window.USER_ROLE === "admin"; }
  /* Fermeture définitive non-admin (demande Ayikoe) : dès le premier
     clic sur l'historique, l'œil se ferme pour lui et ne se rouvre
     plus — ni après la croix, ni en ressortant, ni après rechargement.
     Persisté par compte (e-mail connecté) sur l'appareil ; repli
     appareil si l'e-mail n'est pas encore connu au clic. */
  function eyeClosedKey() {
    var email = String(window.loggedUserEmail || "").trim().toLowerCase();
    return "af_eye_closed_forever:" + (email || "appareil");
  }
  function eyeClosedForever() {
    try {
      if (localStorage.getItem(eyeClosedKey()) === "1") return true;
      /* Clic fait avant que l'e-mail soit connu : le repli appareil
         vaut pour ce compte une fois l'e-mail arrivé. */
      if (window.loggedUserEmail &&
          localStorage.getItem("af_eye_closed_forever:appareil") === "1") {
        /* Rattacher au compte et effacer le repli, pour ne pas
           fermer l'œil d'un autre compte sur le même appareil. */
        localStorage.setItem(eyeClosedKey(), "1");
        localStorage.removeItem("af_eye_closed_forever:appareil");
        return true;
      }
      return false;
    } catch (e) { return false; }
  }
  function closeEyeForever() {
    try { localStorage.setItem(eyeClosedKey(), "1"); } catch (e) {}
    if (eyeBtn) {
      eyeBtn.classList.remove("af-eye-blinking");
      eyeBtn.classList.add("af-eye-closed");
    }
  }
  function applyEyeState() {
    if (!eyeBtn) return;
    /* Animation identique pour tout le monde au départ. Admin :
       inchangé, cligne toujours. Non-admin ayant déjà cliqué une
       fois : œil fermé définitivement, plus aucune animation. */
    if (!isAdmin() && eyeClosedForever()) {
      eyeBtn.classList.remove("af-eye-blinking");
      eyeBtn.classList.add("af-eye-closed");
    } else if (isAdmin()) {
      eyeBtn.classList.remove("af-eye-closed");
    }
    eyeBtn.setAttribute("aria-label", isAdmin()
      ? "Historique des connexions"
      : "Historique des connexions réservé aux administrateurs");
  }
  function resumeBlink() {
    /* Fermer le panneau (croix, extérieur) ne rouvre plus l'œil
       d'un non-admin ayant cliqué : fermeture définitive. */
    if (!eyeBtn) return;
    if (!isAdmin() && eyeClosedForever()) {
      eyeBtn.classList.remove("af-eye-blinking");
      eyeBtn.classList.add("af-eye-closed");
      return;
    }
    eyeBtn.classList.remove("af-eye-closed");
  }

  function render() {
    var q = (searchBox.value || "").trim().toLowerCase();
    listBox.textContent = "";
    var shown = rows.filter(function (r) {
      return !q || r.name.toLowerCase().indexOf(q) !== -1;
    });
    if (!shown.length) {
      listBox.appendChild(el("div", "af-eye-status",
        rows.length ? "Aucun nom ne correspond à la recherche."
                    : "Aucune connexion enregistrée pour le moment."));
      return;
    }
    shown.forEach(function (r) {
      var row = el("div", "af-eye-row");
      row.appendChild(el("div", "af-eye-ava", initials(r.name)));
      var main = el("div", "af-eye-main");
      main.appendChild(el("div", "af-eye-name", r.name + (r.isSelf ? " (vous)" : "")));
      main.appendChild(el("div", "af-eye-meta",
        "Dernière connexion " + rel(r.lastSeen) + " · " + fmtDate(r.lastSeen) +
        " · " + (r.device === "mobile" ? "Mobile" : "Ordinateur") +
        (r.count > 1 ? " · " + r.count + " appareils" : "")));
      row.appendChild(main);
      if (Date.now() - new Date(r.lastSeen).getTime() < 15 * 60 * 1000) {
        row.appendChild(el("span", "af-eye-badge", "Récemment"));
      }
      listBox.appendChild(row);
    });
  }

  function group(data, names, selfId) {
    var by = {};
    (data || []).forEach(function (r) {
      var id = r.user_id;
      if (!id || !r.last_seen) return;
      if (!by[id]) {
        by[id] = {
          name: r.display_name || names[id] || "Membre AfriFlow",
          lastSeen: r.last_seen, device: r.device, count: 0,
          isSelf: r.is_self === true || id === selfId
        };
      }
      by[id].count++;
      if (new Date(r.last_seen) > new Date(by[id].lastSeen)) {
        by[id].lastSeen = r.last_seen; by[id].device = r.device;
      }
      if (r.display_name) by[id].name = r.display_name;
    });
    return Object.keys(by).map(function (k) { return by[k]; })
      .sort(function (a, b) { return new Date(b.lastSeen) - new Date(a.lastSeen); });
  }

  var autoTimer = null, loading = false;
  function stopAuto() { if (autoTimer) { clearInterval(autoTimer); autoTimer = null; } }
  function startAuto() {
    stopAuto();
    /* Statuts vivants : tant que le panneau est ouvert et visible,
       recharger toutes les 30 s (sans effacer la liste ni la recherche). */
    autoTimer = setInterval(function () {
      if (!dialog || !dialog.open) { stopAuto(); return; }
      if (!document.hidden) load(true);
    }, 30000);
  }

  async function load(silent) {
    if (loading) return;
    loading = true;
    try { await loadInner(silent); } finally { loading = false; }
  }

  async function loadInner(silent) {
    if (!isAdmin()) {
      stopAuto();
      statusBox.textContent = "Seuls les administrateurs peuvent visualiser les historiques.";
      if (toolsBox) toolsBox.style.display = "none";
      listBox.textContent = "";
      return;
    }
    if (toolsBox) toolsBox.style.display = "";
    if (!silent) {
      statusBox.textContent = "Chargement de l’historique…";
      listBox.textContent = "";
    }
    var sb = window.__sb;
    if (!sb) { statusBox.textContent = "Connexion AfriFlow indisponible pour le moment."; return; }
    try {
      var session = (await sb.auth.getSession()).data.session;
      if (!session) {
        statusBox.textContent = "Connectez-vous à AfriFlow pour voir l’historique des connexions.";
        return;
      }
      var selfId = session.user.id;
      var res = await Promise.race([
        sb.rpc("af_connection_history"),
        new Promise(function (_, reject) {
          setTimeout(function () { reject(new Error("timeout")); }, 12000);
        })
      ]);
      if (!res.error && Array.isArray(res.data)) {
        rows = group(res.data, {}, selfId);
      } else if (window.USER_ROLE === "admin") {
        /* Repli admin : RPC existante des signaux de démarrage. */
        var builds = await sb.rpc("af_admin_builds");
        if (builds.error || !Array.isArray(builds.data)) throw new Error("builds");
        var names = {};
        var dir = await sb.from("afriflow_member_directory")
          .select("user_id,display_name,first_name,last_name").limit(1000);
        (dir.data || []).forEach(function (d) {
          names[d.user_id] = d.display_name ||
            [d.first_name, d.last_name].filter(Boolean).join(" ");
        });
        rows = group(builds.data, names, selfId);
      } else {
        statusBox.textContent =
          "Historique réservé aux membres approuvés. Si vous l’êtes, réessayez après un rechargement.";
        return;
      }
      statusBox.textContent = rows.length
        ? rows.length + (rows.length > 1 ? " personnes déjà connectées" : " personne déjà connectée") +
          " · signaux des 90 derniers jours · actualisé automatiquement"
        : "";
      render();
    } catch (e) {
      statusBox.textContent = "Historique indisponible pour le moment. Réessayez dans un instant.";
    }
  }

  function buildDialog() {
    var style = el("style"); style.textContent = CSS;
    document.head.appendChild(style);
    dialog = el("dialog"); dialog.id = "afEyeDialog";
    dialog.setAttribute("aria-label", "Historique des connexions");
    var head = el("div", "af-eye-head");
    head.appendChild(el("h2", null, "Historique des connexions"));
    var close = el("button", "af-eye-close", "×");
    close.type = "button"; close.setAttribute("aria-label", "Fermer");
    close.addEventListener("click", function () { try { dialog.close(); } catch (e) { dialog.removeAttribute("open"); } resumeBlink(); });
    head.appendChild(close);
    dialog.appendChild(head);
    statusBox = el("div", "af-eye-sub", "");
    dialog.appendChild(statusBox);
    var tools = el("div", "af-eye-tools"); toolsBox = tools;
    searchBox = el("input");
    searchBox.type = "search"; searchBox.placeholder = "Rechercher un nom";
    searchBox.setAttribute("aria-label", "Rechercher un nom");
    searchBox.addEventListener("input", render);
    var refresh = el("button", null, "Actualiser");
    refresh.type = "button";
    refresh.addEventListener("click", load);
    tools.appendChild(searchBox); tools.appendChild(refresh);
    dialog.appendChild(tools);
    listBox = el("div", "af-eye-list");
    dialog.appendChild(listBox);
    dialog.addEventListener("click", function (e) {
      if (e.target === dialog) { try { dialog.close(); } catch (err) { dialog.removeAttribute("open"); } resumeBlink(); }
    });
    dialog.addEventListener("close", function () { stopAuto(); resumeBlink(); });
    document.body.appendChild(dialog);
  }

  function mount() {
    var tools = document.querySelector("#view-home .af-home-tools");
    if (!tools || document.getElementById("afEyeBtn")) return !!tools;
    if (!dialog) buildDialog();
    var btn = el("button");
    btn.id = "afEyeBtn"; btn.type = "button";
    btn.setAttribute("aria-label", "Historique des connexions");
    btn.title = "Historique des connexions";
    /* Dessin d'Ayikoe : ouvert amande+iris+3 cils haut vers le haut,
       fermé courbure vers le bas + 3 cils vers le bas. */
    btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<g class="af-eye-open">' +
      '<path class="af-eye-stroke" d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/>' +
      '<circle class="af-eye-iris" cx="12" cy="12" r="3.2"/>' +
      '<path class="af-eye-stroke" d="M7.8 7.1L6.9 4.5M12 5.5V2.8M16.2 7.1L17.1 4.5"/>' +
      '</g>' +
      '<g class="af-eye-shut">' +
      '<path class="af-eye-stroke" d="M2.5 9.5Q12 17.5 21.5 9.5"/>' +
      '<path class="af-eye-stroke" d="M7.4 13.1L6.5 15.7M12 13.6V16.3M16.6 13.1L17.5 15.7"/>' +
      '</g></svg>';
    btn.addEventListener("click", function () {
      if (!isAdmin()) {
        /* Non-admin : l'œil se ferme définitivement pour lui
           (courbure vers le bas + 3 cils vers le bas), le message
           sort, et il ne se rouvrira plus, même après la croix
           ou un rechargement. */
        closeEyeForever();
      } else {
        /* Admin : clignement au clic, puis historique. */
        btn.classList.remove("af-eye-closed");
        btn.classList.remove("af-eye-blinking");
        void btn.offsetWidth;
        btn.classList.add("af-eye-blinking");
        setTimeout(function () { btn.classList.remove("af-eye-blinking"); }, 480);
      }
      if (!dialog) buildDialog();
      try {
        if (!dialog.open && typeof dialog.showModal === "function") dialog.showModal();
        else if (!dialog.open) dialog.setAttribute("open", "");
      } catch (e) {
        dialog.setAttribute("open", "");
      }
      load();
      startAuto();
    });
    tools.appendChild(btn);
    eyeBtn = btn;
    applyEyeState();
    setInterval(applyEyeState, 1000);
    return true;
  }

  if (!mount()) {
    var tries = 0;
    var iv = setInterval(function () {
      if (mount() || ++tries > 40) clearInterval(iv);
    }, 500);
  }
})();
