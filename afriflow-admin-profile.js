/* AfriFlow — présentation du profil administrateur et de la carte de membre. */
(function () {
  "use strict";
  var THEME_KEY = "afriflow_admin_theme_v1"; // auto | light | dark
  function isAdmin() { return window.USER_ROLE === "admin"; }
  /* Nouveau profil pour tous les membres : admin, actionnaire approuvé,
     collaborateur, partenaire approuvé. Les fonctions admin (registre
     complet, recherche Dropbox) restent réservées côté serveur et UI. */
  function memberMode() { return window.afriMarketSession?.access_mode || ""; }
  function isMemberProfile() {
    return !!window.loggedUserEmail && (isAdmin() ||
      ["shareholder_approved","collaborator","partner_approved"].includes(memberMode()));
  }
  function roleLabel() {
    if (isAdmin()) return "Administrateur approuvé";
    if (memberMode() === "shareholder_approved") return "Actionnaire approuvé";
    if (memberMode() === "collaborator") return "Collaborateur";
    if (memberMode() === "partner_approved") return "Partenaire approuvé";
    return "Membre AfriFlow";
  }
  function spaceLabel() {
    return (isAdmin() || memberMode() === "shareholder_approved") ? "Espace actionnaire" : "Espace membre";
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>\"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function themePref() {
    if (window.AfriAppearance) return window.AfriAppearance.choice();
    try { return localStorage.getItem(THEME_KEY) || "auto"; } catch (e) { return "auto"; }
  }
  function applyTheme() {
    if (!isMemberProfile()) return;
    window.AfriAppearance?.refresh();
    var pref = themePref(), h = new Date().getHours();
    var night = window.AfriAppearance ? window.AfriAppearance.get() === "dark" : pref === "dark" || (pref === "auto" && (h >= 19 || h < 7));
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
    chevron: P("M9 5l7 7-7 7"),
    grid: P("M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"),
    gear: P("M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12a7 7 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 0 0-2-1.2L14 3h-4l-.5 2.6a7 7 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6A7 7 0 0 0 5 12c0 .4 0 .8.1 1.2l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 2 1.2L10 21h4l.5-2.6a7 7 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z"),
    link: P("M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1.7-1.7"),
    clipboard: P("M6 4h12v17H6zM9 4a3 3 0 0 1 6 0M9 11h6M9 15h4"),
    calculator: P("M6 3h12v18H6zM9 7h6M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01"),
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
    if (b.dataset.id==="afrimail"||/messag/.test(t)) return "messages";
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
      if (b.dataset.id === "market" || b.querySelector(":scope > .af-mail-nav-mark")) return; // Workspace owns these branded icons.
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
    var greet = g ? g.textContent.replace(/^Hey\s*/i, "").trim() : "";
    var name = String(window.USER_NAME || "").trim();
    /* USER_NAME / salut valent parfois « Administrateur » : jamais un nom. */
    if (greet && greet.length > 1 && !/^(administrateur|membre)/i.test(greet)) return greet;
    if (name && !/^(administrateur|membre)/i.test(name)) return name;
    return "Membre AfriFlow";
  }
  // Account details and registry figures come only from authenticated services.
  var LIVE = { owner:"", name:"", cardRole:null, verifiedParts:null, postes:null, parts:null, totalParts:null, totalAmount:null, syncedAt:null, state:"idle" };
  var registryRun = 0, registryNext = 0, registryOwner = "";
  var cardIdentity={owner:"",name:"",role:null},cardIdentityPending=null,cardIdentityRun=0;
  function clearCardIdentity(){cardIdentityRun++;cardIdentityPending=null;cardIdentity={owner:"",name:"",role:null};}
  function syncCardIdentity(){
    var owner=portraitOwner();
    if(!owner)return Promise.resolve(false);
    if(cardIdentity.owner===owner&&cardIdentity.name)return Promise.resolve(true);
    if(cardIdentityPending?.owner===owner)return cardIdentityPending.promise;
    if(cardIdentity.owner&&cardIdentity.owner!==owner)clearCardIdentity();
    var run=++cardIdentityRun,pending={owner:owner};
    pending.promise=(async function(){
      try{
        var session=await verifiedPortraitSession();
        if(!session||session.email!==owner||run!==cardIdentityRun)return false;
        var rows=await Promise.all([
          session.client.from("afriflow_profiles").select("first_name,last_name").eq("user_id",session.id).maybeSingle(),
          Promise.resolve(session.client.from("afriflow_private_card_roles").select("primary_title,title_detail").eq("owner_id",session.id).maybeSingle()).catch(function(){return {error:true}})
        ]);
        if(run!==cardIdentityRun||portraitOwner()!==owner)return false;
        var profile=!rows[0].error&&rows[0].data,assignment=!rows[1].error&&rows[1].data;
        var name=profile?[profile.last_name,profile.first_name].filter(Boolean).join(" ").trim():"";
        cardIdentity={owner:owner,name:name,role:typeof assignment?.primary_title==="string"&&assignment.primary_title.trim()?{poste:assignment.primary_title,detail:typeof assignment.title_detail==="string"?assignment.title_detail:""}:null};
        identitySig="";refreshIdentity();return !!name;
      }catch(_){return false}
      finally{if(cardIdentityPending===pending)cardIdentityPending=null}
    })();
    cardIdentityPending=pending;return pending.promise;
  }
  function displayName() {
    return LIVE.owner && LIVE.owner === portraitOwner() && LIVE.name ? LIVE.name : cardIdentity.owner===portraitOwner()&&cardIdentity.name?cardIdentity.name:memberName();
  }
  function normName(x) {
    return String(x || "").replace(/saquadogo/gi,"saouadogo").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .toLowerCase().replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim();
  }
  function nameWords(x) {
    return new Set(normName(x).split(" ").filter(function (t) { return t.length > 2; }));
  }
  function matchLive(list) {
    if (!Array.isArray(list) || !LIVE.name || !LIVE.owner || LIVE.owner !== portraitOwner()) return null;
    var words = nameWords(LIVE.name);
    if (words.size < 2) return null;
    var candidates = list.filter(function (row) {
      var candidate = nameWords(row?.name);
      return candidate.size >= 2 && (
        Array.from(candidate).every(function (word) { return words.has(word); }) ||
        Array.from(words).every(function (word) { return candidate.has(word); })
      );
    });
    return candidates.length === 1 ? candidates[0] : null;
  }
  function memberPoste() {
    if (LIVE.owner && LIVE.owner === portraitOwner() && LIVE.cardRole) return LIVE.cardRole;
    if(cardIdentity.owner===portraitOwner()&&cardIdentity.role)return cardIdentity.role;
    var entry = matchLive(LIVE.postes);
    if (!entry || typeof entry.poste !== "string") return null;
    var bits = entry.poste.split(";").map(function (x) { return x.trim(); }).filter(Boolean);
    return bits.length ? {poste:bits[0], detail:bits.slice(1).join(" · ")} : null;
  }
  function privateStatement() {
    return LIVE.owner && LIVE.owner === portraitOwner() ? LIVE.verifiedParts : null;
  }
  function statementData(row) {
    if (!row || !Number.isSafeInteger(row.shares) || row.shares < 0 ||
        !Number.isSafeInteger(row.total_shares) || row.total_shares < 1 || row.shares > row.total_shares ||
        !Number.isSafeInteger(row.subscription_xof) || row.subscription_xof < 0 ||
        !Number.isSafeInteger(row.total_capital_xof) || row.total_capital_xof < row.subscription_xof ||
        !/^\d{4}-\d{2}-\d{2}$/.test(row.source_date)) return null;
    return {parts:row.shares,amount:row.subscription_xof,totalParts:row.total_shares,totalAmount:row.total_capital_xof,
      pct:row.shares / row.total_shares * 100, sourceDate:row.source_date};
  }

  /* Repli registre connu (état financier Dropbox, 37 parts libérées,
     1 110 000 FCFA) : aucun tiret quand la donnée est connue, même si
     la fonction registre ne répond pas. Lignes incertaines exclues. */
  var FALLBACK_TOTAL = {totalParts:37, totalAmount:1110000};
  var FALLBACK_PARTS = [
    {name:"ATAYI-AGBOBLY Ayikoé Joël", parts:12, amount:360000},
    {name:"OUEDRAOGO Samira", parts:2, amount:60000},
    {name:"OUEDRAOGO Brice", parts:2, amount:60000},
    {name:"OUEDRAOGO Adama", parts:2, amount:60000},
    {name:"SENI Yizoumi Thierry", parts:4, amount:120000},
    {name:"KABORE Anselme Hugue", parts:2, amount:60000},
    {name:"QUENUM Justine Adrienne", parts:2, amount:60000},
    {name:"OUEDRAOGO Fadel", parts:3, amount:90000}
  ];
  function fallbackParts() {
    var words = nameWords(displayName());
    if (words.size < 2) return null;
    var hit = FALLBACK_PARTS.filter(function (row) {
      var cand = nameWords(row.name);
      return Array.from(cand).every(function(w){return words.has(w);}) ||
             Array.from(words).every(function(w){return cand.has(w);});
    });
    if (hit.length !== 1) return null;
    var e = hit[0];
    return {parts:e.parts, amount:e.amount, totalParts:FALLBACK_TOTAL.totalParts,
      totalAmount:FALLBACK_TOTAL.totalAmount, pct:e.parts/FALLBACK_TOTAL.totalParts*100, fallback:true};
  }
  function myParts() {
    var e = matchLive((LIVE.parts||[]).filter(function(r){return !r.uncertain;}));
    if (!e || !Number.isSafeInteger(e.parts) || e.parts < 0 || !Number.isSafeInteger(e.amount) || e.amount < 0 ||
        !LIVE.totalParts || e.parts > LIVE.totalParts) return privateStatement() || fallbackParts();
    return {parts:e.parts, amount:e.amount,totalParts:LIVE.totalParts,totalAmount:LIVE.totalAmount,pct:e.parts / LIVE.totalParts * 100};
  }
  function capitalSummary(mine) {
    if (mine) return mine;
    return registryIsReady() ? {totalParts:LIVE.totalParts,totalAmount:LIVE.totalAmount} : FALLBACK_TOTAL;
  }
  function statementLabel(date) {
    return date ? "Copie vérifiée du registre (fichier du " + date.split("-").reverse().join("/") + ")" : "Registre privé";
  }
  function fmtFCFA(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " "); }
  function fmtPct(n) { return n.toFixed(1).replace(".", ","); }
  function registryIsReady() { return LIVE.state === "ready" && LIVE.owner === portraitOwner(); }
  function repaintRegistry() {
    identitySig = ""; refreshIdentity();
    document.querySelectorAll("#profileMain .afp3-rail-id").forEach(function (el) { el.outerHTML = railIdHTML(); });
    ["overview","parts"].forEach(function(id){
      document.querySelectorAll('#profileMain [data-afv-panel="'+id+'"]').forEach(function (el) { el.innerHTML = panelHTML(id); });
    });
  }
  function clearRegistry() {
    registryRun++; registryNext = 0; registryOwner = "";
    LIVE = { owner:"", name:"", cardRole:null, verifiedParts:null, postes:null, parts:null, totalParts:null, totalAmount:null, syncedAt:null, state:"idle" };
  }
  async function syncRegistry() {
    var email = portraitOwner();
    if (!email || !window.__sb?.functions?.invoke || !document.querySelector("#profileMain .afp3-layout")) return;
    if (registryOwner === email && Date.now() < registryNext) return;
    if (registryOwner !== email) clearRegistry();
    registryOwner = email; registryNext = Date.now() + 30000;
    var run = ++registryRun;
    LIVE.state = "loading"; LIVE.owner = email;
    try {
      var session = await verifiedPortraitSession();
      if (run !== registryRun || portraitOwner() !== email) return;
      if (!session) throw Error("Session non vérifiée");
      var results = await Promise.all([
        session.client.from("afriflow_profiles").select("first_name,last_name").eq("user_id",session.id).maybeSingle(),
        Promise.resolve(session.client.from("afriflow_private_card_roles").select("primary_title,title_detail").eq("owner_id",session.id).maybeSingle()).catch(function () { return {error:true}; }),
        Promise.resolve(session.client.from("afriflow_private_participation").select("shares,subscription_xof,total_shares,total_capital_xof,source_date").eq("owner_id",session.id).maybeSingle()).catch(function () { return {error:true}; })
      ]);
      var profile = results[0], assignment = results[1], snapshot = results[2];
      LIVE.verifiedParts = !snapshot.error ? statementData(snapshot.data) : privateStatement();
      if (run !== registryRun || portraitOwner() !== email) return;
      var p = !profile.error && profile.data;
      if (p) LIVE.name = [p.last_name,p.first_name].filter(Boolean).join(" ").trim();
      var assigned = !assignment.error && assignment.data;
      if (typeof assigned?.primary_title === "string" && assigned.primary_title.trim()) {
        LIVE.cardRole = {poste:assigned.primary_title, detail:typeof assigned.title_detail === "string" ? assigned.title_detail : ""};
      }
      repaintRegistry();
      if (!isAdmin()) throw Error("Registre complet réservé aux administrateurs");
      var result = await session.client.functions.invoke("afriflow-dropbox-admin",{body:{action:"registry"}});
      if (run !== registryRun || portraitOwner() !== email) return;
      var d = result?.data;
      if (result?.error || !d || d.error || !Array.isArray(d.postes) || !Array.isArray(d.parts) ||
          !Number.isSafeInteger(d.totalParts) || d.totalParts <= 0 ||
          !Number.isSafeInteger(d.totalAmount) || d.totalAmount < 0) throw Error("Registre indisponible");
      LIVE.postes = d.postes; LIVE.parts = d.parts;
      LIVE.totalParts = d.totalParts; LIVE.totalAmount = d.totalAmount; LIVE.syncedAt = d.syncedAt || null;
      LIVE.state = "ready"; registryNext = Date.now() + 300000;
    } catch (ignore) {
      if (run !== registryRun || portraitOwner() !== email) return;
      LIVE.state = "unavailable"; LIVE.postes = null; LIVE.parts = null;
      LIVE.totalParts = null; LIVE.totalAmount = null; LIVE.syncedAt = null;
    }
    if (run === registryRun && portraitOwner() === email) repaintRegistry();
  }

  /* Motifs pagne vivants fondus dans le verre de glace : hibiscus, oiseau,
     soleil et vagues wax, en filigrane aux bords, jamais sur les textes. */
  function motifHTML(omitHibiscus) {
    return '<svg class="afv-motif" viewBox="0 0 700 441" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
      '<g opacity=".55"><circle cx="648" cy="42" r="54" fill="#f7a102" opacity=".28"/>' +
      '<circle cx="648" cy="42" r="34" fill="#f58200" opacity=".30"/>' +
      '<circle cx="648" cy="42" r="17" fill="#ef6501" opacity=".34"/></g>' +
      '<g transform="translate(548 118)" opacity=".5" fill="#206e1f">' +
      '<path d="M0 34c22-26 52-34 82-26-14 4-24 12-30 24 12-4 24-4 34 2-18 8-34 20-44 36-4-14-16-24-32-28 8 12 10 24 6 36-8-16-20-28-36-34 10-2 18-6 20-10z"/>' +
      '<circle cx="58" cy="22" r="4" fill="#f4fff8"/></g>' +
      (omitHibiscus ? "" : '<g transform="translate(618 330)" opacity=".52">' +
      '<g fill="#e45c39"><ellipse cx="0" cy="-42" rx="24" ry="46"/><ellipse cx="40" cy="-14" rx="24" ry="46" transform="rotate(72 40 -14)"/>' +
      '<ellipse cx="25" cy="34" rx="24" ry="46" transform="rotate(144 25 34)"/><ellipse cx="-25" cy="34" rx="24" ry="46" transform="rotate(216 -25 34)"/>' +
      '<ellipse cx="-40" cy="-14" rx="24" ry="46" transform="rotate(288 -40 -14)"/></g>' +
      '<circle r="17" fill="#f8c206"/><path d="M0 0c14-20 30-32 48-38" stroke="#f7a102" stroke-width="6" fill="none" stroke-linecap="round"/>' +
      '<circle cx="50" cy="-39" r="7" fill="#f7a102"/></g>') +
      '<g transform="translate(28 356)" opacity=".42"><g fill="#68b91c">' +
      '<ellipse cx="0" cy="-26" rx="15" ry="29"/><ellipse cx="25" cy="-8" rx="15" ry="29" transform="rotate(72 25 -8)"/>' +
      '<ellipse cx="15" cy="21" rx="15" ry="29" transform="rotate(144 15 21)"/><ellipse cx="-15" cy="21" rx="15" ry="29" transform="rotate(216 -15 21)"/>' +
      '<ellipse cx="-25" cy="-8" rx="15" ry="29" transform="rotate(288 -25 -8)"/></g><circle r="11" fill="#f8c206"/></g>' +
      '<g fill="none" stroke-linecap="round" opacity=".5">' +
      '<path d="M-20 402c60-26 110 18 170-6s110 18 170-6 110 18 170-6 110 18 170-6 60 10 90 0" stroke="#277924" stroke-width="9"/>' +
      '<path d="M-20 424c60-26 110 18 170-6s110 18 170-6 110 18 170-6 110 18 170-6 60 10 90 0" stroke="#f58200" stroke-width="7"/>' +
      '</g></svg><span class="afv-frise" aria-hidden="true"></span>';
  }
  /* Photo professionnelle de la carte (v16) : zone légèrement grise,
     libellé « Charger votre photo professionnelle », clic = choisir une
     photo. Elle ne change QUE la carte de membre (recto profil +
     mini-carte du menu) : jamais l'avatar du compte, du menu, de
     l'annuaire ni de Mes infos. Aucun champ serveur dédié n'existe :
     persistance locale navigateur, clé dédiée à la carte uniquement. */
  var PHOTO_KEY = "afriflow_admin_card_photo_v1";
  var PHOTO_CUT_KEY = "afriflow_admin_card_photo_cut_v1";
  var PHOTO_SOFT_KEY = "afriflow_admin_card_photo_soft_v25";
  var PHOTO_BLEND_KEY = "afriflow_admin_card_photo_blend_v28";
  function cropSourceKey() {
    var owner = String(window.loggedUserEmail || "").trim().toLowerCase();
    return owner ? "afriflow_admin_card_crop_v1:" + encodeURIComponent(owner) : "";
  }
  function cardImageData(s) { return typeof s === "string" && /^data:image\/(png|jpe?g|webp);base64,/i.test(s); }
  function loadCropSource() {
    var key = cropSourceKey();
    if (!key) return null;
    try {
      var draft = JSON.parse(localStorage.getItem(key) || "null");
      return draft && cardImageData(draft.image) ? draft : null;
    } catch (e) { return null; }
  }
  function storeCropSource(im, state, geom, wantCut, key, savedSource, sourceCut) {
    if (!key) return;
    try {
      var data = savedSource;
      if (!data) {
        var ratio = Math.min(1, 960 / Math.max(im.naturalWidth, im.naturalHeight));
        var original = document.createElement("canvas");
        original.width = Math.max(1, Math.round(im.naturalWidth * ratio));
        original.height = Math.max(1, Math.round(im.naturalHeight * ratio));
        original.getContext("2d").drawImage(im, 0, 0, original.width, original.height);
        data = cardPhotoData(original);
      }
      localStorage.setItem(key, JSON.stringify({
        image:data, zoom:state.zoom, x:state.x / geom.fw, y:state.y / geom.fh, cut:wantCut, sourceCut:sourceCut === true
      }));
    } catch (e) { /* La photo affichée reste éditable si le quota est atteint. */ }
  }
  function cardPhotoData(canvas) {
    var next = canvas.toDataURL("image/webp", 0.9);
    return next.indexOf("data:image/webp") === 0 ? next : canvas.toDataURL("image/png");
  }
  var photoBlendState = ""; /* "", "working", "done", "fallback" */
  var customPhoto = "", customPhotoCut = false, customPhotoCutKnown = true;
  try {
    customPhoto = localStorage.getItem(PHOTO_KEY) || "";
    /* v25 : clé absente = ancienne photo d'avant le détourage (v23) :
       elle s'affichait avec le rectangle visible en haut/gauche/droite.
       On la détourera automatiquement au chargement, sans rechargement
       manuel. Clé "0" = choix explicite de ne pas détourer : respecté. */
    customPhotoCutKnown = localStorage.getItem(PHOTO_CUT_KEY) !== null;
    customPhotoCut = localStorage.getItem(PHOTO_CUT_KEY) === "1";
  } catch (e) {}
  if (!/^data:image\/(png|jpe?g|webp);base64,/i.test(customPhoto)) customPhoto = "";
  // Sync only the rendered crop, never the source draft or the directory photo.
  var portraitTable = "afriflow_private_portrait_crops";
  var sharedCrop = null, localCropPending = false, shareRun = 0, shareBusy = false;
  function portraitOwner() {
    return isMemberProfile() ? String(window.loggedUserEmail || "").trim().toLowerCase() : "";
  }
  function hasSharedCrop() {
    return !!(sharedCrop && sharedCrop.email === portraitOwner());
  }
  function activeCardPhoto() {
    return hasSharedCrop() && !localCropPending ? sharedCrop.image : customPhoto;
  }
  function activeCardCut() {
    return hasSharedCrop() && !localCropPending ? sharedCrop.cut : customPhotoCut;
  }
  function validSharePhoto(src) {
    return typeof src === "string" && src.length >= 32 && src.length <= 600000 &&
      /^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(src);
  }
  async function verifiedPortraitSession() {
    var email = portraitOwner(), client = window.__sb;
    if (!email || !client?.auth?.getUser || !client?.from) return null;
    var auth = await client.auth.getUser();
    var user = auth?.data?.user;
    if (auth?.error || !user?.id || user.is_anonymous || client !== window.__sb ||
        String(user.email || "").trim().toLowerCase() !== email || portraitOwner() !== email) return null;
    return { client:client, id:user.id, email:email };
  }
  function updatePortraitControls(message) {
    document.querySelectorAll("[data-afv-portrait-sync]").forEach(function (box) {
      var upload = box.querySelector("[data-afv-portrait-action='save']");
      var remove = box.querySelector("[data-afv-portrait-action='remove']");
      var preview = box.querySelector("img");
      var shown = box.open && /^data:image\/(webp|png|jpe?g);base64,/.test(customPhoto);
      preview.hidden = !shown;
      if (shown && preview.getAttribute("src") !== customPhoto) preview.src = customPhoto;
      if (!shown) preview.removeAttribute("src");
      upload.disabled = shareBusy || !validSharePhoto(customPhoto);
      remove.hidden = !hasSharedCrop();
      remove.disabled = shareBusy;
      if (message !== undefined || !box.querySelector("[role=status]").textContent)
        box.querySelector("[role=status]").textContent = message || (hasSharedCrop() ? "Un cadrage est déjà synchronisé." : "");
    });
  }
  function portraitSyncHTML() {
    return '<details data-afv-portrait-sync><summary>Synchroniser mon cadrage sur mes appareils</summary>' +
      '<p>Dans l’appli PC, vérifiez l’aperçu puis utilisez ce cadrage. Seule la photo recadrée est sauvegardée dans votre compte privé. L’annuaire ne change pas.</p>' +
      '<img alt="Aperçu de la photo recadrée sur cet appareil" width="72" height="78" hidden style="object-fit:contain;vertical-align:middle;margin:0 6px 6px 0">' +
      '<button type="button" data-afv-portrait-action="save" disabled>Utiliser le cadrage de cet appareil</button> ' +
      '<button type="button" data-afv-portrait-action="remove" hidden>Retirer le cadrage synchronisé</button>' +
      '<p role="status"></p></details>';
  }
  async function readSharedCrop() {
    if (shareBusy || !portraitOwner()) return;
    var run = ++shareRun;
    try {
      var session = await verifiedPortraitSession();
      if (!session || run !== shareRun) return;
      var result = await session.client.from(portraitTable).select("portrait,cut").eq("owner_id",session.id).maybeSingle();
      if (result.error || run !== shareRun || portraitOwner() !== session.email) return;
      sharedCrop = validSharePhoto(result.data?.portrait) ? {image:result.data.portrait,cut:result.data.cut === true,email:session.email} : null;
      refreshIdentity();
      updatePortraitControls("");
    } catch (ignore) { /* Network failure leaves the existing local portrait usable. */ }
  }
  async function writeSharedCrop(action, image, cut) {
    if (shareBusy || (action === "save" && !validSharePhoto(image))) return;
    var run = ++shareRun;
    shareBusy = true; updatePortraitControls("Synchronisation…");
    var message = "Synchronisation impossible. Le cadrage local est conservé.";
    try {
      var session = await verifiedPortraitSession();
      if (!session || run !== shareRun) return;
      var table = session.client.from(portraitTable);
      var result = action === "save"
        ? await table.upsert({owner_id:session.id,portrait:image,cut:cut},{onConflict:"owner_id"})
        : await table.delete().eq("owner_id",session.id);
      if (result.error || run !== shareRun || portraitOwner() !== session.email) return;
      sharedCrop = action === "save" ? {image:image,cut:cut,email:session.email} : null;
      localCropPending = false;
      refreshIdentity();
      message = action === "save" ? "Cadrage synchronisé. Ouvrez ou rechargez AfriFlow sur vos autres appareils." : "Cadrage synchronisé retiré. Votre photo locale reste sur cet appareil.";
    } catch (ignore) {
      // No upload or deletion is reported if the server doesn't confirm it.
    } finally {
      if (run === shareRun) { shareBusy = false; updatePortraitControls(message); }
    }
  }
  document.addEventListener("toggle", function (e) {
    if (e.target.matches?.("[data-afv-portrait-sync]")) updatePortraitControls();
  }, true);
  document.addEventListener("click", function (e) {
    var b = e.target.closest?.("[data-afv-portrait-action]");
    if (!b || !portraitOwner()) return;
    var action = b.dataset.afvPortraitAction;
    if (action === "save" || action === "remove") writeSharedCrop(action,customPhoto,customPhotoCut);
  });
  window.addEventListener("focus", readSharedCrop);
  window.addEventListener("afriflow:verified-role", function () {
    if (!portraitOwner() || (sharedCrop && sharedCrop.email !== portraitOwner())) {
      shareRun++; sharedCrop = null; shareBusy = false; localCropPending = false;
    }
    readSharedCrop();
  });

  /* v20 — BUG corrigé : applyCardPhoto était appelée à la validation du
     rognage mais n'existait pas (ReferenceError silencieuse, photo jamais
     affichée ni enregistrée). Elle applique la photo à la carte uniquement
     (recto + mini-carte), persiste en local, et signale tout échec. */
  function applyCardPhoto(dataUrl, cutout, explicitNoCut, fromEditor) {
    if (!/^data:image\/(png|jpe?g|webp);base64,/i.test(dataUrl || ""))
      throw new Error("photo-invalide");
    customPhoto = dataUrl; customPhotoCut = !!cutout;
    if (fromEditor) localCropPending = true;
    greetingPhotoOwner = String(window.loggedUserEmail || "").trim().toLowerCase();
    var saved = true;
    try {
      localStorage.setItem(PHOTO_KEY, dataUrl);
      /* v28 : un échec de détourage n'écrit plus "0" (qui bloquait le
         détourage automatique v25) ; "0" = refus explicite seulement. */
      if (customPhotoCut) localStorage.setItem(PHOTO_CUT_KEY, "1");
      else if (explicitNoCut) localStorage.setItem(PHOTO_CUT_KEY, "0");
      else localStorage.removeItem(PHOTO_CUT_KEY);
      localStorage.setItem(PHOTO_BLEND_KEY, "1");
      localStorage.setItem(PHOTO_SOFT_KEY, "1");
      customPhotoCutKnown = customPhotoCut || !!explicitNoCut;
    }
    catch (e) { saved = false; }
    identitySig = "";
    refreshIdentity();
    /* Filet : si le re-rendu n'a pas eu lieu (carte pas encore injectée),
       mettre à jour directement les images de la carte présentes. */
    document.querySelectorAll("[data-afv-photo] img").forEach(function (im) {
      im.src = activeCardPhoto();
    });
    updatePortraitControls(fromEditor && hasSharedCrop() ? "Cadrage enregistré sur cet appareil. Pour le partager, utilisez la synchronisation." : undefined);
    return saved;
  }
  function photoBtnHTML(cls, imgCls, omitRetry) {
    var action = activeCardPhoto() ? "Recadrer la photo" : "Charger votre photo professionnelle";
    return '<button type="button" class="' + cls + ' afv-photo-btn' + (activeCardCut() ? ' afv-photo-cut' : '') + '" data-afv-photo ' +
      'aria-label="' + action + '" title="' + action + '" aria-haspopup="dialog">' +
      avatarHTML(imgCls) +
      '<span class="afv-photo-label">' + action + '</span>' +
      (customPhoto && !customPhotoCut && !omitRetry
        ? '<span class="afv-photo-status" data-afv-retry role="button" tabindex="0" ' +
          'title="Réessayer le détourage du personnage">' +
          (photoBlendState === "working" ? "Fondu du fond en cours…"
           : "Fond fondu dans la carte · Réessayer le détourage") + "</span>"
        : "") +
      "</button>";
  }
  function ownProfileAvatar(){
    var host=document.getElementById("sideAvatar"),img=host?.querySelector("img:not([data-afv-greeting-photo])"),src=img?.getAttribute("src")||"";
    return host?.dataset.profileOwner===portraitOwner()&&window.AfriAvatar?.isTrustedSource(src)?src:"";
  }
  function avatarHTML(cls) {
    var selected=ownProfileAvatar();
    if (window.AfriAvatar?.isGenerated(selected)) return '<img class="' + cls + '" src="' + esc(selected) + '" alt="">';
    if (activeCardPhoto()) return '<img class="' + cls + '" src="' + esc(activeCardPhoto()) + '" alt="">';
    if (selected) return '<img class="' + cls + '" src="' + esc(selected) + '" alt="">';
    var initials = memberName().split(/\s+/).map(function (w) { return w[0]; })
      .join("").slice(0, 2).toUpperCase();
    return '<span class="' + cls + ' afv-initials" aria-hidden="true">' + esc(initials) + "</span>";
  }
  // L’aperçu du menu reprend le recto, pas une seconde version de la carte.
  function miniCardHTML() {
    return '<div class="afv2-face afv2-front">' + cardFrontHTML() + '</div>';
  }
  /* ----- Profil : refonte fidèle à l'aperçu validé -----
     Carte de membre centrée, layout sous-navigation + contenu, rubriques
     Vue d'ensemble / Mes parts / Dividendes / Assemblées / Documents /
     Rapports / Attestation / Mes infos / Paramètres. Le formulaire et
     l'attestation d'origine sont déplacés tels quels dans leurs panneaux :
     aucune fonctionnalité du site n'est perdue. */
  var SUBS = [
    ["overview", "Tableau de bord", "grid"], ["parts", "Participation", "bars"],
    ["carte", "Carte membre", "badge"], ["documents", "Documents", "archive"],
    ["assemblees", "Gouvernance", "ballot"], ["infos", "Mes informations", "pencil"],
    ["parametres", "Réglages", "gear"]
  ];
  function memberPhotoHTML() {
    return '<div class="afv2-mc-photo-stack">' + photoBtnHTML("afv2-mc-photo", "afv2-mc-img", true) + "</div>";
  }
  function cardFrontHTML() {
    var poste = memberPoste(), name = esc(displayName());
    return motifHTML() + '<div class="afv2-mc-head"><span class="afv2-mc-logo"><img src="logo.svg" alt="Logo AfriFlow"></span>' +
      '<div class="afv2-mc-brand"><b>AfriFlow</b><span>' + spaceLabel() + '</span></div>' +
      '<div class="afv2-mc-title"><b>CARTE DE MEMBRE</b><span>' + esc(roleLabel()) + '</span></div></div>' +
      '<div class="afv2-mc-body">' + memberPhotoHTML() +
      '<div class="afv2-mc-fields">' +
      '<div class="afv2-mc-row"><span class="afv2-mc-label">Nom</span><div class="afv2-mc-name' + (name.length > 16 ? ' long' : '') + '">' + name + '</div></div>' +
      '<div class="afv2-mc-row"><span class="afv2-mc-label">Poste</span><div class="afv2-mc-poste">' +
      esc(poste ? poste.poste : "Membre AfriFlow") +
      (poste && poste.detail ? '<small>' + esc(poste.detail) + '</small>' : '') +
      '</div></div>' +
      '</div></div>' +
      '<div class="afv2-mc-foot"><span class="afv2-mc-slogan">Du territoire africain vers le monde</span></div>';
  }

  /* v18 — verso différent du recto : QR en grand, identifiant membre et
     « Membre depuis » seulement si les données réelles sont disponibles
     (afriflow_member_ids.login_id, date de création du compte Auth).
     Aucune donnée inventée, plus de titulaire/poste répétés. */
  var backInfo = { loginId: "", since: "" }, backInfoTried = false;
  function backFieldsHTML() {
    var since=backInfo.since?'<div class="afv2-mc-row"><span class="afv2-mc-label">Membre depuis</span>' +
        '<div class="afv2-mc-value">' + esc(backInfo.since) + '</div></div>':"";
    return since+'<p class="afv2-mc-backnote">QR réservé aux actionnaires approuvés. Pour l’activer : « Partager ma carte membre ».</p>';
  }
  function loadBackInfo() {
    if (backInfoTried || !window.__sb || !window.loggedUserEmail) return;
    backInfoTried = true;
    window.__sb.auth.getUser().then(function (u) {
      var user = u && u.data && u.data.user;
      if (!user || !user.created_at) return;
      var d = new Date(user.created_at);
      if (isFinite(d.getTime())) backInfo.since = d.toLocaleDateString("fr-FR",
        { day: "numeric", month: "long", year: "numeric" });
      document.querySelectorAll("[data-afv-backfields]").forEach(function (el) {
        el.innerHTML = backFieldsHTML();
      });
    }).catch(function () {});
  }
  function memberCardHTML() {
    var poste = memberPoste(), name = esc(displayName());
    return '<section class="afv2-cardzone" aria-label="Ma carte de membre AfriFlow">' +
      '<div class="afv2-cardwrap"><div class="afv2-card" id="afvCard" role="button" tabindex="0" aria-pressed="false" ' +
      'aria-label="Carte de membre AfriFlow. Toucher pour voir le verso">' +
      '<div class="afv2-card-inner">' +
      '<div class="afv2-face afv2-front">' + cardFrontHTML() +
      '<span class="afv2-hand" aria-hidden="true">' + icon("hand", 30) + '</span>' +
      '</div>' +
      '<div class="afv2-face afv2-back" aria-hidden="true" inert>' + motifHTML(true) +
      '<img class="afv2-mc-watermark" src="logo.svg" alt="" aria-hidden="true">' +
      '<div class="afv2-mc-stripe" aria-hidden="true"></div>' +
       '<div class="afv2-mc-backbody"><div class="afv2-mc-qr"><div data-af-card-qr></div>' +
      '<b data-af-card-qr-label>QR de vérification inactif</b></div>' +
      '<div class="afv2-mc-backfields" data-afv-backfields>' + backFieldsHTML() +
      '</div></div>' +
      '<div class="afv2-mc-mentions"><p>Carte personnelle et incessible. ' +
      '<strong>Elle ne constitue pas un titre de propriété.</strong> ' +
      'En cas de perte, contacter AfriFlow.</p>' +
      '<p class="afv2-mc-mentionfoot">Du territoire africain vers le monde</p></div>' +
      '</div>' +
      '</div></div></div>' +
      '<div class="afv2-cardactions">' +
      '<button type="button" class="primary" data-afv-goto="attestation">Voir mon attestation</button>' +
      '<button type="button" data-afv-goto="infos">Modifier mes informations</button></div>' +
      '<p class="afv2-cardnote">Touche la carte pour la retourner.</p>' + portraitSyncHTML() +
      '<div data-af-card-sharing aria-label="Partager la vérification du statut">' +
      '<details><summary>Partager ma carte membre</summary>' +
      '<label><input type="checkbox" data-qr-consent> Je partage mon nom et mon statut d’actionnaire approuvé avec les actionnaires approuvés et connectés qui scannent ce QR.</label><br>' +
      '<button type="button" data-qr-issue disabled>Générer le QR</button>' +
      '<button type="button" data-qr-revoke disabled>Désactiver le lien</button>' +
      '<a data-qr-link hidden target="_blank" rel="noopener noreferrer">Ouvrir la fiche de vérification</a>' +
      '<p data-qr-status role="status"></p></details></div>' +
      '</section>';
  }
  // Use the identical profile-card template for the floating capsule.
  // Never reuse an unrelated account's local crop. The QR operation is read-only.
  function capsuleAdminFront(host) {
    var front=host.querySelector(".afv2-front"),owner=host._afCardOwner;
    if(!front||owner!==portraitOwner())return;
    front.innerHTML=cardFrontHTML();
    var photo=front.querySelector("[data-afv-photo]");
    if(photo){
      var img=photo.querySelector(".afv2-mc-img"),selected=ownProfileAvatar();
      if(img?.tagName==="IMG"&&cardImageData(img.getAttribute("src"))&&!(hasSharedCrop()&&!localCropPending)&&greetingPhotoOwner!==owner){
        if(selected&&window.AfriAvatar?.isTrustedSource(selected))img.src=selected;
        else{var initials=document.createElement("span");initials.className="afv2-mc-img afv-initials";initials.textContent=displayName().split(/\s+/).slice(0,2).map(function(x){return x[0]}).join("").toUpperCase();img.replaceWith(initials);}
      }
      var portrait=document.createElement("span");portrait.className=photo.className;
      if(photo.firstElementChild)portrait.append(photo.firstElementChild);
      photo.replaceWith(portrait);
    }
  }
  window.AfriAdminCardMount=async function(host,account,goProfile,stillLive){
    var session=await verifiedPortraitSession();
    if(!session||session.id!==account.id||session.email!==String(account.email||"").toLowerCase()||!host.isConnected||!stillLive())return false;
    await Promise.all([readSharedCrop(),syncCardIdentity()]);
    if(!host.isConnected||!stillLive()||portraitOwner()!==session.email)return false;
    host._afCardOwner=session.email;host.setAttribute("data-af-admin-capsule","");
    host.innerHTML=memberCardHTML();
    var card=host.querySelector("#afvCard");
    if(!card)return false;
    card.removeAttribute("id");card.setAttribute("data-holder-card-face","");
    capsuleAdminFront(host);
    host.querySelector(".afv2-cardactions")?.remove();host.querySelector(".afv2-cardnote")?.remove();host.querySelector("[data-afv-portrait-sync]")?.remove();
    var controls=host.querySelector("[data-af-card-sharing]");
    if(controls&&window.AfriMemberCardSharing){
      controls.hidden=true;
      window.AfriMemberCardSharing(controls,card,async function(body){
        if(body.action!=="status"||!stillLive()||portraitOwner()!==session.email)throw Error("Accès indisponible.");
        var result=await session.client.functions.invoke("afriflow-member-card",{body:{action:"status"}});
        if(result.error||!stillLive()||portraitOwner()!==session.email)throw Error("Vérification indisponible.");
        return result.data;
      });
    }
    var since=account.created_at?new Date(account.created_at):null;
    var fields=host.querySelector("[data-afv-backfields]");
    if(fields){fields.removeAttribute("data-afv-backfields");fields.innerHTML=(since&&!isNaN(since)?'<div class="afv2-mc-row"><span class="afv2-mc-label">Membre depuis</span><div class="afv2-mc-value">'+esc(since.toLocaleDateString("fr-FR",{day:"numeric",month:"long",year:"numeric"}))+'</div></div>':"")+'<p class="afv2-mc-backnote">QR réservé aux actionnaires approuvés. Pour l’activer : « Partager ma carte membre ».</p>'}
    var front=card.querySelector(".afv2-front"),back=card.querySelector(".afv2-back");
    function toggle(){var flipped=card.classList.toggle("flipped");card.setAttribute("aria-pressed",String(flipped));card.setAttribute("aria-label",flipped?"Carte de membre AfriFlow. Toucher pour voir le recto":"Carte de membre AfriFlow. Toucher pour voir le verso");front.toggleAttribute("inert",flipped);front.setAttribute("aria-hidden",String(flipped));back.toggleAttribute("inert",!flipped);back.setAttribute("aria-hidden",String(!flipped));}
    card.addEventListener("click",function(event){if(event.target.closest("[data-qr-open]")){event.preventDefault();event.stopPropagation();goProfile();return}if(!event.target.closest("button,a,input"))toggle()});
    card.addEventListener("keydown",function(event){if(event.target===card&&(event.key==="Enter"||event.key===" ")){event.preventDefault();toggle()}});
    return true;
  };
  function tilesHTML() {
    var mine = myParts(), capital = capitalSummary(mine);
    return '<div class="afv2-tiles" aria-label="Ma participation en un coup d’œil">' +
      '<div class="afv2-tile hero"><span class="t-label">Mes parts</span><span class="t-value">' +
      (mine ? mine.parts : "—") + '</span><span class="t-sub">' +
      (mine ? "parts libérées sur <b>17 souscrites</b><br>Reste à libérer : <b>" + Math.max(0,17-mine.parts) + "</b> · " + fmtFCFA(mine.amount) + " FCFA libérés"
            : (registryIsReady() ? "Participation non retrouvée" : "Registre indisponible")) + '</span></div>' +
      '<div class="afv2-tile"><span class="t-label">Statut</span>' +
      '<span class="t-value"><span class="afv2-dot"></span>Approuvé</span>' +
      '<span class="t-sub">' + roleLabel() + ' dans AfriFlow.</span></div>' +
      '<div class="afv2-tile"><span class="t-label">Capital total</span>' +
      '<span class="t-value">' + (capital ? capital.totalParts + ' parts' : '—') + '</span>' +
      '<span class="t-sub">' + (capital
        ? fmtFCFA(capital.totalAmount) + ' FCFA libérés (170 parts souscrites au total). ' + statementLabel(capital.sourceDate) + '.'
        : 'Chiffres disponibles après consultation du registre privé.') + '</span></div>' +
      '<div class="afv2-tile"><span class="t-label">Prochain dividende · Assemblée</span>' +
      '<span class="t-value long"><span class="afv2-dot amber"></span>En formalisation</span>' +
      '<span class="t-sub">Aucune date décidée pour le moment.</span></div></div>';
  }
  function rowHTML(goto, iconId, title, desc, pill) {
    return '<button type="button" class="afv2-row" data-afv-goto="' + goto + '">' +
      '<span class="r-ic">' + icon(iconId, 22) + '</span>' +
      '<span class="r-main"><b>' + title + '</b><small>' + desc + '</small></span>' +
      (pill ? '<span class="afv2-pill"><i></i>' + pill + '</span>' : '') +
      '<span class="r-chev" aria-hidden="true">' + icon("chevron", 20) + '</span></button>';
  }
  function headHTML(title, desc) {
    return '<div class="afv2-head"><div><h3>' + title + '</h3><p class="afv2-desc">' + desc + '</p></div></div>';
  }
  function emptyHTML(title, text, items) {
    return '<div class="afv2-empty"><b>' + title + '</b><p>' + text + '</p><ul>' +
      items.map(function (i) { return "<li>" + i + "</li>"; }).join("") + '</ul></div>';
  }
  function formalCard(title, desc, emptyTitle, emptyText, items) {
    return '<section class="afv2-card2">' + headHTML(title, desc) +
      '<span class="afv2-pill"><i></i>En cours de formalisation</span>' +
      emptyHTML(emptyTitle, emptyText, items) + '</section>';
  }
  /* Graphiques de participation (Profil > Mes parts uniquement).
     Chiffres réels seulement : souscription 17 parts par associé et
     170 au total (règlement), parts libérées et montants du registre.
     Aucune dépense ni aucun solde de trésorerie n'est exposé au Profil :
     ils sont affichés indisponibles, jamais estimés ni inventés. */
  function donutHTML(mine) {
    var subscribed = 17, released = Math.min(mine.parts, subscribed);
    var frac = subscribed ? released / subscribed : 0;
    var c = 2 * Math.PI * 52;
    return '<div class="afv-chart-donut" role="img" aria-label="' + mine.parts +
      ' parts libérées sur ' + subscribed + ' souscrites, soit ' + fmtPct(frac * 100) + ' pour cent">' +
      '<svg viewBox="0 0 140 140" aria-hidden="true">' +
      '<circle class="afv-donut-track" cx="70" cy="70" r="52"/>' +
      '<circle class="afv-donut-value" cx="70" cy="70" r="52" stroke-dasharray="' +
      (frac * c).toFixed(1) + ' ' + c.toFixed(1) + '"/></svg>' +
      '<span class="afv-donut-center"><b>' + mine.parts + '<small> / ' + subscribed + '</small></b>' +
      '<span>parts libérées<br>' + fmtPct(frac * 100) + '&nbsp;% de ma souscription</span></span></div>';
  }
  function compareBarHTML(label, value, max, unit) {
    var pct = max > 0 ? Math.min(100, value / max * 100) : 0;
    return '<div class="afv-compare"><div class="afv-compare-head"><span>' + label + '</span>' +
      '<b>' + value + ' <small>/ ' + max + ' ' + unit + '</small></b></div>' +
      '<div class="afv-compare-track" role="img" aria-label="' + label + ' : ' + value + ' sur ' + max +
      ' ' + unit + ', soit ' + fmtPct(pct) + ' pour cent"><i style="width:' + pct.toFixed(1) + '%"></i></div>' +
      '<div class="afv-compare-foot"><span>' + fmtPct(pct) + '&nbsp;% libéré</span>' +
      '<span>Reste : ' + Math.max(0, max - value) + ' ' + unit + '</span></div></div>';
  }
  function participationChartsHTML(mine) {
    var reste = Math.max(0, 17 - mine.parts);
    return '<div class="afv-charts">' +
      '<section class="afv-chart-card" aria-label="Ma souscription en graphique">' +
      '<h4>' + icon("pie", 19) + 'Ma souscription</h4>' + donutHTML(mine) +
      '<ul class="afv-chart-legend">' +
      '<li><i class="is-released"></i><span>Libérées</span><b>' + mine.parts + ' parts · ' + fmtFCFA(mine.amount) + ' FCFA</b></li>' +
      '<li><i class="is-remaining"></i><span>Reste à libérer</span><b>' + reste + ' parts</b></li>' +
      '<li><i class="is-subscribed"></i><span>Souscrites</span><b>17 parts</b></li></ul></section>' +
      '<section class="afv-chart-card" aria-label="Comparaison des parts libérées">' +
      '<h4>' + icon("bars", 19) + 'Libération des parts</h4>' +
      compareBarHTML("Moi", mine.parts, 17, "parts") +
      compareBarHTML("Ensemble des associés", mine.totalParts, 170, "parts") +
      '<p class="afv-chart-note">Ma part des parts libérées : <b>' + fmtPct(mine.pct) +
      '&nbsp;%</b> (' + mine.parts + ' sur ' + mine.totalParts + ').</p></section>' +
      '<section class="afv-chart-card afv-chart-wide" aria-label="Trésorerie disponible dans le profil">' +
      '<h4>' + icon("treasury", 19) + 'Trésorerie</h4>' +
      '<dl class="afv-treasury">' +
      '<div><dt>Capital libéré (ensemble)</dt><dd>' + fmtFCFA(mine.totalAmount) + ' FCFA</dd>' +
      '<small>' + mine.totalParts + ' parts libérées sur 170 souscrites, au registre.</small></div>' +
      '<div><dt>Mon montant libéré</dt><dd>' + fmtFCFA(mine.amount) + ' FCFA</dd>' +
      '<small>' + mine.parts + ' parts libérées sur 17 souscrites.</small></div>' +
      '<div><dt>Dépenses</dt><dd>Indisponible</dd>' +
      '<small>Aucune dépense n’est reliée au Profil pour le moment.</small></div>' +
      '<div><dt>Solde de trésorerie</dt><dd>Indisponible</dd>' +
      '<small>Le capital libéré n’est pas un solde : aucun solde réel n’est affiché sans source.</small></div>' +
      '</dl></section></div>';
  }
  function chartsOrStatusHTML(mine) {
    if (mine) return participationChartsHTML(mine);
    var ready = registryIsReady();
    return '<div class="afv-charts"><section class="afv-chart-card afv-chart-wide" aria-label="Graphiques de participation">' +
      '<h4>' + icon("pie", 19) + 'Ma participation en graphiques</h4>' +
      '<p class="afv-chart-note">' + (ready
        ? 'Aucune ligne du registre n’a pu être rattachée sans ambiguïté à votre profil : les graphiques s’afficheront dès l’appariement confirmé. Souscription selon le règlement : 17 parts.'
        : 'Chargement du registre des parts… Les graphiques (souscrit 17, libéré, reste à libérer) s’afficheront ici dès que le registre répond. Si ce message reste, le registre privé est indisponible pour le moment.') +
      '</p></section></div>';
  }
  function profileHeroHTML() {
    var mine = myParts(), poste = memberPoste();
    return '<section class="afv-hero" aria-label="Mon profil AfriFlow">' +
      '<div class="afv-hero-main"><span class="afv-hero-kicker">Profil AfriFlow · ' + spaceLabel() + '</span>' +
      '<h2>' + esc(displayName()) + '</h2>' +
      '<p>' + esc(poste ? poste.poste : "Membre AfriFlow") + '</p>' +
      '<div class="afv-hero-badges"><span>' + roleLabel() + '</span>' +
      '<span>' + (mine ? mine.parts + ' parts libérées / 17 souscrites' : 'Participation en cours de chargement') + '</span></div></div>' +
      '<svg class="afv-hero-curve" viewBox="0 0 320 120" aria-hidden="true"><path class="c1" d="M0 96 C60 92 84 44 140 52 S238 88 320 28"/><path class="c2" d="M0 108 C70 104 110 70 168 76 S262 104 320 58"/><circle cx="140" cy="52" r="5"/><circle cx="320" cy="28" r="5"/></svg></section>';
  }

  /* ===== Nouveau profil AfriFlow (de zéro) — tableau de bord direction =====
     Hiérarchie CEO : identité, KPI, courbe de libération, graphiques,
     trésorerie honnête. Aucun chiffre inventé : souscrit 17/170
     (règlement), libéré et montants du registre privé. */
  function kpiHTML(label, value, sub, accent) {
    return '<div class="afp3-kpi' + (accent ? ' is-accent' : '') + '"><span class="afp3-kpi-label">' + label +
      '</span><span class="afp3-kpi-value">' + value + '</span><span class="afp3-kpi-sub">' + sub + '</span></div>';
  }
  function curveHTML(mine) {
    var rel = mine ? mine.parts : 0, pct = rel / 17 * 100;
    var x2 = 70 + (520 - 70) * (rel / 17), y2 = 190 - (190 - 46) * (rel / 17);
    return '<section class="afp3-card afp3-curve-card" aria-label="Courbe de libération de ma souscription">' +
      '<div class="afp3-card-head"><div><h4>Trajectoire de libération</h4>' +
      '<p>De la souscription (17 parts) aux parts libérées au registre.</p></div>' +
      '<span class="afp3-chip">' + (mine ? fmtPct(pct) + ' % libéré' : 'Registre en chargement') + '</span></div>' +
      '<svg class="afp3-curve" viewBox="0 0 600 230" role="img" aria-label="' +
      (mine ? rel + ' parts libérées sur 17 souscrites' : 'Chargement') + '">' +
      '<defs><linearGradient id="afp3Fill" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="#2e9e5b" stop-opacity=".38"/><stop offset="1" stop-color="#2e9e5b" stop-opacity="0"/></linearGradient>' +
      '<linearGradient id="afp3Line" x1="0" y1="0" x2="1" y2="0">' +
      '<stop offset="0" stop-color="#1f5d3a"/><stop offset=".72" stop-color="#2e9e5b"/><stop offset="1" stop-color="#f7a102"/></linearGradient></defs>' +
      [46,94,142,190].map(function(y){return '<line class="afp3-grid" x1="70" y1="'+y+'" x2="520" y2="'+y+'"/>'}).join("") +
      '<path d="M70 190 C ' + (70+(x2-70)*.45) + ' 190, ' + (70+(x2-70)*.62) + ' ' + y2 + ', ' + x2 + ' ' + y2 +
      ' L520 46" fill="none" stroke="url(#afp3Line)" stroke-width="4" stroke-linecap="round" stroke-dasharray="0"/>' +
      '<path d="M70 190 C ' + (70+(x2-70)*.45) + ' 190, ' + (70+(x2-70)*.62) + ' ' + y2 + ', ' + x2 + ' ' + y2 +
      ' L' + x2 + ' 190 Z" fill="url(#afp3Fill)"/>' +
      '<circle cx="70" cy="190" r="6" class="afp3-dot"/><circle cx="' + x2 + '" cy="' + y2 + '" r="8" class="afp3-dot is-now"/>' +
      '<circle cx="520" cy="46" r="6" class="afp3-dot is-goal"/>' +
      '<text x="70" y="216" text-anchor="middle">Souscription</text>' +
      '<text x="' + x2 + '" y="' + Math.max(24, y2 - 16) + '" text-anchor="middle" class="afp3-now">' +
      (mine ? rel + ' libérées' : '…') + '</text>' +
      '<text x="520" y="216" text-anchor="middle">Objectif 17</text></svg></section>';
  }
  function dashboardHTML(mine) {
    var reste = mine ? Math.max(0, 17 - mine.parts) : null;
    return '<section class="afp3-flagrant" aria-label="Ma participation en un coup d’œil">' +
      '<div><span>Parts souscrites</span><b>17</b></div>' +
      '<div class="is-main"><span>Parts libérées</span><b>' + (mine ? mine.parts : '—') + '</b></div>' +
      '<div><span>Reste à libérer</span><b>' + (mine ? Math.max(0,17-mine.parts) : '—') + '</b></div></section>' +
      '<div class="afp3-kpis">' +
      kpiHTML("Parts libérées", mine ? mine.parts + '<small> / 17</small>' : "—",
        mine ? fmtPct(mine.parts/17*100) + " % de ma souscription" : "Chargement du registre", true) +
      kpiHTML("Reste à libérer", reste === null ? "—" : reste + '<small> parts</small>',
        mine ? fmtFCFA(reste * 30000) + " FCFA au rythme de 30 000 / part" : "—") +
      kpiHTML("Montant libéré", mine ? fmtFCFA(mine.amount) + '<small> FCFA</small>' : "—",
        mine ? fmtPct(mine.pct) + " % des parts libérées" : "—") +
      kpiHTML("Capital libéré AfriFlow", mine ? mine.totalParts + '<small> / 170 parts</small>' : "—",
        mine ? fmtFCFA(mine.totalAmount) + " FCFA · ensemble des associés" : "—") +
      '</div>' + curveHTML(mine) + chartsOrStatusHTML(mine) +
      '<section class="afp3-card"><div class="afp3-card-head"><div><h4>Accès rapides</h4>' +
      '<p>Les rubriques de mon espace AfriFlow.</p></div></div><div class="afv2-rows">' +
      rowHTML("carte", "badge", "Ma carte de membre", "Recto, verso QR et partage de statut.", "") +
      rowHTML("documents", "archive", "Documents officiels", "Statuts, règlement, rapports — recherche Dropbox.", "") +
      rowHTML("assemblees", "ballot", "Gouvernance", "Assemblées, votes, dividendes et rapports.", "En formalisation") +
      rowHTML("attestation", "clipboard", "Mon attestation QR", "Attestation de statut vérifiable.", "") +
      '</div></section>';
  }
  function railIdHTML() {
    var mine = myParts(), poste = memberPoste();
    return '<div class="afp3-rail-id"><div class="afp3-avatar">' + avatarHTML("afp3-avatar-img") + '</div>' +
      '<span class="afp3-kicker">' + spaceLabel() + '</span><h2>' + esc(displayName()) + '</h2>' +
      '<p>' + esc(poste ? poste.poste : "Membre AfriFlow") + (poste && poste.detail ? '<small>' + esc(poste.detail) + '</small>' : '') + '</p>' +
      '<div class="afp3-badges"><span class="is-on"><i></i>' + roleLabel() + '</span>' +
      '<span>' + (mine ? mine.parts + ' / 17 parts libérées' : 'Participation…') + '</span></div></div>';
  }
  function panelHTML(id) {
    var mine = myParts();
    if (id === "overview") return dashboardHTML(mine);
    if (id === "carte") return memberCardHTML();
    if (id === "parts") return '<section class="afv2-card2">' + headHTML("Mes parts",
        "Ta participation au capital d’AfriFlow, d’après le registre des parts.") +
      (mine
        ? '<div class="afv2-big"><span class="n">' + mine.parts + '</span><span class="pct">parts · ' + fmtPct(mine.pct) + '&nbsp;% du capital</span></div>' +
          '<div class="afv2-bar" role="img" aria-label="' + fmtPct(mine.pct) + ' pour cent du capital"><i style="width:' + mine.pct.toFixed(1) + '%"></i></div>' +
          participationChartsHTML(mine) +
          '<p class="afv2-desc">' + statementLabel(mine.sourceDate) + ' : ' + mine.totalParts + ' parts libérées au total, soit ' + fmtFCFA(mine.totalAmount) + ' FCFA libérés. Source provisoire : état financier Dropbox (37 parts libérées) ; souscription selon le règlement : 17 parts par associé, 170 au total. À confirmer tant que statuts et règlement ne sont pas harmonisés.</p>' +
          '<dl class="afv2-dl"><div><dt>Parts souscrites</dt><dd>17 parts</dd></div>' +
          '<div><dt>Parts libérées</dt><dd>' + mine.parts + ' parts</dd></div>' +
          '<div><dt>Reste à libérer</dt><dd>' + Math.max(0,17-mine.parts) + ' parts</dd></div>' +
          '<div><dt>Part des parts libérées</dt><dd>' + fmtPct(mine.pct) + '&nbsp;%</dd></div>' +
          '<div><dt>Montant libéré</dt><dd>' + fmtFCFA(mine.amount) + ' FCFA</dd></div>' +
          '<div><dt>Statut</dt><dd>' + roleLabel() + '</dd></div></dl>'
        : emptyHTML(registryIsReady() ? "Participation non retrouvée" : "Registre indisponible",
            registryIsReady() ? "Aucune ligne du registre n’a pu être rattachée sans ambiguïté à votre profil."
              : "Les chiffres s’afficheront dès que le registre privé sera disponible.",
            ["Nombre de parts détenues ;", "Part du capital en pourcentage ;", "Montant souscrit."])) +
      '</section>';
    if (id === "dividendes") return formalCard("Dividendes",
      "Les dividendes décidés pour les actionnaires apparaîtront ici, avec leur montant et leur statut de versement.",
      "Aucun dividende pour le moment",
      "Aucun dividende n’a encore été décidé ni versé. Rien n’est promis ni affiché tant qu’une décision officielle n’existe pas.",
      ["Le montant décidé, par part et au total ;", "La date de décision et la date de versement ;",
       "Le statut : décidé, en cours de versement, versé."]);
    if (id === "assemblees") return (isAdmin()
      ? '<section class="afv2-card2" aria-label="Import des identités privées">' +
        headHTML("Identités privées des associés",
          "Administrateur uniquement : importe, depuis les statuts, la date de naissance et le passeport de chaque associé dans son propre dossier privé. Aucune valeur n’est affichée ici, seulement les compteurs.") +
        '<div data-afv-import-identity><button type="button" class="primary" data-afv-import-statuts>Importer naissance/passeports</button> ' +
        '<button type="button" class="primary" data-afv-match-statuts>Afficher les non appariés</button>' +
        '<p class="afv2-desc" data-afv-import-result aria-live="polite">Utilise ta session administrateur déjà connectée. Les comptes sans correspondance unique sont ignorés, jamais devinés. « Afficher les non appariés » liste les noms restants pour les apparier manuellement, sans rien importer, et les appariements actuels pour corriger un mauvais compte.</p>' +
        '<div data-afv-unmatched></div><div data-afv-paired></div></div></section>'
      : "") + formalCard("Assemblées et votes",
      "Convocations aux assemblées, documents à lire avant le vote, et résultats.",
      "Aucune assemblée convoquée",
      "Aucune convocation ni aucun vote n’est ouvert pour le moment.",
      ["La date, le lieu ou le lien de l’assemblée ;", "L’ordre du jour et les documents associés ;",
       "Ton vote et le résultat une fois le scrutin clos."]);
    if (id === "documents" && !isAdmin() && memberMode() !== "shareholder_approved") return '<section class="afv2-card2">' + headHTML("Documents partagés",
        "Les documents partagés sont réservés aux associés approuvés. Ton attestation personnelle reste disponible dans Gouvernance.") +
      emptyHTML("Accès réservé aux associés approuvés",
        "Seuls les documents qu’un administrateur partage explicitement sont visibles par les associés.",
        ["Ton attestation QR personnelle ;", "Ta carte de membre ;", "Tes informations privées."]) + '</section>';
    if (id === "documents" && !isAdmin()) return '<section class="afv2-card2">' + headHTML("Documents partagés",
        "Documents qu’un administrateur a explicitement partagés avec tous les associés approuvés. Voir ouvre un aperçu, Télécharger est séparé.") +
      '<form class="afv-docsearch" data-afv-docsearch>' +
      '<input type="search" name="q" placeholder="Rechercher dans les documents partagés…" aria-label="Rechercher dans les documents partagés" minlength="2">' +
      '<select name="type" aria-label="Type de document">' +
      [["","Tous types"],["statuts","Statuts"],["pacte","Pacte"],["pv","Procès-verbaux"],["reglement","Règlement"],["rapports","Rapports"],["autres","Autres"]]
        .map(function(o){return '<option value="'+o[0]+'">'+o[1]+'</option>'}).join("") + '</select>' +
      '<button type="submit" class="primary" style="background:#0b5d3b;color:#fff;border:2px solid #0b5d3b;font-weight:800;min-height:48px;padding:0 22px;border-radius:14px">Rechercher</button></form>' +
      '<div class="afv-docresults" data-afv-docresults><p class="afv2-desc">Chargement des documents partagés…</p></div></section>';
    if (id === "documents") return '<section class="afv2-card2">' + headHTML("Documents officiels",
        "Recherche automatique dans la Dropbox AfriFlow (administrateurs uniquement) : statuts, pacte, procès-verbaux, règlement, rapports. « Partager aux associés » rend un document visible par tous les associés approuvés, un par un, jamais automatiquement ; les documents sensibles (statuts, passeports, CNIB, CV, signatures) ne sont pas partageables.") +
      '<form class="afv-docsearch" data-afv-docsearch>' +
      '<input type="search" name="q" placeholder="Rechercher dans les documents… (ex. statuts, capital, assemblée)" aria-label="Rechercher dans les documents Dropbox" minlength="2">' +
      '<select name="type" aria-label="Type de document">' +
      [["","Tous types"],["statuts","Statuts"],["pacte","Pacte"],["pv","Procès-verbaux"],["reglement","Règlement"],["rapports","Rapports"],["autres","Autres"]]
        .map(function(o){return '<option value="'+o[0]+'">'+o[1]+'</option>'}).join("") + '</select>' +
      '<button type="submit" class="primary" style="background:#0b5d3b;color:#fff;border:2px solid #0b5d3b;font-weight:800;min-height:48px;padding:0 22px;border-radius:14px">Rechercher</button></form>' +
      '<div class="afv-docresults" data-afv-docresults><p class="afv2-desc">Chargement automatique des documents Dropbox…</p></div></section>';
    if (id === "rapports") return '<section class="afv2-card2">' + headHTML("Rapports",
        "Les rapports publiés pour les actionnaires.") +
      '<div class="afv2-rows">' +
      [["curve", "Rapport d’activité", "L’avancement d’AfriFlow, période par période."],
       ["calculator", "Rapport financier", "Les chiffres présentés aux actionnaires."]]
        .map(function (r) {
          return '<div class="afv2-row"><span class="r-ic">' + icon(r[0], 22) + '</span>' +
            '<span class="r-main"><b>' + r[1] + '</b><small>' + r[2] + '</small></span>' +
            '<span class="afv2-pill"><i></i>En formalisation</span></div>';
        }).join("") + '</div></section>';
    if (id === "attestation") return '<section class="afv2-card2">' + headHTML("Mon attestation AfriFlow",
        "Document généré automatiquement à partir de ton profil et de ton statut actuel, avec QR code de vérification.") +
      '<div data-afv-slot="attestation"></div>' +
      '<p class="afv2-desc" style="margin-top:14px">Cette attestation reflète le statut enregistré dans AfriFlow. ' +
      '<strong>Elle ne constitue pas un titre de propriété.</strong></p></section>';
    if (id === "infos") return '<section class="afv2-card2" aria-label="Mes informations privées">' +
      headHTML("Mes informations privées",
        "Date de naissance et passeport : visibles uniquement par toi (et un administrateur si nécessaire), jamais par les autres membres, jamais dans l’annuaire, la carte ou le QR.") +
      '<div data-afv-private-identity><button type="button" class="primary" data-afv-reveal-identity>Afficher ma date de naissance et mon passeport</button>' +
      '<p class="afv2-desc">Rien n’est chargé tant que tu ne cliques pas. Chaque consultation est journalisée côté serveur.</p></div></section>' +
      '<div data-afv-slot="infos"></div>';
    if (id === "parametres") return '<section class="afv2-card2">' + headHTML("Paramètres",
        "Tes réglages personnels dans AfriFlow.") +
      '<div class="afv2-param"><div class="p-main"><b>Apparence</b>' +
      '<small>Auto : verre vert nuit de 19h à 7h, le fond village reste inchangé.</small></div>' +
      '<div class="afv-theme" role="group" aria-label="Thème jour nuit">' +
      '<button type="button" data-afv-theme="light">' + icon("sun", 16) + 'Jour</button>' +
      '<button type="button" data-afv-theme="dark">' + icon("moon", 16) + 'Nuit</button>' +
      '<button type="button" data-afv-theme="auto">' + icon("auto", 16) + 'Auto</button></div></div>' +
      '<div class="afv2-param"><div class="p-main"><b>Langue de l’interface</b>' +
      '<small>La langue affichée dans ton espace.</small></div>' +
      '<span class="afv2-pill"><i></i>Français</span></div>' +
      '<div class="afv2-param"><div class="p-main"><b>Alertes assemblées et dividendes</b>' +
      '<small>Être prévenu quand une convocation ou un dividende est publié.</small></div>' +
      '<span class="afv2-pill"><i></i>En formalisation</span></div>' +
      '<div class="afv2-param"><div class="p-main"><b>Confidentialité</b>' +
      '<small>Ton téléphone, ton e-mail et ton adresse restent privés : seuls le nom, la fonction, ' +
      'la ville, le pays et l’avatar sont visibles dans l’annuaire.</small></div></div>' +
      '</section>';
    return "";
  }
  function showSub(main, id) {
    main.querySelectorAll(".afp3-nav button").forEach(function (b) {
      var on = b.dataset.afvSub === id;
      b.classList.toggle("on", on); b.setAttribute("aria-current", on ? "true" : "false");
    });
    main.querySelectorAll(".afv2-panel").forEach(function (p) {
      p.hidden = p.dataset.afvPanel !== id;
    });
    if (id === "documents" && (isAdmin() || memberMode() === "shareholder_approved")) loadOfficialDocuments(main);
  }

  function identityErrorCode(r) {
    var code = (r.data && r.data.error) || "";
    return code;
  }
  async function invokeIdentity(body) {
    if (!window.__sb?.functions?.invoke) throw Error("no_client");
    var r = await window.__sb.functions.invoke("afriflow-private-identity", { body: body });
    if (r.error || !r.data || r.data.error) {
      var code = identityErrorCode(r);
      if (!code && r.error && r.error.context && r.error.context.clone) {
        try { code = ((await r.error.context.clone().json()) || {}).error || ""; } catch (e2) {}
      }
      if (!code && r.error && /fetch|network/i.test(String(r.error.message || ""))) code = "network";
      throw Error(code || "unknown");
    }
    return r.data;
  }
  var UNMATCHED_REASONS = {
    no_candidate: "aucun compte ne correspond à ce nom",
    multiple_candidates: "plusieurs comptes possibles, choix manuel requis",
    conflict: "conflit avec des informations déjà enregistrées, rien écrasé",
    invalid: "date ou passeport illisible dans les statuts",
    error: "échec d’écriture côté serveur"
  };
  // Admin-only manual pairing: names from the statuts + account labels.
  // No birth date or passport value is ever rendered here.
  function renderUnmatched(host, data) {
    var box = host.querySelector("[data-afv-unmatched]");
    if (!box) return;
    var unmatched = Array.isArray(data.unmatched) ? data.unmatched : [];
    var accounts = Array.isArray(data.accounts) ? data.accounts : [];
    if (!unmatched.length) { box.innerHTML = ""; return; }
    box.innerHTML = '<p class="afv2-desc"><strong>Non appariés (' + unmatched.length +
      ')</strong> — choisis le bon compte pour chacun, puis « Apparier et importer ». ' +
      'Les suggestions ne sont jamais importées automatiquement.</p>' +
      unmatched.map(function (u, i) {
        var name = typeof u === "string" ? u : String(u.name || "");
        var reason = UNMATCHED_REASONS[u.reason] || "correspondance à confirmer";
        var suggested = {};
        (Array.isArray(u.candidates) ? u.candidates : []).forEach(function (c) { suggested[c.user_id] = true; });
        var ordered = accounts.slice().sort(function (a, b) {
          return (suggested[b.user_id] ? 1 : 0) - (suggested[a.user_id] ? 1 : 0);
        });
        var options = '<option value="">Choisir le compte…</option>' + ordered.map(function (a) {
          var label = String(a.label || "Compte sans nom") + (a.email ? " — " + a.email : "") +
            (suggested[a.user_id] ? " (suggestion)" : "") + (a.has_identity ? " (déjà importé)" : "");
          return '<option value="' + esc(a.user_id) + '"' + (a.has_identity ? " disabled" : "") +
            '>' + esc(label) + '</option>';
        }).join("");
        return '<div data-afv-unmatched-row style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:10px 0">' +
          '<span style="flex:1 1 220px"><strong>' + esc(name) + '</strong><br><small>' + esc(reason) + '</small></span>' +
          '<select data-afv-pair-account aria-label="Compte pour ' + esc(name) + '" style="flex:1 1 240px;min-height:44px">' + options + '</select>' +
          '<button type="button" class="primary" data-afv-pair-import data-afv-pair-name="' + esc(name) +
          '" style="min-height:44px">Apparier et importer</button>' +
          '<span class="afv2-desc" data-afv-pair-result aria-live="polite" style="flex:1 1 100%"></span></div>';
      }).join("");
  }
  async function pairImport(btn) {
    var row = btn.closest("[data-afv-unmatched-row]");
    if (!row || btn.disabled || !isAdmin()) return;
    var select = row.querySelector("[data-afv-pair-account]");
    var out = row.querySelector("[data-afv-pair-result]");
    var ownerId = select ? select.value : "";
    if (!ownerId) { if (out) out.textContent = "Choisis d’abord le compte correspondant."; return; }
    btn.disabled = true; btn.textContent = "Import en cours…";
    try {
      var data = await invokeIdentity({ action: "import_statuts_manual",
        name: btn.dataset.afvPairName || "", owner_id: ownerId });
      if (out) out.textContent = "Importé dans le dossier privé de " +
        String(data.account_label || "ce compte") + ".";
      btn.textContent = "Importé";
      if (select) select.disabled = true;
      var host = btn.closest("[data-afv-import-identity]");
      if (host) refreshPairing(host);
    } catch (e) {
      var code = String((e && e.message) || "unknown");
      if (out) out.textContent = code === "conflict"
        ? "Conflit : ce compte a déjà des informations différentes, rien n’a été écrasé."
        : "Échec de l’appariement. [code: " + code + "]";
      btn.disabled = false; btn.textContent = "Apparier et importer";
    }
  }
  // Admin-only correction of a wrong account choice. Shows statuts name
  // -> current account only; no birth date or passport value is rendered.
  function renderPaired(host, data) {
    var box = host.querySelector("[data-afv-paired]");
    if (!box) return;
    var paired = Array.isArray(data.paired) ? data.paired : [];
    var accounts = Array.isArray(data.accounts) ? data.accounts : [];
    if (!paired.length) { box.innerHTML = ""; return; }
    box.innerHTML = '<p class="afv2-desc"><strong>Appariés (' + paired.length +
      ')</strong> — si un compte a été choisi par erreur, choisis le bon compte ' +
      '(ou laisse « Dé-apparier seulement »), puis « Corriger l’appariement ». ' +
      'Chaque correction est journalisée côté serveur.</p>' +
      paired.map(function (u) {
        var name = String(u.name || "");
        var options = '<option value="">Dé-apparier seulement (sans ré-apparier)</option>' +
          accounts.filter(function (a) { return a.user_id !== u.user_id; })
          .map(function (a) {
            var label = String(a.label || "Compte sans nom") + (a.email ? " — " + a.email : "") +
              (a.has_identity ? " (déjà importé)" : "");
            return '<option value="' + esc(a.user_id) + '"' + (a.has_identity ? " disabled" : "") +
              '>' + esc(label) + '</option>';
          }).join("");
        return '<div data-afv-paired-row style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:10px 0">' +
          '<span style="flex:1 1 220px"><strong>' + esc(name) + '</strong><br><small>actuellement sur : ' +
          esc(String(u.label || "Compte sans nom") + (u.email ? " — " + u.email : "")) + '</small></span>' +
          '<select data-afv-repair-account aria-label="Nouveau compte pour ' + esc(name) +
          '" style="flex:1 1 240px;min-height:44px">' + options + '</select>' +
          '<button type="button" class="primary" data-afv-repair-pairing data-afv-repair-name="' + esc(name) +
          '" data-afv-repair-from="' + esc(u.user_id) +
          '" style="min-height:44px">Corriger l’appariement</button>' +
          '<span class="afv2-desc" data-afv-repair-result aria-live="polite" style="flex:1 1 100%"></span></div>';
      }).join("");
  }
  async function refreshPairing(host) {
    try {
      var data = await invokeIdentity({ action: "match_statuts" });
      renderUnmatched(host, data);
      renderPaired(host, data);
    } catch (e) { /* keep current lists; admin can re-run the analysis */ }
  }
  async function repairPairing(btn) {
    var row = btn.closest("[data-afv-paired-row]");
    var host = btn.closest("[data-afv-import-identity]");
    if (!row || !host || btn.disabled || !isAdmin()) return;
    var select = row.querySelector("[data-afv-repair-account]");
    var out = row.querySelector("[data-afv-repair-result]");
    var name = btn.dataset.afvRepairName || "";
    var toId = select ? select.value : "";
    var toLabel = toId && select.options[select.selectedIndex]
      ? select.options[select.selectedIndex].textContent : "";
    var question = toId
      ? "Déplacer l’identité privée de " + name + " vers " + toLabel +
        " ? Elle sera retirée du compte actuel. Aucune valeur ne sera affichée."
      : "Retirer l’identité privée de " + name +
        " du compte actuel, sans la ré-apparier ? Aucune valeur ne sera affichée.";
    if (!window.confirm(question)) return;
    btn.disabled = true; btn.textContent = "Correction en cours…";
    try {
      var data = await invokeIdentity({ action: "repair_statuts_pairing",
        name: name, from_owner_id: btn.dataset.afvRepairFrom || "", to_owner_id: toId });
      if (out) out.textContent = data.repaired
        ? "Corrigé : identité de " + name + " retirée de " +
          String(data.from_label || "l’ancien compte") + " et appariée à " +
          String(data.account_label || "le nouveau compte") + "."
        : "Dé-apparié : identité de " + name + " retirée de " +
          String(data.from_label || "ce compte") + ".";
      btn.textContent = "Corrigé";
      if (select) select.disabled = true;
      refreshPairing(host);
    } catch (e) {
      var code = String((e && e.message) || "unknown");
      var messages = {
        not_paired_here: "Cette identité n’est plus sur ce compte : rien n’a été retiré. Relance l’analyse.",
        conflict: "Conflit : le nouveau compte a déjà des informations différentes, rien n’a été déplacé.",
        audit_unavailable: "Journal d’audit indisponible (migration serveur à appliquer) : rien n’a été modifié.",
        repair_partial: "Identité retirée de l’ancien compte, mais ré-appariement échoué : ré-apparie-la depuis les non appariés.",
        forbidden: "Ton compte n’est pas reconnu administrateur par le serveur."
      };
      if (out) out.textContent = messages[code] ||
        ("Échec de la correction. [code: " + code + "]");
      btn.disabled = false; btn.textContent = "Corriger l’appariement";
      if (code === "repair_partial" || code === "not_paired_here") refreshPairing(host);
    }
  }
  async function importPrivateIdentity(btn, dryRun) {
    var host = btn.closest("[data-afv-import-identity]");
    if (!host || btn.disabled || !isAdmin()) return;
    var out = host.querySelector("[data-afv-import-result]");
    var originalLabel = dryRun ? "Afficher les non appariés" : "Importer naissance/passeports";
    btn.disabled = true; btn.textContent = dryRun ? "Analyse en cours…" : "Import en cours…";
    if (out) out.textContent = dryRun ? "Analyse des correspondances, sans rien importer…"
      : "Import sécurisé en cours depuis les statuts…";
    try {
      var data = await invokeIdentity({ action: dryRun ? "match_statuts" : "import_statuts" });
      var n = function (v) { var x = Number(v); return Number.isFinite(x) ? x : 0; };
      var unmatched = Array.isArray(data.unmatched) ? data.unmatched.length : n(data.unmatched);
      if (out) out.textContent = (dryRun ? "Analyse terminée : " : "Import terminé : ") +
        n(data.parsed) + " associés lus, " +
        (dryRun ? n(data.matched) + " correspondances uniques, " : n(data.imported) + " importés, ") +
        n(data.skipped) + " ignorés, " + n(data.conflicts) + " conflits, " +
        unmatched + " sans correspondance unique. " +
        "Chacun verra ses informations dans Profil → Mes informations.";
      renderUnmatched(host, data);
      renderPaired(host, data);
      btn.textContent = originalLabel;
    } catch (e) {
      var code = String((e && e.message) || "unknown");
      var reasons = {
        unauthorized: "session expirée : reconnecte-toi en administrateur puis réessaie",
        forbidden: "ton compte n’est pas reconnu administrateur par le serveur",
        identity_key_not_configured: "clé de chiffrement serveur non configurée (secret AFRIFLOW_IDENTITY_KEY)",
        dropbox_not_configured: "secrets Dropbox serveur manquants",
        dropbox_auth: "connexion Dropbox serveur refusée : reconnexion administrateur Dropbox nécessaire",
        statuts_parse: "PDF des statuts illisible côté serveur",
        statuts_parse_empty: "aucun associé lu dans le PDF des statuts (format à vérifier)",
        statuts_unavailable: "statuts inaccessibles côté serveur (ancienne fonction : redéploiement requis)",
        db_profiles: "lecture des profils impossible côté serveur",
        network: "fonction serveur injoignable depuis le navigateur (réseau ou redéploiement requis)",
        no_client: "connexion AfriFlow indisponible sur cette page",
        server_error: "erreur interne de la fonction serveur",
        unknown: "erreur inconnue"
      };
      var reason = reasons[code] || (/^dropbox_download_/.test(code)
        ? "fichier des statuts introuvable dans Dropbox (" + code.replace("dropbox_download_", "HTTP ") + ")"
        : reasons.unknown);
      if (out) out.textContent = "Import échoué : " + reason + ". [code: " + code + "] Aucune valeur sensible n’est affichée.";
      btn.textContent = dryRun ? "Afficher les non appariés" : "Réessayer l’import naissance/passeports";
    } finally {
      btn.disabled = false;
    }
  }
  async function revealPrivateIdentity(btn) {
    var host = btn.closest("[data-afv-private-identity]");
    if (!host || btn.disabled) return;
    btn.disabled = true; btn.textContent = "Chargement sécurisé…";
    try {
      if (!window.__sb?.functions?.invoke) throw Error("Connexion indisponible");
      var r = await window.__sb.functions.invoke("afriflow-private-identity", { body: { action: "read" } });
      if (r.error || !r.data || r.data.error) throw Error("Lecture indisponible");
      if (!r.data.found) {
        host.innerHTML = '<p class="afv2-desc">Pas encore importé : aucune date de naissance ni aucun passeport n’est encore rattaché à ton compte.</p>';
        return;
      }
      var birth = r.data.birth_date ? String(r.data.birth_date).split("-").reverse().join("/") : "Non renseignée";
      host.innerHTML = '<dl class="afv2-dl">' +
        '<div><dt>Date de naissance</dt><dd>' + esc(birth) + '</dd></div>' +
        '<div><dt>Passeport / CNIB</dt><dd>' + esc(r.data.passport || "Non renseigné") + '</dd></div></dl>' +
        '<p class="afv2-desc">Visible uniquement par toi. Ne partage pas cette capture.</p>';
    } catch (e) {
      btn.disabled = false; btn.textContent = "Réessayer l’affichage sécurisé";
    }
  }
  function injectProfile() {
    hideEmojis(document.getElementById("profilePanel"));
    var main = document.getElementById("profileMain");
    if (!main) return;
    if (main.querySelector(".afp3-layout")) return; // déjà transformé
    var grid = main.querySelector(".profile-grid");
    if (!grid) { main.classList.add("afv-main"); return; } // annuaire / chargement
    var tabs = main.querySelector(".profile-tabs");
    var certs = grid.querySelector("#pfCertificates");
    main.classList.add("afv-main");
    var shell = document.createElement("div");
    shell.className = "afp3-shell";
    var EXTRA = [["dividendes"],["rapports"],["attestation"]];
    shell.innerHTML = '<div class="afp3-layout"><aside class="afp3-rail">' + railIdHTML() +
      '<nav class="afp3-nav" aria-label="Sections du profil">' +
      SUBS.map(function (x) {
        return '<button type="button" data-afv-sub="' + x[0] + '" aria-current="false">' +
          icon(x[2], 20) + '<span>' + x[1] + '</span></button>';
      }).join("") + '</nav>' +
      '<p class="afp3-slogan">Du territoire africain<br>vers le monde</p></aside>' +
      '<div class="afp3-content">' +
      SUBS.concat(EXTRA).map(function (x) {
        return '<div class="afv2-panel" data-afv-panel="' + x[0] + '" hidden>' + panelHTML(x[0]) + '</div>';
      }).join("") + '</div></div>';
    /* Rebrancher l'existant : formulaire complet dans Mes infos,
       attestation officielle dans l’onglet Attestation. */
    var infosSlot = shell.querySelector('[data-afv-slot="infos"]');
    if (infosSlot) infosSlot.appendChild(grid);
    var attestSlot = shell.querySelector('[data-afv-slot="attestation"]');
    if (attestSlot && certs) attestSlot.appendChild(certs);
    main.innerHTML = "";
    if (tabs) main.appendChild(tabs);
    main.appendChild(shell);
    updatePortraitControls();
    hideEmojis(main);
    var card = shell.querySelector("#afvCard");
    if (card) {
      var controls=shell.querySelector("[data-af-card-sharing]");
      if(controls&&window.AfriMemberCardSharing){
        window.AfriMemberCardSharing(controls,card,async function(body){
          if(!window.__sb)throw Error("Connexion indisponible.");
          var result=await window.__sb.functions.invoke("afriflow-member-card",{body:body});
          if(result.error){
            var detail=null;try{detail=await result.error.context.json();}catch(_error){}
            throw Error(detail&&detail.error||"Vérification indisponible.");
          }
          return result.data;
        });
      }
      var front=card.querySelector(".afv2-front"),back=card.querySelector(".afv2-back");
      var toggle = function () {
        var flipped=card.classList.toggle("flipped");
        card.setAttribute("aria-pressed",String(flipped));
        card.setAttribute("aria-label",flipped?"Carte de membre AfriFlow. Toucher pour voir le recto":"Carte de membre AfriFlow. Toucher pour voir le verso");
        if(front){front.toggleAttribute("inert",flipped);front.setAttribute("aria-hidden",String(flipped));}
        if(back){back.toggleAttribute("inert",!flipped);back.setAttribute("aria-hidden",String(!flipped));}
      };
      card.addEventListener("click",function(e){
        if(e.target instanceof Element && e.target.closest("button,a,input,select,textarea,[data-afv-retry]"))return;
        toggle();
      });
      card.addEventListener("keydown", function (e) {
        if(e.target!==card)return;
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); }
      });
    }
    shell.querySelectorAll("[data-afv-sub]").forEach(function (b) {
      b.addEventListener("click", function () { showSub(main, b.dataset.afvSub); });
    });
    shell.addEventListener("click", function (e) {
      var reveal = e.target.closest && e.target.closest("[data-afv-reveal-identity]");
      if (reveal) { revealPrivateIdentity(reveal); return; }
      var pairBtn = e.target.closest && e.target.closest("[data-afv-pair-import]");
      if (pairBtn) { pairImport(pairBtn); return; }
      var repairBtn = e.target.closest && e.target.closest("[data-afv-repair-pairing]");
      if (repairBtn) { repairPairing(repairBtn); return; }
      var matchBtn = e.target.closest && e.target.closest("[data-afv-match-statuts]");
      if (matchBtn) { importPrivateIdentity(matchBtn, true); return; }
      var importBtn = e.target.closest && e.target.closest("[data-afv-import-statuts]");
      if (importBtn) { importPrivateIdentity(importBtn, false); return; }
      var b = e.target.closest && e.target.closest("[data-afv-goto]");
      if (!b) return;
      showSub(main, b.dataset.afvGoto);
      var panel = document.getElementById("profilePanel");
      if (panel) panel.scrollTop = 0;
    });
    shell.querySelectorAll(".afv-theme button").forEach(function (b) {
      b.addEventListener("click", function () {
        if (window.AfriAppearance) window.AfriAppearance.set(b.dataset.afvTheme);
        else try { localStorage.setItem(THEME_KEY, b.dataset.afvTheme); } catch (e) {}
        applyTheme();
      });
    });
    showSub(main, "overview");
    applyTheme();
  }
  var promoTimer=null;
  function injectSidePromo() {
    var adm = document.getElementById("admBox");
    if (!adm || document.getElementById("afvSidePromo")) return;
    var promo = document.createElement("div");
    promo.id = "afvSidePromo"; promo.className = "afv-side-promo";
    promo.setAttribute("role", "button"); promo.setAttribute("aria-label", "Ouvrir mon profil");
    promo.innerHTML =
      '<div class="afv-promo-slide on"><div class="afv-mini-wrap"><div class="afv-mini-match">' + miniCardHTML() + "</div></div></div>";
    adm.parentNode.insertBefore(promo, adm);
    promo.addEventListener("click", function () {
      var b = document.getElementById("profileOpen"); if (b) b.click();
    });
  }
  function upgradeLogo() {
    var src = document.querySelector("#afHomeLogoPlayer source");
    if (src && !src.dataset.afvHd && !document.getElementById("afHomeLogoPlayer")?.hasAttribute("data-playing")) {
      src.dataset.afvHd = "1";
      src.srcset = "afriflow-accueil-mobile-hd.webp?v=ee517ebc5a";
      // L’animation HD reste opt-in, même pour l’administrateur.
      src.media = "not all";
      var img = document.querySelector("#afHomeLogoPlayer img");
      if (img) img.style.width = "min(280px,80vw)";

    }
  }

  // Reuse the locally saved card portrait in this signed-in user's greeting.
  // Never update the profile/directory record or replace its fallback DOM.
  var greetingPhotoOwner = "", failedGreetingPhoto = "";
  function restoreGreetingPhoto(host) {
    if (!host) return;
    host.querySelector("[data-afv-greeting-photo]")?.remove();
    host.classList.remove("afv-greeting-card-ready");
  }
  function syncGreetingPhoto() {
    var host = document.getElementById("sideAvatar");
    if (!host) return;
    var image = activeCardPhoto(), remote = hasSharedCrop() && !localCropPending;
    var owner = String(window.loggedUserEmail || "").trim().toLowerCase();
    if (window.AfriAvatar?.isGenerated(ownProfileAvatar()) || !isAdmin() || !owner || !cardImageData(image) || (host.dataset.profileOwner && host.dataset.profileOwner !== owner)) {
      restoreGreetingPhoto(host); return;
    }
    if (!remote && !greetingPhotoOwner) greetingPhotoOwner = owner;
    if ((!remote && greetingPhotoOwner !== owner) || failedGreetingPhoto === image) {
      restoreGreetingPhoto(host); return;
    }
    var next = host.querySelector("[data-afv-greeting-photo]");
    if (next && next.getAttribute("src") === image) return;
    restoreGreetingPhoto(host);
    next = document.createElement("img");
    next.alt = "";
    next.setAttribute("aria-hidden", "true");
    next.setAttribute("data-afv-greeting-photo", "");
    var src = image;
    next.addEventListener("load", function () {
      if (next.parentNode === host && isAdmin() && src === activeCardPhoto() && owner === String(window.loggedUserEmail || "").trim().toLowerCase())
        host.classList.add("afv-greeting-card-ready");
    }, {once:true});
    next.addEventListener("error", function () {
      failedGreetingPhoto = src;
      if (next.parentNode === host) restoreGreetingPhoto(host);
    }, {once:true});
    host.appendChild(next);
    next.src = src;
  }
  function ensureSideAvatar() {
    var panel = document.getElementById("profilePanel");
    if (document.body.classList.contains("af-profile-open") &&
        (!panel || !panel.classList.contains("open")))
      document.body.classList.remove("af-profile-open");
    var a = document.getElementById("sideAvatar");
    if (!a) return;
    var img = a.querySelector("img:not([data-afv-greeting-photo])");
    if (img && !img.dataset.afvGuard) {
      img.dataset.afvGuard = "1";
      img.addEventListener("error", function () { avatarFallback(a); });
      if (img.complete && img.src && !img.naturalWidth) avatarFallback(a);
    }
    if (!img && !a.querySelector("svg,.afv-avatar-fallback")) avatarFallback(a);
  }
  function avatarFallback(a) {
    if (a.querySelector(".afv-avatar-fallback")) return;
    var initials = memberName().split(/\s+/).map(function (w) { return w[0]; })
      .join("").slice(0, 2).toUpperCase() || "A";
    a.innerHTML = '<span class="afv-avatar-fallback" aria-hidden="true">' +
      esc(initials) + "</span>";
  }
  var identitySig = "";
  function refreshIdentity() {
    syncGreetingPhoto();
    var img = document.querySelector("#sideAvatar img:not([data-afv-greeting-photo])");
    var selected=ownProfileAvatar();
    var sig = displayName() + "|" + activeCardCut() + "|" + (window.AfriAvatar?.isGenerated(selected)?selected:(activeCardPhoto()||selected));
    if (sig === identitySig) return;
    identitySig = sig;
    /* Avatar/nom arrivés après coup : carte recto, verso et mini-carte à
       jour, jamais l'initiale « A » ni « Administrateur » à la place du nom.
       On re-rend aussi si le DOM affiche encore un ancien nom. */
    document.querySelectorAll(".afv-mini-match").forEach(function (f) {
      f.innerHTML = miniCardHTML();
    });
    document.querySelectorAll("#afvCard .afv2-front").forEach(function (f) {
      var hand = f.querySelector(".afv2-hand");
      f.innerHTML = cardFrontHTML();
      if (hand) f.appendChild(hand);
    });
    document.querySelectorAll("[data-af-admin-capsule]").forEach(capsuleAdminFront);
    document.querySelectorAll("[data-afv-backfields]").forEach(function (el) {
      el.innerHTML = backFieldsHTML();
    });
  }
  var photoInput = null;
  function ensurePhotoInput() {
    if (photoInput) return photoInput;
    photoInput = document.createElement("input");
    photoInput.type = "file";
    photoInput.accept = "image/png,image/jpeg,image/webp";
    photoInput.hidden = true;
    photoInput.setAttribute("aria-label", "Charger votre photo professionnelle");
    document.body.appendChild(photoInput);
    photoInput.addEventListener("change", function () {
      var f = photoInput.files && photoInput.files[0];
      photoInput.value = "";
      if (f) loadCardPhoto(f);
    });
    return photoInput;
  }
  /* v17 — rogner la photo professionnelle au chargement : cadre au
     ratio de la zone photo de la carte (3/3,85), déplacer au doigt ou
     à la souris, zoomer, Valider / Annuler. Carte uniquement. */

  /* v23 — effet remove BG local : segmentation du personnage dans le
     navigateur (MediaPipe Selfie Segmentation, version épinglée sur
     jsDelivr, déjà autorisé par la CSP). La photo n'est JAMAIS envoyée
     à un service tiers : seul le modèle est téléchargé. Échec ou
     dépassement de délai -> null, repli fondu radial de la carte. */
  var segPromise = null;
  function loadSegmenter() {
    if (segPromise) return segPromise;
    segPromise = new Promise(function (resolve, reject) {
      var base = "https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation@0.1.1675465747/";
      var sc = document.createElement("script");
      sc.src = base + "selfie_segmentation.js";
      sc.onload = function () {
        try {
          var seg = new window.SelfieSegmentation({
            locateFile: function (f) { return base + f; } });
          seg.setOptions({ modelSelection: 0 });
          resolve(seg);
        } catch (e) { reject(e); }
      };
      sc.onerror = reject;
      document.head.appendChild(sc);
    });
    return segPromise;
  }
  /* v25 — bords invisibles : le masque MediaPipe brut laisse un contour
     dur et une frange du fond clair (« on sent vraiment les
     bords », rectangle haut/gauche/droite sur l'ancienne photo).
     Traitement : seuil doux (érosion légère + feather large), flou
     alpha, décontamination des franges (retrait de la couleur du fond
     estimée aux coins), fondu progressif bas/épaules et des quatre
     côtés pour qu'aucun rectangle ne puisse subsister. */
  function smoothstep(a, b, x) {
    var t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  }
  function softenCutout(src, maskCanvas) {
    var w = src.width, h = src.height;
    var out = document.createElement("canvas"); out.width = w; out.height = h;
    var octx = out.getContext("2d");
    octx.drawImage(src, 0, 0);
    var img = octx.getImageData(0, 0, w, h), d = img.data;
    var md = maskCanvas.getContext("2d").getImageData(0, 0, w, h).data;
    /* Couleur du fond estimée aux quatre coins (franges à retirer). */
    var bg = [0, 0, 0], corners = [0, (w - 1) * 4, (h - 1) * w * 4,
      ((h - 1) * w + w - 1) * 4];
    corners.forEach(function (p) { bg[0] += d[p] / 4; bg[1] += d[p + 1] / 4; bg[2] += d[p + 2] / 4; });
    for (var y = 0; y < h; y++) {
      /* Fondu bas/épaules très progressif + sécurité haut/gauche/droite. */
      var fy = 1 - smoothstep(h * 0.66, h * 0.99, y);
      var ty = smoothstep(0, h * 0.05, y);
      for (var x = 0; x < w; x++) {
        var i = (y * w + x) * 4;
        var v = (md[i] / 255) * (md[i + 3] / 255);
        var a = smoothstep(0.44, 0.80, v); /* érosion + feather large */
        var fx = smoothstep(0, w * 0.06, x) * (1 - smoothstep(w * 0.94, w, x));
        a *= fy * ty * fx;
        if (a > 0.003 && a < 0.97) {
          /* Décontamination : retirer la part du fond clair dans la frange. */
          for (var c = 0; c < 3; c++)
            d[i + c] = Math.max(0, Math.min(255, (d[i + c] - (1 - a) * bg[c]) / a));
        }
        d[i + 3] = Math.round(a * 255);
      }
    }
    octx.putImageData(img, 0, 0);
    /* Flou alpha final large : aucun contour dur, aucun halo. */
    var soft = document.createElement("canvas"); soft.width = w; soft.height = h;
    var sctx = soft.getContext("2d");
    try { sctx.filter = "blur(3px)"; } catch (e) {}
    sctx.drawImage(out, 0, 0);
    return soft;
  }

  /* v28 — mélange garanti SANS modèle : le fond studio clair/blanc de la
     photo portrait est rendu transparent par propagation depuis les bords
     (flood-fill) sur les pixels clairs peu saturés proches de la couleur
     des coins. La chemise claire entourée par le costume/la peau n'est pas
     touchée car non reliée au bord. Alpha progressif + décontamination +
     fondu bas : aucun carré blanc perceptible, même si MediaPipe échoue
     (CSP sans wasm-unsafe-eval, modèle bloqué, délai). 100 % local. */
  function blendLightBackground(src) {
    var w = src.width, h = src.height, n = w * h;
    var out = document.createElement("canvas"); out.width = w; out.height = h;
    var octx = out.getContext("2d");
    octx.drawImage(src, 0, 0);
    var img = octx.getImageData(0, 0, w, h), d = img.data;
    /* Couleur du fond : médiane des pixels de bord. */
    var rs = [], gs = [], bs = [];
    for (var x = 0; x < w; x += 4) { rs.push(d[x*4]); gs.push(d[x*4+1]); bs.push(d[x*4+2]);
      var b = ((h-1)*w+x)*4; rs.push(d[b]); gs.push(d[b+1]); bs.push(d[b+2]); }
    for (var y = 0; y < h; y += 4) { var l = y*w*4, r = (y*w+w-1)*4;
      rs.push(d[l], d[r]); gs.push(d[l+1], d[r+1]); bs.push(d[l+2], d[r+2]); }
    var med = function (a) { a.sort(function (p, q) { return p - q; }); return a[a.length >> 1]; };
    var bg = [med(rs), med(gs), med(bs)];
    var bgLum = (bg[0] + bg[1] + bg[2]) / 3;
    if (bgLum < 150) return null; /* fond pas clair : ne pas dégrader */
    /* Score "fond" par pixel : clair, peu saturé, proche de la couleur bord. */
    var score = new Float32Array(n);
    for (var i = 0; i < n; i++) {
      var p = i * 4, R = d[p], G = d[p+1], B = d[p+2];
      var mx = Math.max(R, G, B), mn = Math.min(R, G, B);
      var lum = (R + G + B) / 3, sat = mx - mn;
      var dist = Math.sqrt((R-bg[0])*(R-bg[0]) + (G-bg[1])*(G-bg[1]) + (B-bg[2])*(B-bg[2]));
      score[i] = smoothstep(198, 242, lum) * (1 - smoothstep(14, 45, sat)) *
                 (1 - smoothstep(28, 72, dist));
    }
    /* Propagation depuis les quatre bords à travers les pixels "fond". */
    var reach = new Uint8Array(n), queue = new Int32Array(n), qh = 0, qt = 0;
    var seed = function (i) { if (!reach[i] && score[i] > 0.18) { reach[i] = 1; queue[qt++] = i; } };
    for (var sx = 0; sx < w; sx++) { seed(sx); seed((h-1)*w+sx); }
    for (var sy = 0; sy < h; sy++) { seed(sy*w); seed(sy*w+w-1); }
    while (qh < qt) {
      var cur = queue[qh++], cx = cur % w, cy = (cur / w) | 0;
      if (cx > 0) seed(cur - 1);
      if (cx < w - 1) seed(cur + 1);
      if (cy > 0) seed(cur - w);
      if (cy < h - 1) seed(cur + w);
    }
    var reached = 0;
    for (var j = 0; j < n; j++) {
      var q = j * 4, a = 1;
      if (reach[j]) { reached++; a = 1 - smoothstep(0.18, 0.75, score[j]); }
      var yy = (j / w) | 0;
      a *= 1 - smoothstep(h * 0.70, h * 0.99, yy); /* fondu bas/épaules */
      if (a > 0.003 && a < 0.97) {
        for (var c = 0; c < 3; c++)
          d[q+c] = Math.max(0, Math.min(255, (d[q+c] - (1-a)*bg[c]) / a));
      }
      d[q+3] = Math.round(Math.min(d[q+3] / 255, a) * 255);
    }
    if (reached < n * 0.04) return null; /* pas de fond clair relié aux bords */
    octx.putImageData(img, 0, 0);
    var soft = document.createElement("canvas"); soft.width = w; soft.height = h;
    var sctx = soft.getContext("2d");
    try { sctx.filter = "blur(2px)"; } catch (e) {}
    sctx.drawImage(out, 0, 0);
    return soft;
  }
  function cutoutPerson(src) {
    return Promise.race([
      loadSegmenter().then(function (seg) {
        return new Promise(function (resolve) {
          seg.onResults(function (res) {
            try {
              var w = src.width, h = src.height;
              var mask = document.createElement("canvas");
              mask.width = w; mask.height = h;
              mask.getContext("2d").drawImage(res.segmentationMask, 0, 0, w, h);
              resolve(softenCutout(src, mask));
            } catch (e) { resolve(null); }
          });
          seg.send({ image: src }).catch(function () { resolve(null); });
        });
      }),
      new Promise(function (resolve) { setTimeout(function () { resolve(null); }, 8000); })
    ]).then(function (cut) {
      /* v28 : repli garanti fond clair fondu, jamais de carré blanc. */
      return cut || blendLightBackground(src);
    }).catch(function () { return blendLightBackground(src); });
  }
  /* v25 — ancienne photo déjà stockée : détourage automatique local au
     chargement du profil (clé détourage absente), ou adoucissement des
     bords d'un détourage v23 déjà stocké. Sans obliger à recharger la
     photo, jamais d'envoi tiers, avatar jamais touché, une seule fois. */
  var storedPhotoTried = false;
  function upgradeStoredPhoto(force) {
    if (!customPhoto || (storedPhotoTried && !force)) return;
    var blended = false;
    try { blended = localStorage.getItem(PHOTO_BLEND_KEY) === "1"; } catch (e) {}
    /* v28 : retraiter une fois toute photo non détourée, y compris si un
       échec passé avait écrit CUT_KEY="0" (bug qui bloquait v25 chez
       carré blanc toujours visible). */
    if (!force && (customPhotoCut || blended)) return;
    storedPhotoTried = true;
    photoBlendState = "working"; identitySig = ""; refreshIdentity();
    var im = new Image();
    im.onload = function () {
      var scale = Math.min(1, 480 / im.width);
      var c = document.createElement("canvas");
      c.width = Math.round(im.width * scale); c.height = Math.round(im.height * scale);
      c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
      var originalPhoto = customPhoto;
      cutoutPerson(c).then(function (cut) {
        if (customPhoto !== originalPhoto || document.getElementById("afvCrop")) {
          photoBlendState = ""; return;
        }
        if (!cut) {
          photoBlendState = "fallback";
          try { localStorage.setItem(PHOTO_BLEND_KEY, "1"); } catch (e) {}
          identitySig = ""; refreshIdentity();
          return;
        }
        try {
          var url = cut.toDataURL("image/webp", 0.88);
          if (url.indexOf("data:image/webp") !== 0) url = cut.toDataURL("image/png");
          photoBlendState = "done";
          applyCardPhoto(url, true);
          if (window.toast) toast("Fond de votre photo fondu dans la carte, personnage seul visible. Votre avatar reste inchangé.");
        } catch (e) { photoBlendState = "fallback"; }
      });
    };
    im.onerror = function () { photoBlendState = "fallback"; };
    im.src = customPhoto;
  }
  function openCropper(file) {
    var r = new FileReader();
    r.onload = function () {
      var im = new Image();
      im.onload = function () { showCropper(im); };
      im.onerror = function () { if (window.toast) toast("Photo illisible."); };
      im.src = r.result;
    };
    r.onerror = function () { if (window.toast) toast("Lecture de la photo impossible."); };
    r.readAsDataURL(file);
  }
  function recropCardPhoto(trigger) {
    var stored = loadCropSource(), im = new Image(), owner = cropSourceKey();
    var editingPhoto = activeCardPhoto();
    if (editingPhoto !== customPhoto) stored = null;
    im.onload = function () {
      if (isAdmin() && owner === cropSourceKey() && editingPhoto === activeCardPhoto())
        showCropper(im, stored, trigger, true);
    };
    im.onerror = function () {
      if (stored) {
        stored = null; im.src = editingPhoto;
      } else if (window.toast) toast("Photo illisible. Vous pouvez choisir une autre photo.");
    };
    im.src = stored ? stored.image : editingPhoto;
  }
  function showCropper(im, stored, trigger, existing) {
    if (!isMemberProfile()) return;
    closeCropper(false);
    var editorOwner = cropSourceKey();
    var box = document.createElement("div");
    box.className = "afv-crop"; box.id = "afvCrop";
    box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-label", "Rogner votre photo professionnelle");
    box.innerHTML =
      '<div class="afv-crop-card"><h3>Rogner votre photo professionnelle</h3>' +
      '<p>Déplacez la photo et zoomez pour la cadrer comme sur la carte.</p>' +
      '<div class="afv-crop-frame" tabindex="0" aria-label="Déplacer la photo avec les flèches"><img alt=""></div>' +
      '<label class="afv-crop-zoom">Zoom<input type="range" min="1" max="3" step="0.01" value="1"></label>' +
      '<label class="afv-crop-cut"><input type="checkbox" checked> Détourer le personnage (effet remove BG, fond fondu dans la carte, traitement local dans votre navigateur, photo jamais envoyée)</label>' +
      (existing ? '<button type="button" data-afv-crop="replace">Choisir une autre photo</button>' : '') +
      '<div class="afv-crop-actions"><button type="button" data-afv-crop="cancel">Annuler</button>' +
      '<button type="button" class="primary" data-afv-crop="ok">Valider</button></div></div>';
    document.body.appendChild(box);
    var frame = box.querySelector(".afv-crop-frame"),
        img = frame.querySelector("img"),
        range = box.querySelector("input[type=range]"),
        st = { zoom: 1, x: 0, y: 0 };
    frame.style.aspectRatio = "1 / 1.08";
    box.afvReturnFocus = trigger || document.activeElement;
    var cutToggle = box.querySelector(".afv-crop-cut input");
    if (existing) cutToggle.checked = stored ? stored.cut === true : false;
    if (stored) {
      st.zoom = Math.max(1, Math.min(3, Number(stored.zoom) || 1));
      st.x = (Number(stored.x) || 0) * frame.clientWidth;
      st.y = (Number(stored.y) || 0) * frame.clientHeight;
      range.value = st.zoom;
    } else if (existing) {
      var baseFit = Math.max(frame.clientWidth / im.naturalWidth, frame.clientHeight / im.naturalHeight);
      st.y = (im.naturalHeight * baseFit - frame.clientHeight) * 0.2;
    }
    img.src = im.src; img.draggable = false;
    function geom() {
      var fw = frame.clientWidth, fh = frame.clientHeight,
          base = Math.max(fw / im.width, fh / im.height),
          scale = base * st.zoom, w = im.width * scale, h = im.height * scale;
      st.x = Math.max(-(w - fw) / 2, Math.min((w - fw) / 2, st.x));
      st.y = Math.max(-(h - fh) / 2, Math.min((h - fh) / 2, st.y));
      return { fw: fw, fh: fh, scale: scale, w: w, h: h };
    }
    function paint() {
      var g = geom();
      img.style.width = g.w + "px"; img.style.height = g.h + "px";
      img.style.left = (g.fw / 2 - g.w / 2 + st.x) + "px";
      img.style.top = (g.fh / 2 - g.h / 2 + st.y) + "px";
    }
    paint();
    range.focus();
    frame.addEventListener("keydown", function (e) {
      var move = {ArrowLeft:[-6,0],ArrowRight:[6,0],ArrowUp:[0,-6],ArrowDown:[0,6]}[e.key];
      if (!Array.isArray(move)) return;
      e.preventDefault(); st.x += move[0]; st.y += move[1]; paint();
    });
    box.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closeCropper(); }
    });
    range.addEventListener("input", function () { st.zoom = parseFloat(range.value) || 1; paint(); });
    var drag = null;
    frame.addEventListener("pointerdown", function (e) {
      drag = { px: e.clientX, py: e.clientY, x: st.x, y: st.y };
      frame.setPointerCapture(e.pointerId);
    });
    frame.addEventListener("pointermove", function (e) {
      if (!drag) return;
      st.x = drag.x + e.clientX - drag.px;
      st.y = drag.y + e.clientY - drag.py;
      paint();
    });
    ["pointerup", "pointercancel"].forEach(function (ev) {
      frame.addEventListener(ev, function () { drag = null; });
    });
    frame.addEventListener("wheel", function (e) {
      e.preventDefault();
      st.zoom = Math.max(1, Math.min(3, st.zoom * (e.deltaY < 0 ? 1.08 : 0.93)));
      range.value = st.zoom; paint();
    }, { passive: false });
    box.addEventListener("click", function (e) {
      var b = e.target.closest("[data-afv-crop]");
      if (e.target === box || (b && b.dataset.afvCrop === "cancel")) closeCropper();
      if (b && b.dataset.afvCrop === "replace") { ensurePhotoInput().click(); return; }
      if (b && b.dataset.afvCrop === "ok") {
        var g = geom(), outW = 480, outH = Math.round(480 * g.fh / g.fw),
            c = document.createElement("canvas");
        c.width = outW; c.height = outH;
        var k = outW / g.fw;
        c.getContext("2d").drawImage(im,
          (g.fw / 2 - g.w / 2 + st.x) * k, (g.fh / 2 - g.h / 2 + st.y) * k,
          g.w * k, g.h * k);
        var wantCut = box.querySelector(".afv-crop-cut input").checked;
        b.disabled = true; b.textContent = wantCut ? "Détourage…" : "Validation…";
        (wantCut ? cutoutPerson(c) : Promise.resolve(null)).then(function (cut) {
          try {
            if (!box.isConnected || !isAdmin() || editorOwner !== cropSourceKey()) return;
            var url = cardPhotoData(cut || c);
            var retainCut = existing && (stored ? stored.sourceCut === true : activeCardCut());
            var saved = applyCardPhoto(url, !!cut || retainCut, !wantCut, true);
            if (saved) storeCropSource(im, st, g, wantCut, editorOwner, stored && stored.image, retainCut);
            closeCropper();
            if (window.toast) toast(!saved
              ? "Photo affichée sur votre carte, mais le navigateur n'a pas pu l'enregistrer (stockage plein ou bloqué) : elle disparaîtra au rechargement."
              : cut
              ? "Personnage détouré (traitement local) et enregistré sur votre carte uniquement. Votre avatar reste inchangé."
              : wantCut
              ? "Fond clair fondu dans la carte et photo enregistrée sur votre carte uniquement. Votre avatar reste inchangé."
              : "Photo professionnelle rognée et enregistrée sur votre carte de membre uniquement. Votre avatar reste inchangé.");
          } catch (err) {
            b.disabled = false; b.textContent = "Valider";
            if (window.toast) toast("La photo n'a pas pu être appliquée à la carte. Réessayez avec une autre photo.");
          }
        });
      }
    });
  }
  function closeCropper(restore) {
    var b = document.getElementById("afvCrop");
    if (!b) return;
    var last = b.afvReturnFocus;
    b.remove();
    if (restore !== false) {
      var target = last && last.isConnected ? last : document.querySelector("#afvCard .afv2-front [data-afv-photo]");
      if (target) target.focus({preventScroll:true});
    }
  }
  function loadCardPhoto(file) { openCropper(file); }
  document.addEventListener("click", function (e) {
    var retry = e.target && e.target.closest ? e.target.closest("[data-afv-retry]") : null;
    if (retry && isMemberProfile()) {
      e.preventDefault(); e.stopPropagation();
      storedPhotoTried = false; upgradeStoredPhoto(true); return;
    }
    var btn = e.target && e.target.closest ? e.target.closest("[data-afv-photo]") : null;
    if (!btn || !isMemberProfile()) return;
    e.preventDefault(); e.stopPropagation();
    if (activeCardPhoto()) recropCardPhoto(btn);
    else ensurePhotoInput().click();
  }, true);

  function escH(x){return String(x||"").replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
  var docResults=[], docLoaded=false, docLoading=false;
  function renderDocs(box,type,q){
    var list=docResults.filter(function(x){return (!type||x.type===type)&&(!q||(x.name+" "+x.path).toLowerCase().indexOf(q.toLowerCase())>=0)});
    if(!list.length){box.innerHTML='<p class="afv2-desc">'+(isAdmin()?'Aucun document trouvé'+(q?' pour « '+escH(q)+' »':'')+(type?' dans ce type':'')+'.':'Aucun document partagé pour le moment. Un administrateur doit partager un document pour qu’il apparaisse ici.')+'</p>';return}
    box.innerHTML='<p class="afv2-desc">'+list.length+(isAdmin()?' document(s) Dropbox':' document(s) partagé(s) aux associés')+'</p>'+list.map(function(x){
      var i=docResults.indexOf(x);
      var shareBtn="";
      if(isAdmin()){
        if(x.sensitive)shareBtn='<button type="button" disabled title="Document sensible : partage bloqué">Sensible — non partageable</button>';
        else if(x.shared)shareBtn='<button type="button" data-afv-docshare="'+i+'" style="background:#0b5d3b;color:#fff;font-weight:800">Partagé aux associés — Retirer</button>';
        else shareBtn='<button type="button" data-afv-docshare="'+i+'">Partager aux associés</button>';
      }
      return '<div class="afv2-row"><span class="r-main"><b>'+escH(x.name)+'</b><small>'+escH(x.path)+(x.shared?' · Partagé aux associés':'')+'</small></span>'+
      '<button type="button" data-afv-docview="'+i+'">Voir</button>'+
      '<button type="button" data-afv-docdl="'+i+'">Télécharger</button>'+shareBtn+'</div>'}).join("");
  }
  function loadOfficialDocuments(main){
    var box=(main||document).querySelector("[data-afv-docresults]"); if(!box||docLoading)return;
    if(docLoaded){renderDocs(box,"","");return}
    if(!window.__sb){box.innerHTML='<p class="afv2-desc">Session indisponible, recharge la page.</p>';return}
    docLoading=true; box.innerHTML='<p class="afv2-desc">'+(isAdmin()?'Chargement automatique des documents Dropbox…':'Chargement des documents partagés…')+'</p>';
    window.__sb.functions.invoke("afriflow-dropbox-admin",{body:{action:isAdmin()?"list":"shared_list"}}).then(function(r){
      docLoading=false;
      if(r.error||!r.data||r.data.error){box.innerHTML='<p class="afv2-desc">Documents indisponibles : fonction afriflow-dropbox-admin à redéployer (et table des documents partagés à créer), puis recharge.</p>';return}
      docResults=r.data.results||[]; docLoaded=true; renderDocs(box,"","");
      if(isAdmin()&&r.data.sharedKnown===false)box.insertAdjacentHTML("afterbegin",'<p class="afv2-desc">Partage indisponible : la table des documents partagés n’est pas encore créée dans Supabase.</p>');
    }).catch(function(){docLoading=false;box.innerHTML='<p class="afv2-desc">Liste Dropbox indisponible pour le moment.</p>'});
  }
  document.addEventListener("submit",function(e){
    var f=e.target.closest&&e.target.closest("[data-afv-docsearch]"); if(!f||!(isAdmin()||memberMode()==="shareholder_approved"))return;
    e.preventDefault();
    var q=f.q.value.trim(), type=f.type.value, box=f.parentElement.querySelector("[data-afv-docresults]");
    if(!docLoaded){loadOfficialDocuments(f.parentElement);return}
    renderDocs(box,type,q);
  });
  function fetchDoc(i){return window.__sb.functions.invoke("afriflow-dropbox-admin",{body:{action:"preview",path:docResults[i].path}})}
  document.addEventListener("click",function(e){
    var sh=e.target.closest&&e.target.closest("[data-afv-docshare]");
    if(sh&&isAdmin()){
      var si=Number(sh.dataset.afvDocshare), doc=docResults[si]; if(!doc||sh.disabled)return;
      var msg=doc.shared
        ?"Retirer « "+doc.name+" » des documents partagés ? Les associés approuvés ne le verront plus."
        :"Partager « "+doc.name+" » avec tous les associés approuvés ? Ils pourront le voir et le télécharger.";
      if(!window.confirm(msg))return;
      sh.disabled=true; sh.textContent=doc.shared?"Retrait…":"Partage…";
      window.__sb.functions.invoke("afriflow-dropbox-admin",{body:{action:doc.shared?"unshare":"share",path:doc.path}}).then(function(r){
        if(r.error||!r.data||r.data.error){
          sh.disabled=false;
          var code=(r.data&&r.data.error)||"";
          if(window.toast)toast(code==="sensitive_blocked"?"Document sensible : partage bloqué.":code==="shared_unavailable"?"Partage indisponible : table des documents partagés à créer dans Supabase.":"Partage impossible pour le moment.");
          var box0=document.querySelector("[data-afv-docresults]"); if(box0)renderDocs(box0,"","");
          return;
        }
        doc.shared=Boolean(r.data.shared);
        if(window.toast)toast(doc.shared?"Document partagé aux associés approuvés.":"Document retiré des partagés.");
        var box=document.querySelector("[data-afv-docresults]"); if(box)renderDocs(box,"","");
      }).catch(function(){sh.disabled=false;if(window.toast)toast("Partage impossible pour le moment.")});
      return;
    }
    var v=e.target.closest&&e.target.closest("[data-afv-docview]"), d=e.target.closest&&e.target.closest("[data-afv-docdl]");
    if((!v&&!d)||!(isAdmin()||memberMode()==="shareholder_approved"))return;
    var i=Number((v||d).dataset.afvDocview||(v||d).dataset.afvDocdl);
    fetchDoc(i).then(function(r){
      if(r.error||!r.data||r.data.error){if(window.toast)toast("Document indisponible : fonction Supabase à déployer.");return}
      var doc=r.data;
      if(d){var a=document.createElement("a");
        a.href=doc.text?"data:text/plain;charset=utf-8,"+encodeURIComponent(doc.text):"data:"+doc.mime+";base64,"+doc.data;
        a.download=doc.name;document.body.appendChild(a);a.click();a.remove();return}
      var old=document.getElementById("afvDocPreview");if(old)old.remove();
      var box=document.createElement("div");box.id="afvDocPreview";box.className="afv-crop";
      var inner=doc.text?'<pre class="afv-docpre">'+escH(doc.text)+'</pre>'
        :doc.mime.indexOf("image/")===0?'<img class="afv-docimg" alt="" src="data:'+doc.mime+';base64,'+doc.data+'">'
        :'<iframe class="afv-docframe" title="Aperçu document" src="data:'+doc.mime+';base64,'+doc.data+'"></iframe>';
      box.innerHTML='<div class="afv-crop-card afv-doccard"><h3>'+escH(doc.name)+'</h3>'+inner+
        '<div class="afv-crop-actions"><button type="button" data-afv-docclose>Fermer</button></div></div>';
      document.body.appendChild(box);
      box.addEventListener("click",function(ev){if(ev.target===box||ev.target.closest("[data-afv-docclose]"))box.remove()});
    });
  });
  window.addEventListener("afriflow:appearance", applyTheme);
  window.addEventListener("afriflow:verified-role", function (event) {
    if (event.detail?.role !== "admin") restoreGreetingPhoto(document.getElementById("sideAvatar"));
  });
  var active = false, observer = null, themeTimer = null, refreshFrame = null, refreshGeneration = 0;
  function cancelAdminRefresh() {
    refreshGeneration++;
    if (refreshFrame!==null) {
      if(window.cancelAnimationFrame)window.cancelAnimationFrame(refreshFrame);
      else clearTimeout(refreshFrame);
      refreshFrame=null;
    }
  }
  function queueAdminRefresh() {
    if(!active||!isMemberProfile()||refreshFrame!==null)return;
    var generation=refreshGeneration;
    var schedule=window.requestAnimationFrame||function(fn){return setTimeout(fn,16);};
    refreshFrame=schedule.call(window,function(){
      if(generation!==refreshGeneration)return;
      refreshFrame=null;
      if(!active||!isMemberProfile())return;
      if (isAdmin()) decorateNav(); injectProfile(); ensureSideAvatar(); loadBackInfo(); refreshIdentity(); syncRegistry();
    });
  }
  window.addEventListener("afriflow:verified-role", function () {
    if (!isMemberProfile() || (registryOwner && registryOwner !== portraitOwner())) deactivate();
    if (isMemberProfile()) activate();
  });
  window.addEventListener("focus", syncRegistry);
  function activate() {
    if (active || !isMemberProfile()) return;
    active = true;
    document.body.classList.add("af-admin-v2");
    applyTheme();
    if (isAdmin()) { decorateNav(); syncGreetingPhoto(); injectSidePromo(); upgradeLogo(); }
    ensureSideAvatar(); injectProfile(); upgradeStoredPhoto(); readSharedCrop(); syncCardIdentity(); syncRegistry();
    observer = new MutationObserver(queueAdminRefresh);
    observer.observe(document.body, { childList: true, subtree: true });
    themeTimer=setInterval(applyTheme, 60000);
  }
  function deactivate() {
    if (!active) return;
    active = false;
    cancelAdminRefresh();
    if(themeTimer!==null){clearInterval(themeTimer);themeTimer=null;}
    if(promoTimer!==null){clearInterval(promoTimer);promoTimer=null;}
    clearRegistry();clearCardIdentity();
    shareRun++; sharedCrop = null; shareBusy = false; localCropPending = false;
    if (observer) observer.disconnect();
    restoreGreetingPhoto(document.getElementById("sideAvatar"));
    document.body.classList.remove("af-admin-v2", "afv-night");
    var sh = document.querySelector(".afp3-shell"); if (sh) sh.remove();
    var s = document.getElementById("afvSidePromo"); if (s) s.remove();
    document.querySelectorAll("#navList .afv-ic").forEach(function (i) { i.remove(); });
  }
  // Visual-only adaptation. Never assign the admin class or invoke its profile.
  var shareholderObserver;
  function canUseShareholderDesign() {
    return !isAdmin() && !!window.loggedUserEmail &&
      window.afriMarketSession?.access_mode === "shareholder_approved";
  }
  function decorateShareholderDesign() {
    if (!canUseShareholderDesign()) return;
    document.querySelectorAll('#navList .nv:not([data-id="market"])').forEach(function (b, i) {
      if (b.querySelector(":scope > .af-mail-nav-mark")) return;
      if (!b.querySelector(":scope > .afv-member-icon")) {
        b.insertAdjacentHTML("afterbegin", icon(labelIcon(b, i), 18).replace('class="afv-ic"', 'class="afv-ic afv-member-icon"'));
      }
      hideEmojis(b);
    });
    document.querySelectorAll('#profileMain [data-profile-tab]').forEach(function (b) {
      if (!b.querySelector(":scope > .afv-member-icon")) {
        b.insertAdjacentHTML("afterbegin", icon(b.dataset.profileTab === "directory" ? "grid" : "profile", 18)
          .replace('class="afv-ic"', 'class="afv-ic afv-member-icon"'));
      }
    });
  }
  function refreshShareholderDesign() {
    var enabled = canUseShareholderDesign();
    document.body.classList.toggle("af-shareholder-ui", enabled);
    if (!enabled) {
      if (shareholderObserver) shareholderObserver.disconnect();
      shareholderObserver = null;
      document.querySelectorAll(".afv-member-icon").forEach(function (node) { node.remove(); });
      return;
    }
    if (!shareholderObserver) {
      shareholderObserver = new MutationObserver(decorateShareholderDesign);
      ["navList", "profileMain"].forEach(function (id) {
        var node = document.getElementById(id);
        if (node) shareholderObserver.observe(node, { childList: true, subtree: true });
      });
    }
    decorateShareholderDesign();
  }
  /* Actionnaire approuvé non-admin : carte graphiques dans son Profil,
     depuis sa seule ligne privée de participation (jamais le registre
     complet, réservé admin). Visible dès l'ouverture du Profil. */
  var shareholderChartsOwner = "", shareholderChartsBusy = false;
  async function injectShareholderCharts() {
    if (!canUseShareholderDesign() || shareholderChartsBusy) return;
    var host = document.getElementById("profileMain");
    if (!host) return;
    var email = portraitOwner();
    var existing = host.querySelector("[data-afv-shareholder-charts]");
    if (existing && shareholderChartsOwner === email) return;
    if (existing) existing.remove();
    shareholderChartsBusy = true;
    try {
      var session = await verifiedPortraitSession();
      if (!session || portraitOwner() !== email || !canUseShareholderDesign()) return;
      var res = await session.client.from("afriflow_private_participation")
        .select("shares,subscription_xof,total_shares,total_capital_xof,source_date")
        .eq("owner_id", session.id).maybeSingle();
      if (portraitOwner() !== email || !host.isConnected) return;
      var mine = (!res.error && res.data) ? statementData(res.data) : null;
      var box = document.createElement("div");
      box.setAttribute("data-afv-shareholder-charts", "");
      box.innerHTML = chartsOrStatusHTML(mine);
      host.prepend(box);
      shareholderChartsOwner = email;
    } catch (e) { /* profil de base inchangé si lecture impossible */ }
    finally { shareholderChartsBusy = false; }
  }
  window.addEventListener("afriflow:verified-role", refreshShareholderDesign);
  var oldShareholderLogout = window.logout;
  if (typeof oldShareholderLogout === "function") window.logout = function () {
    var result = oldShareholderLogout.apply(this, arguments);
    refreshShareholderDesign();
    return result;
  };
  refreshShareholderDesign();
  setInterval(function () { isMemberProfile() ? activate() : deactivate(); }, 800);
  activate();
})();

/* v27-recherche-documents */
