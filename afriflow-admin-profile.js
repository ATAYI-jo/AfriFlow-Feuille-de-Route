/* AfriFlow — profil administrateur validé par Ayikoe (aperçu du 2026-12-19).
   Déployé pour les administrateurs uniquement : tout est gardé par
   window.USER_ROLE === "admin", la même garde que le reste du site.
   Un non-admin ne voit aucun changement. Réversible : retirer ce fichier,
   afriflow-admin-profile.css et leurs deux lignes dans index.html.
   Aucun chiffre inventé : les parts affichées viennent du registre
   Dropbox (10 actionnaires, 37 parts, 30 000 FCFA/part) ; seul le compte
   d'Ayikoe (12 parts) est reconnu nommément, sinon « en cours de
   formalisation ». */
(function () {
  "use strict";
  var THEME_KEY = "afriflow_admin_theme_v1"; // auto | light | dark
  function isAdmin() { return window.USER_ROLE === "admin"; }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>\"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function themePref() {
    try { return localStorage.getItem(THEME_KEY) || "auto"; } catch (e) { return "auto"; }
  }
  function applyTheme() {
    var pref = themePref(), h = new Date().getHours();
    var night = pref === "dark" || (pref === "auto" && (h >= 19 || h < 7));
    document.body.classList.toggle("afv-night", night);
    document.querySelectorAll(".afv-theme button").forEach(function (b) {
      b.classList.toggle("on", b.dataset.afvTheme === pref);
    });
  }
  /* Icônes modernes uniques par entrée de menu (outline, style iOS). */
  var ICONS = {
    home: "M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10",
    docs: "M4 4a2 2 0 0 1 2-2h4l4 4v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM14 2v4h4",
    documents: "M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
    tresorerie: "M3 7a2 2 0 0 1 2-2h14v3M3 7v10a2 2 0 0 0 2 2h16a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1H5a2 2 0 0 1-2-2zM16 14h.01",
    treasury: "M3 7a2 2 0 0 1 2-2h14v3M3 7v10a2 2 0 0 0 2 2h16a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1H5a2 2 0 0 1-2-2zM16 14h.01",
    censeur: "M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6zM9 12l2 2 4-4",
    direction: "M4 8h16v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM9 8V6a3 3 0 0 1 3-3h0a3 3 0 0 1 3 3v2",
    admin: "M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M16 9h4v12M2 21h20M8 7h2m-2 4h2m-2 4h2",
    presences: "M5 5h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM4 10h16M8 3v4m8-4v4m-7 8l2 2 4-4",
    partners: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c2.5 2.6 3.8 5.7 3.8 9S14.5 18.4 12 21c-2.5-2.6-3.8-5.7-3.8-9S9.5 5.6 12 3z",
    marketing: "M3 11v3l4 1 2 5h2l-2-5 9 4V5L7 10H3zM18 8a4 4 0 0 1 0 7",
    market: "M5 8h14l-1.5 12a1 1 0 0 1-1 .9h-9A1 1 0 0 1 6.5 20zM8.5 11V6a3.5 3.5 0 0 1 7 0v5",
    messages: "M21 12a8 8 0 0 1-8 8H4l2-3a8 8 0 1 1 15-5z"
  };
  function icon(id) {
    var d = ICONS[id] || "M12 5v14M5 12h14";
    return '<span class="afv-ic" aria-hidden="true"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="' + d + '"/></svg></span>';
  }
  function decorateNav() {
    document.querySelectorAll("#navList .nv").forEach(function (b) {
      if (b.querySelector(".afv-ic")) return;
      b.insertAdjacentHTML("afterbegin", icon(b.dataset.id || ""));
    });
  }
  function memberName() {
    var g = document.getElementById("sideGreeting");
    var name = String(window.USER_NAME || "").trim();
    if (!name && g) name = g.textContent.replace(/^Hey\s*/i, "").trim();
    return name || "Membre AfriFlow";
  }
  function isAyikoe() {
    var s = (memberName() + " " + String(window.loggedUserEmail || ""))
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    return s.indexOf("ayikoe") >= 0 || s.indexOf("atayi") >= 0;
  }
  function participationHTML() {
    var name = esc(memberName()), mine = isAyikoe();
    var parts = mine
      ? '<div class="afv-tile"><small>Mes parts</small><b>12 parts</b><small>360 000 FCFA souscrits</small></div>' +
        '<div class="afv-tile"><small>Part du capital</small><b>32,4 %</b><small>12 sur 37 parts au registre</small></div>'
      : '<div class="afv-tile"><small>Mes parts</small><b>En cours de formalisation</b><small>Le nombre de parts sera affiché dès son enregistrement officiel.</small></div>';
    return '<section class="profile-card afv-participation" id="afvParticipation">' +
      '<h3>Ma participation AfriFlow</h3>' +
      '<div class="afv-flip" id="afvFlip" role="button" tabindex="0" aria-label="Carte de membre, toucher pour retourner">' +
      '<div class="afv-flip-inner">' +
      '<div class="afv-face front"><img class="afv-card-logo" src="logo.svg" alt="AfriFlow">' +
      '<h4>' + name + '</h4><span class="afv-badge">Administrateur</span>' +
      (mine ? '<p><strong>12 parts</strong> · 32,4 % du capital</p>' : '<p>Participation en cours de formalisation</p>') +
      '<p><small>Du terroire africain vers le monde</small></p><span class="afv-hand" aria-hidden="true">👆</span></div>' +
      '<div class="afv-face back"><img class="afv-card-logo" src="logo.svg" alt="AfriFlow">' +
      '<p><strong>' + name + '</strong><br>Carte de membre AfriFlow</p>' +
      '<p><small>Votre attestation officielle avec QR code se trouve plus bas dans ce profil (« Mon attestation AfriFlow »). Cette carte ne constitue pas un titre de propriété.</small></p></div>' +
      '</div></div>' +
      '<div class="afv-tiles">' + parts +
      '<div class="afv-tile"><small>Dividendes</small><b>En cours de formalisation</b><small>Aucun dividende n’a encore été décidé ni versé.</small></div>' +
      '<div class="afv-tile"><small>Assemblées et votes</small><b>En cours de formalisation</b><small>Les convocations et votes apparaîtront ici.</small></div>' +
      '<div class="afv-tile"><small>Rapports</small><b>En cours de formalisation</b><small>Les rapports publiés apparaîtront ici.</small></div></div>' +
      '<div class="afv-theme" role="group" aria-label="Thème jour nuit">' +
      '<button type="button" data-afv-theme="light">Jour</button>' +
      '<button type="button" data-afv-theme="dark">Nuit</button>' +
      '<button type="button" data-afv-theme="auto">Auto</button></div>' +
      '<p class="profile-note">Auto : verre vert nuit de 19h à 7h, le fond village reste inchangé.</p></section>';
  }
  function injectProfile() {
    var main = document.getElementById("profileMain");
    if (!main || document.getElementById("afvParticipation")) return;
    if (!main.querySelector(".profile-grid")) return; // attendre le vrai profil
    main.insertAdjacentHTML("afterbegin", participationHTML());
    var flip = document.getElementById("afvFlip");
    if (flip) {
      var toggle = function () { flip.classList.toggle("flipped"); };
      flip.addEventListener("click", toggle);
      flip.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); }
      });
    }
    document.querySelectorAll(".afv-theme button").forEach(function (b) {
      b.addEventListener("click", function () {
        try { localStorage.setItem(THEME_KEY, b.dataset.afvTheme); } catch (e) {}
        applyTheme();
      });
    });
    applyTheme();
  }
  function injectSidePromo() {
    var adm = document.getElementById("admBox");
    if (!adm || document.getElementById("afvSidePromo")) return;
    var promo = document.createElement("div");
    promo.id = "afvSidePromo"; promo.className = "afv-side-promo";
    promo.setAttribute("role", "button"); promo.setAttribute("aria-label", "Ouvrir mon profil");
    promo.innerHTML =
      '<div class="afv-promo-slide on"><img class="afv-card-logo" src="logo.svg" alt="" style="height:26px">' +
      '<div><strong>' + esc(memberName()) + '</strong><br><small>Administrateur' +
      (isAyikoe() ? " · 12 parts" : "") + '</small></div></div>' +
      '<div class="afv-promo-slide afv-promo-mango"><strong>Mangue séchée</strong><br><small>Le produit disponible sur la Marketplace</small></div>' +
      '<div class="afv-promo-dots"><i class="on"></i><i></i></div>';
    adm.parentNode.insertBefore(promo, adm);
    var slides = promo.querySelectorAll(".afv-promo-slide"),
        dots = promo.querySelectorAll(".afv-promo-dots i"), i = 0;
    setInterval(function () {
      i = (i + 1) % slides.length;
      slides.forEach(function (s, k) { s.classList.toggle("on", k === i); });
      dots.forEach(function (s, k) { s.classList.toggle("on", k === i); });
    }, 4000);
    promo.addEventListener("click", function () {
      var b = document.getElementById("profileOpen"); if (b) b.click();
    });
  }
  function upgradeLogo() {
    /* Logo HD d'origine déjà dans le dépôt, animation tour + pause intégrée,
       démarrage automatique pour l'administrateur. */
    var src = document.querySelector("#afHomeLogoPlayer source");
    if (src && !src.dataset.afvHd) {
      src.dataset.afvHd = "1";
      src.srcset = "afriflow-accueil-mobile-hd.webp";
      src.media = "all";
      var img = document.querySelector("#afHomeLogoPlayer img");
      if (img) img.style.width = "min(280px,80vw)";
      var toggle = document.getElementById("afLogoMotionToggle");
      if (toggle) toggle.hidden = true;
    }
  }
  var active = false;
  function activate() {
    if (active || !isAdmin()) return;
    active = true;
    document.body.classList.add("af-admin-v2");
    applyTheme(); decorateNav(); injectSidePromo(); upgradeLogo();
    new MutationObserver(function () {
      if (!isAdmin()) return;
      decorateNav(); injectProfile();
    }).observe(document.body, { childList: true, subtree: true });
    setInterval(applyTheme, 60000);
  }
  function deactivate() {
    if (!active) return;
    active = false;
    document.body.classList.remove("af-admin-v2", "afv-night");
    var p = document.getElementById("afvParticipation"); if (p) p.remove();
    var s = document.getElementById("afvSidePromo"); if (s) s.remove();
  }
  setInterval(function () { isAdmin() ? activate() : deactivate(); }, 800);
  activate();
})();
