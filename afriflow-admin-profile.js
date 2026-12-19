/* AfriFlow — profil administrateur validé par Ayikoe (aperçu du 2026-12-19).
   Réservé aux administrateurs : tout est gardé par
   window.USER_ROLE === "admin", la même garde que le reste du site.
   Un non-admin ne voit aucun changement. Réversible : retirer ce fichier,
   afriflow-admin-profile.css et leurs deux lignes dans index.html.
   Aucun émoji : icônes SVG modernes uniques (style WhatsApp/iOS), y compris
   le masquage des émojis hérités du menu/profil pour l'administrateur.
   Aucun chiffre inventé : parts du registre Dropbox (37 parts,
   30 000 FCFA/part) ; seul Ayikoe (12 parts) est reconnu nommément. */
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
  /* Icônes modernes uniques, outline fin style iOS. Aucune répétition
     dans le menu ni dans le profil. */
  var P = function (d) { return '<path d="' + d + '"/>'; };
  var ICONS = {
    home: P("M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10"),
    compass: '<circle cx="12" cy="12" r="9"/>' + P("M15.5 8.5l-2 5-5 2 2-5z"),
    documents: P("M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"),
    docs: P("M4 4a2 2 0 0 1 2-2h4l4 4v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM14 2v4h4"),
    treasury: P("M3 7a2 2 0 0 1 2-2h14v3M3 7v10a2 2 0 0 0 2 2h16a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1H5a2 2 0 0 1-2-2zM16.5 14h.01"),
    censeur: P("M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6zM9 12l2 2 4-4"),
    direction: P("M4 8h16v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM9 8V6a3 3 0 0 1 3-3h0a3 3 0 0 1 3 3v2M4 13h16"),
    admin: P("M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M16 9h4v12M2 21h20M8 7h2m-2 4h2m-2 4h2"),
    presences: P("M5 5h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM4 10h16M8 3v4m8-4v4m-7 8l2 2 4-4"),
    partners: '<circle cx="12" cy="12" r="9"/>' + P("M3 12h18M12 3c2.5 2.6 3.8 5.7 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.7-3.8-9S9.5 5.6 12 3z"),
    marketing: P("M3 11v3l4 1 2 5h2l-2-5 9 4V5L7 10H3zM18.5 8a4.5 4.5 0 0 1 0 7"),
    market: P("M5 8h14l-1.5 12a1 1 0 0 1-1 .9h-9A1 1 0 0 1 6.5 20zM8.5 11V6a3.5 3.5 0 0 1 7 0v5"),
    messages: P("M21 12a8 8 0 0 1-8 8H4l2-3a8 8 0 1 1 15-5z"),
    profile: '<circle cx="12" cy="8" r="4"/>' + P("M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"),
    add: P("M12 5v14M5 12h14"),
    pencil: P("M17 3l4 4L8 20l-5 1 1-5zM14.5 5.5l4 4"),
    close: P("M6 6l12 12M18 6L6 18"),
    hand: P("M9 11.5V6a1.6 1.6 0 0 1 3.2 0v4.5V4.8a1.6 1.6 0 0 1 3.2 0V10V5.6a1.6 1.6 0 0 1 3.2 0v6.4c0 5-3 8.5-7.6 8.5S5 17.6 3.6 13.4L2.2 9.6c-.4-1.2 1.1-2 2-1.1L6 10.2V6.4a1.6 1.6 0 0 1 3 0"),
    qr: P("M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h3v3h-3zM20 17v3h-3M17 20h.01M7 7h.01M17 7h.01M7 17h.01"),
    bars: P("M4 20V10M10 20V4M16 20v-8M22 20H2"),
    pie: P("M12 3v9h9M20.5 15A9 9 0 1 1 9 3.5"),
    coin: '<circle cx="12" cy="12" r="9"/>' + P("M15 9.5c-.6-1-1.7-1.5-3-1.5-1.9 0-3.2 1.2-3.2 2.7 0 3.9 6.6 2.1 6.6 5 0 1.5-1.4 2.7-3.4 2.7-1.4 0-2.6-.6-3.2-1.7M12 5.5v13"),
    ballot: P("M5 11h14v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1zM9 11V5h6v6M9.5 16l2 2 3.5-3.5"),
    report: P("M6 2h8l4 4v16H6zM14 2v4h4M9 17v-4m3.5 4V9M16 17v-6"),
    sun: '<circle cx="12" cy="12" r="4"/>' + P("M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"),
    moon: P("M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z"),
    auto: '<circle cx="12" cy="12" r="9"/>' + P("M12 3v18a9 9 0 0 0 0-18z"),
    layers: P("M12 3l9 5-9 5-9-5zM3 13l9 5 9-5"),
    flag: P("M5 21V4m0 1h11l-2.5 3.5L16 12H5"),
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>',
    archive: P("M3 4h18v5H3zM5 9v11h14V9M10 13h4"),
    curve: P("M3 20h18M4 16c4-1 5-9 9-9 3 0 4 4 7 4"),
    badge: '<circle cx="12" cy="10" r="6"/>' + P("M9.5 10l2 2 3.5-3.5M8.5 15L7 21l5-2.5L17 21l-1.5-6")
  };
  var FALLBACK = ["layers", "flag", "target", "archive", "curve", "badge", "compass"];
  function icon(id, size) {
    var inner = ICONS[id] || ICONS.layers, s = size || 19;
    return '<span class="afv-ic" aria-hidden="true"><svg width="' + s + '" height="' + s +
      '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" ' +
      'stroke-linecap="round" stroke-linejoin="round">' + inner + "</svg></span>";
  }
  /* Masque les émojis/symboles hérités sans changer textContent
     (le renommage d'onglets du site compare le texte brut). */
  var EMOJI_RE = /([\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}]+)/gu;
  function hideEmojis(root) {
    if (!root) return;
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        if (!n.nodeValue || !/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}]/u.test(n.nodeValue))
          return NodeFilter.FILTER_REJECT;
        var p = n.parentElement;
        if (!p || p.closest(".afv-emoji,script,style,textarea,input")) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    }), nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(function (n) {
      var frag = document.createDocumentFragment(), last = 0, m;
      EMOJI_RE.lastIndex = 0;
      while ((m = EMOJI_RE.exec(n.nodeValue))) {
        if (m.index > last) frag.appendChild(document.createTextNode(n.nodeValue.slice(last, m.index)));
        var s = document.createElement("span");
        s.className = "afv-emoji"; s.setAttribute("aria-hidden", "true"); s.textContent = m[0];
        frag.appendChild(s); last = m.index + m[0].length;
      }
      if (last < n.nodeValue.length) frag.appendChild(document.createTextNode(n.nodeValue.slice(last)));
      n.parentNode.replaceChild(frag, n);
    });
  }
  function labelIcon(b, idx) {
    var id = b.dataset.id || "";
    if (ICONS[id]) return id;
    var t = b.textContent.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    if (/document/.test(t)) return "documents";
    if (/censeur/.test(t)) return "censeur";
    if (/marketing/.test(t)) return "marketing";
    if (/presence/.test(t)) return "presences";
    if (/tresorerie/.test(t)) return "treasury";
    if (/direction/.test(t)) return "direction";
    if (/admin/.test(t)) return "admin";
    if (/partenaire/.test(t)) return "partners";
    if (/messag/.test(t)) return "messages";
    if (/market/.test(t)) return "market";
    if (/accueil/.test(t)) return "compass";
    return FALLBACK[idx % FALLBACK.length];
  }
  var ORDER = { documents: 1, docs: 1, treasury: 2, tresorerie: 2, censeur: 3,
    direction: 4, admin: 5, presences: 6, partners: 7, marketing: 8,
    messages: 9, home: 10, market: 90 };
  function decorateNav() {
    var side = document.getElementById("side");
    hideEmojis(side);
    document.querySelectorAll("#navList .nv").forEach(function (b, idx) {
      var row = b.closest(".nvr");
      if (row) row.style.order = ORDER[labelIcon(b, idx)] || 50;
      if (b.dataset.id === "market") return; // rotateur d'origine conservé
      if (!b.querySelector(":scope > .afv-ic"))
        b.insertAdjacentHTML("afterbegin", icon(labelIcon(b, idx)));
    });
    /* Crayons de renommage et croix de suppression : icônes, discrètes. */
    document.querySelectorAll("#navList [data-fdr-ren]").forEach(function (b) {
      if (!b.querySelector(".afv-ic")) b.innerHTML = icon("pencil", 15);
    });
    document.querySelectorAll("#navList [data-del]").forEach(function (b) {
      if (!b.querySelector(".afv-ic")) b.innerHTML = icon("close", 15);
    });
    var add = document.getElementById("addNav");
    if (add && !add.querySelector(".afv-ic"))
      add.innerHTML = icon("add", 18) + "<span>Ajouter un élément</span>";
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
  function avatarHTML(cls) {
    var img = document.querySelector("#sideAvatar img");
    if (img && img.src) return '<img class="' + cls + '" src="' + esc(img.src) + '" alt="">';
    var initials = memberName().split(/\s+/).map(function (w) { return w[0]; })
      .join("").slice(0, 2).toUpperCase();
    return '<span class="' + cls + ' afv-initials" aria-hidden="true">' + esc(initials) + "</span>";
  }
  function cardFront(mini) {
    var mine = isAyikoe();
    return '<div class="afv-card-top"><img class="afv-card-logo" src="logo.svg" alt="AfriFlow">' +
      '<span class="afv-approved">Approuvé</span></div>' +
      '<div class="afv-card-mid">' + avatarHTML("afv-card-avatar") +
      '<div class="afv-card-id"><h4>' + esc(memberName()) + '</h4>' +
      '<span class="afv-badge">Administrateur</span>' +
      (mine ? '<p><strong>12 parts</strong> · 32,4 % du capital</p>'
            : "<p>Participation en cours de formalisation</p>") +
      "</div></div>" +
      '<div class="afv-card-band">Du terroire africain vers le monde</div>' +
      (mini ? "" : '<span class="afv-hand" aria-hidden="true">' + icon("hand", 26) + "</span>");
  }
  function tile(iconId, label, value, note, dark) {
    return '<div class="afv-tile' + (dark ? " dark" : "") + '">' +
      '<span class="afv-tile-head">' + icon(iconId, 18) + "<small>" + label + "</small></span>" +
      "<b>" + value + "</b><small>" + note + "</small></div>";
  }
  function participationHTML() {
    var mine = isAyikoe();
    var tiles = mine
      ? tile("bars", "Mes parts", "12 parts", "360 000 FCFA souscrits", true) +
        tile("pie", "Part du capital", "32,4 %", "12 sur 37 parts au registre")
      : tile("bars", "Mes parts", "En cours de formalisation",
             "Le nombre de parts sera affiché dès son enregistrement officiel.", true);
    tiles +=
      tile("coin", "Dividendes", "En cours de formalisation", "Aucun dividende n’a encore été décidé ni versé.") +
      tile("ballot", "Assemblées et votes", "En cours de formalisation", "Les convocations et votes apparaîtront ici.") +
      tile("report", "Rapports", "En cours de formalisation", "Les rapports publiés apparaîtront ici.");
    return '<section class="profile-card afv-participation" id="afvParticipation">' +
      "<h3>Ma participation AfriFlow</h3>" +
      '<div class="afv-flip" id="afvFlip" role="button" tabindex="0" aria-label="Carte de membre, toucher pour retourner">' +
      '<div class="afv-flip-inner">' +
      '<div class="afv-face front">' + cardFront(false) + "</div>" +
      '<div class="afv-face back"><div class="afv-card-top"><img class="afv-card-logo" src="logo.svg" alt="AfriFlow">' +
      '<span class="afv-approved">Approuvé</span></div>' +
      '<div class="afv-back-mid"><span class="afv-qr">' + icon("qr", 64) + "</span>" +
      "<p><strong>" + esc(memberName()) + "</strong><br>Carte de membre AfriFlow</p>" +
      "<p><small>Votre attestation officielle avec QR code se trouve plus bas dans ce profil. " +
      "Cette carte ne constitue pas un titre de propriété.</small></p></div>" +
      '<div class="afv-card-band">Du terroire africain vers le monde</div></div>' +
      "</div></div>" +
      '<div class="afv-tiles">' + tiles + "</div>" +
      '<div class="afv-theme-row"><span class="afv-theme-label">Apparence</span>' +
      '<div class="afv-theme" role="group" aria-label="Thème jour nuit">' +
      '<button type="button" data-afv-theme="light">' + icon("sun", 16) + "Jour</button>" +
      '<button type="button" data-afv-theme="dark">' + icon("moon", 16) + "Nuit</button>" +
      '<button type="button" data-afv-theme="auto">' + icon("auto", 16) + "Auto</button></div></div>" +
      '<p class="profile-note">Auto : verre vert nuit de 19h à 7h, le fond village reste inchangé.</p></section>';
  }
  function injectProfile() {
    hideEmojis(document.getElementById("profilePanel"));
    var main = document.getElementById("profileMain");
    if (!main || document.getElementById("afvParticipation")) return;
    if (!main.querySelector(".profile-grid")) return; // attendre le vrai profil
    var tabs = main.querySelector(".profile-tabs");
    if (tabs) tabs.insertAdjacentHTML("afterend", participationHTML());
    else main.insertAdjacentHTML("afterbegin", participationHTML());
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
      '<div class="afv-promo-slide on"><div class="afv-mini-card">' + cardFront(true) + "</div></div>" +
      '<div class="afv-promo-slide afv-promo-mango">' + icon("market", 30) +
      "<div><strong>Mangue séchée</strong><br><small>Le produit disponible sur la Marketplace</small></div></div>" +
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
  var active = false, observer = null;
  function activate() {
    if (active || !isAdmin()) return;
    active = true;
    document.body.classList.add("af-admin-v2");
    applyTheme(); decorateNav(); injectSidePromo(); upgradeLogo(); injectProfile();
    observer = new MutationObserver(function () {
      if (!isAdmin()) return;
      decorateNav(); injectProfile();
    });
    observer.observe(document.body, { childList: true, subtree: true });
    setInterval(applyTheme, 60000);
  }
  function deactivate() {
    if (!active) return;
    active = false;
    if (observer) observer.disconnect();
    document.body.classList.remove("af-admin-v2", "afv-night");
    var p = document.getElementById("afvParticipation"); if (p) p.remove();
    var s = document.getElementById("afvSidePromo"); if (s) s.remove();
    document.querySelectorAll("#navList .afv-ic").forEach(function (i) { i.remove(); });
  }
  setInterval(function () { isAdmin() ? activate() : deactivate(); }, 800);
  activate();
})();
