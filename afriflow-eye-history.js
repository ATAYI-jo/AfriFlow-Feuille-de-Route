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
    "#afEyeBtn{--af-eye-lid:#e9f6e6;width:44px;height:44px;min-width:44px;border-radius:50%;border:1.5px solid rgba(11,36,23,.55);",
    "background:#f2faef!important;color:#0b2417!important;display:inline-flex;align-items:center;justify-content:center;",
    "cursor:pointer;touch-action:manipulation;padding:0;",
    "pointer-events:auto;position:relative;z-index:5;-webkit-tap-highlight-color:transparent;box-shadow:0 4px 16px rgba(16,37,28,.28)}",
    "html[data-theme='dark'] #afEyeBtn,body.afv-night #afEyeBtn{--af-eye-lid:#123626;background:#0d2b1e!important;color:#fff!important;border-color:rgba(255,255,255,.55)}",
    "#afEyeBtn svg{width:28px;height:28px;pointer-events:none;overflow:visible;color:inherit}",
    "#afEyeBtn svg .af-eye-stroke{stroke:currentColor;fill:none;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}",
    "#afEyeBtn svg .af-eye-iris{stroke:currentColor;fill:currentColor;fill-opacity:.18;stroke-width:1.9}",
    "#afEyeBtn svg .af-eye-pupil{fill:currentColor;stroke:none}",
    /* Paupière + cils : la paupière descend et couvre l'œil vers le bas,
       cils attachés à son bord, pointant vers le bas. Ouvert : paupière
       relevée hors de l'œil. Fermé (non-admin ou clignement) : paupière
       baissée, courbe fermée et cils bien lisibles, pas un simple trait. */
    /* Ouvert : paupière relevée mais cils du haut bien visibles, pendant
       au-dessus de l'œil. Clignement/fermé : tout descend couvrir l'œil. */
    ".af-eye-lid{transform:translateY(-11px);animation:afEyeBlink 4.8s ease-in-out infinite}",
    ".af-eye-lid-fill{fill:var(--af-eye-lid);stroke:none}",
    "#afEyeBtn svg .af-eye-lashes{stroke:currentColor;fill:none;stroke-width:2.5;stroke-linecap:round}",
    "#afEyeBtn svg .af-eye-lid-edge{stroke:currentColor;fill:none;stroke-width:2.4;stroke-linecap:round}",
    "@keyframes afEyeBlink{0%,90%,100%{transform:translateY(-11px)}94%{transform:translateY(0)}97%{transform:translateY(-11px)}}",
    "#afEyeBtn.af-eye-blinking .af-eye-lid{animation:afEyeBlinkOnce .42s ease-in-out}",
    "@keyframes afEyeBlinkOnce{0%,100%{transform:translateY(-11px)}45%,60%{transform:translateY(0)}}",
    "#afEyeBtn.af-eye-closed .af-eye-lid{animation:none;transform:translateY(0)}",
    "@media (prefers-reduced-motion:reduce){.af-eye-lid,#afEyeBtn.af-eye-blinking .af-eye-lid{animation:none}#afEyeBtn.af-eye-closed .af-eye-lid{transform:translateY(0)}}",
    "#afEyeBtn:focus-visible{outline:3px solid #f7a102;outline-offset:2px}",
    "#afEyeDialog{border:0;border-radius:22px;padding:0;width:min(560px,calc(100vw - 24px));max-height:min(82dvh,760px);",
    "background:#f4fbf2;color:#10251c;box-shadow:0 24px 70px rgba(0,0,0,.45)}",
    "#afEyeDialog[open]{display:block;position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);margin:0;height:fit-content;z-index:100001}",
    "#afEyeDialog::backdrop{background:rgba(4,26,17,.55);backdrop-filter:blur(3px)}",
    "html[data-theme='dark'] #afEyeDialog,body.afv-night #afEyeDialog{background:#0d2b1e;color:#f2fff5}",
    ".af-eye-head{display:flex;align-items:center;gap:10px;padding:16px 18px 10px}",
    ".af-eye-head h2{font-size:19px;margin:0;flex:1;line-height:1.25}",
    ".af-eye-close{width:44px;height:44px;border-radius:50%;border:0;background:rgba(32,110,31,.14);color:inherit;font-size:22px;cursor:pointer}",
    ".af-eye-sub{padding:0 18px 10px;font-size:13px;opacity:.82;line-height:1.45}",
    ".af-eye-tools{display:flex;gap:8px;padding:0 18px 12px}",
    ".af-eye-tools input{flex:1;min-height:44px;border-radius:12px;border:1px solid rgba(32,110,31,.35);padding:0 12px;font-size:15px;background:transparent;color:inherit}",
    ".af-eye-tools button{min-height:44px;border-radius:12px;border:0;padding:0 14px;background:#206e1f;color:#fff;font-weight:700;cursor:pointer}",
    ".af-eye-list{overflow:auto;padding:0 12px 16px;max-height:calc(82dvh - 190px)}",
    ".af-eye-row{display:flex;gap:12px;align-items:center;padding:11px 8px;border-top:1px solid rgba(32,110,31,.16)}",
    ".af-eye-ava{width:42px;height:42px;min-width:42px;border-radius:50%;background:#206e1f;color:#fff;",
    "display:flex;align-items:center;justify-content:center;font-weight:800;font-size:15px}",
    ".af-eye-main{flex:1;min-width:0}.af-eye-name{font-weight:750;overflow-wrap:anywhere}",
    ".af-eye-meta{font-size:13px;opacity:.8;line-height:1.4;overflow-wrap:anywhere}",
    ".af-eye-badge{font-size:11px;font-weight:800;border-radius:999px;padding:4px 8px;background:#e7f6df;color:#175c18;white-space:nowrap}",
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
  function applyEyeState() {
    if (!eyeBtn) return;
    /* Animation identique pour tout le monde : admin et non-admin
       clignent pareil. L'œil ne se ferme que si un non-admin clique
       (voir le clic), le temps du message. */
    eyeBtn.setAttribute("aria-label", isAdmin()
      ? "Historique des connexions"
      : "Historique des connexions réservé aux administrateurs");
  }
  function resumeBlink() {
    if (eyeBtn) eyeBtn.classList.remove("af-eye-closed");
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

  async function load() {
    if (!isAdmin()) {
      statusBox.textContent = "Seuls les administrateurs peuvent visualiser les historiques.";
      if (toolsBox) toolsBox.style.display = "none";
      listBox.textContent = "";
      return;
    }
    if (toolsBox) toolsBox.style.display = "";
    statusBox.textContent = "Chargement de l’historique…";
    listBox.textContent = "";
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
          " · signaux des 90 derniers jours"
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
    dialog.addEventListener("close", resumeBlink);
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
    /* Œil ouvert : amande + iris. Paupière (groupe .af-eye-lid, découpée
       par l'amande) : surface qui descend couvrir l'œil, bord courbé
       vers le bas et 5 cils pointant vers le bas, attachés au bord. */
    btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<defs><clipPath id="afEyeClip"><path d="M1.8 12C6 5 18 5 22.2 12C18 19 6 19 1.8 12Z"/></clipPath></defs>' +
      '<path class="af-eye-stroke" d="M1.8 12C6 5 18 5 22.2 12C18 19 6 19 1.8 12Z"/>' +
      '<circle class="af-eye-iris" cx="12" cy="12" r="3.4"/>' +
      '<circle class="af-eye-pupil" cx="12" cy="12" r="1.35"/>' +
      /* Seule la surface de la paupière est découpée par l'amande ;
         bord et cils restent libres pour se sentir, même œil ouvert. */
      '<g class="af-eye-lid">' +
      '<path class="af-eye-lid-fill" clip-path="url(#afEyeClip)" d="M0 0H24V8.2Q12 17.2 0 8.2Z"/>' +
      /* Œil fermé courbé vers le bas, cils courbés vers le bas */
      '<path class="af-eye-lid-edge" d="M1.8 9Q12 17.6 22.2 9"/>' +
      '<path class="af-eye-lashes" d="M4.2 10.7Q2.9 13 2.4 15.2M6.8 12.3Q5.7 15 5.2 17.2M9.4 13.4Q8.7 16.2 8.5 18.4M12 13.9Q12 16.8 12 19.2M14.6 13.4Q15.3 16.2 15.5 18.4M17.2 12.3Q18.3 15 18.8 17.2M19.8 10.7Q21.1 13 21.6 15.2"/>' +
      '</g></svg>';
    btn.addEventListener("click", function () {
      if (!isAdmin()) {
        /* Non-admin : l'animation s'arrête pour lui, l'œil se ferme
           (paupière + cils du haut courbés vers le bas) et le message
           sort. À la fermeture du message, le clignement reprend. */
        btn.classList.remove("af-eye-blinking");
        btn.classList.add("af-eye-closed");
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
