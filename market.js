(function () {
  'use strict';
  var promptEvent = null;
  var area = document.getElementById('afPwaInstallArea');
  var button = document.getElementById('afPwaInstallBtn');
  var help = document.getElementById('afPwaHelp');
  var helpText = document.getElementById('afPwaHelpText');
  var close = document.getElementById('afPwaHelpClose');
  var installOptions = document.getElementById('afMarketInstallOptions');
  var installLead = document.getElementById('afMarketInstallLead');
  var installBrowser = document.getElementById('afMarketInstallBrowser');
  var installAndroid = document.getElementById('afMarketInstallAndroid');
  var installWindows = document.getElementById('afMarketInstallWindows');
  var installIos = document.getElementById('afMarketInstallIos');
  var installStatus = document.getElementById('afMarketInstallStatus');
  var marketTrigger = null;
  var returnFocus = null;
  var english = false;
  var releaseState = 'loading';
  if (!area || !button || !help || !helpText || !close) return;
  function isStandalone() {
    return window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true ||
      typeof window.AfriFlowNative?.openTeams === 'function' ||
      typeof window.AfriFlowAndroid?.postMessage === 'function' ||
      /AfriFlow/i.test(navigator.userAgent || '');
  }
  function available() { return !isStandalone(); }
  window.AfriFlowInstall = {available: available};
  function updateVisibility() {
    // Hide the invitation only in the app, not in an ordinary browser tab.
    area.hidden = !available();
    document.querySelectorAll('[data-af-market-install]').forEach(function (trigger) {
      trigger.hidden = area.hidden;
    });
    installBrowser.hidden = !promptEvent;
    if (area.hidden) {
      var panel = document.getElementById('afDownloadPanel');
      if (panel) panel.hidden = true;
      button.setAttribute('aria-expanded', 'false');
    }
  }
  function finishDialog(restore) {
    var focusTarget = returnFocus;
    help.hidden = true;
    marketTrigger = null;
    returnFocus = null;
    if (restore && focusTarget && focusTarget.isConnected && !focusTarget.hidden) focusTarget.focus();
  }
  function copyDownload(source, target) {
    target.hidden = source.hidden;
    if (source.href && !source.hidden) target.href = source.href;
    else target.removeAttribute('href');
  }
  function marketText(fr, en) { return english ? en : fr; }
  function refreshMarketOptions() {
    copyDownload(androidLink, installAndroid);
    copyDownload(windowsLink, installWindows);
    installBrowser.hidden = !promptEvent;
    installStatus.textContent = releaseState === 'loading'
      ? marketText('Recherche des versions disponibles…', 'Checking available releases…')
      : releaseState === 'available'
      ? marketText('Android et Windows : versions de test, connexion Internet nécessaire.', 'Android and Windows: test versions require internet access.')
      : marketText('Les fichiers Android et Windows ne sont pas disponibles pour le moment.', 'Android and Windows downloads are currently unavailable.');
  }
  function showMarketIos() {
    var expanded = installIos.getAttribute('aria-expanded') === 'true';
    installIos.setAttribute('aria-expanded', String(!expanded));
    helpText.hidden = expanded;
    helpText.innerHTML = marketText(
      '<p>Dans <strong>Safari</strong>, touche <strong>Partager</strong>, puis <strong>Sur l’écran d’accueil</strong>. Active <strong>Ouvrir comme app web</strong> si proposé, puis touche <strong>Ajouter</strong>.</p>',
      '<p>In <strong>Safari</strong>, tap <strong>Share</strong>, then <strong>Add to Home Screen</strong>. Turn on <strong>Open as Web App</strong> if offered, then tap <strong>Add</strong>.</p>');
    if (!expanded) helpText.scrollIntoView({block:'nearest'});
  }
  function openMarketDialog(trigger) {
    if (!available()) return;
    english = trigger.lang === 'en';
    marketTrigger = returnFocus = trigger;
    help.lang = english ? 'en' : 'fr';
    document.getElementById('afPwaHelpTitle').textContent = marketText('Installer AfriFlow','Install AfriFlow');
    close.setAttribute('aria-label',marketText('Fermer la fenêtre','Close dialog'));
    installLead.textContent = marketText('Choisis ton appareil.','Choose your device.');
    installBrowser.textContent = marketText('Installer dans ce navigateur','Install in this browser');
    installIos.textContent = marketText('iPhone / iPad (Safari)','iPhone / iPad (Safari)');
    installIos.setAttribute('aria-expanded','false');
    helpText.hidden = true;
    installOptions.hidden = false;
    refreshMarketOptions();
    help.hidden = false;
    close.focus();
  }
  function openHelp() {
    marketTrigger = null;
    returnFocus = iosButton;
    help.lang = 'fr';
    close.setAttribute('aria-label','Fermer les instructions');
    document.getElementById('afPwaHelpTitle').textContent = 'Installer AfriFlow';
    installOptions.hidden = true;
    helpText.hidden = false;
    var ua = navigator.userAgent || '';
    var ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    var safari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
    if (ios) {
      helpText.innerHTML = safari
        ? '<p>Sur iPhone ou iPad, l’installation se fait depuis Safari :</p><ol><li>Appuyez sur <strong>Partager</strong> (carré avec flèche vers le haut).</li><li>Choisissez <strong>Sur l’écran d’accueil</strong>.</li><li>Activez <strong>Ouvrir comme app web</strong> si proposé, puis appuyez sur <strong>Ajouter</strong>.</li></ol>'
        : '<p>Sur iPhone ou iPad, ouvrez cette page dans <strong>Safari</strong>, puis utilisez <strong>Partager → Sur l’écran d’accueil → Ajouter</strong>.</p>';
    } else {
      helpText.innerHTML = '<p>Ouvrez le menu du navigateur et choisissez <strong>Installer l’application</strong> ou <strong>Ajouter à l’écran d’accueil</strong>, si disponible.</p><p>Si cette option n’apparaît pas, l’installation n’est peut-être pas prise en charge dans ce navigateur.</p>';
    }
    help.hidden = false;
    close.focus();
  }
  window.addEventListener('beforeinstallprompt', function (event) {
    event.preventDefault();
    promptEvent = event;
    updateVisibility();
  });
  window.addEventListener('appinstalled', function () {
    promptEvent = null;
    finishDialog(true);
    updateVisibility();
  });
  var panel = document.getElementById('afDownloadPanel');
  var iosButton = document.getElementById('afDownloadIos');
  var androidLink = document.getElementById('afDownloadAndroid');
  var windowsLink = document.getElementById('afDownloadWindows');
  var status = document.getElementById('afDownloadStatus');
  button.addEventListener('click', function () {
    if (!available()) return;
    panel.hidden = !panel.hidden;
    button.setAttribute('aria-expanded', String(!panel.hidden));
  });
  iosButton.addEventListener('click', openHelp);
  installIos.addEventListener('click', showMarketIos);
  document.getElementById('market-view').addEventListener('click', function (event) {
    var trigger = event.target.closest('[data-af-market-install]');
    if (trigger) openMarketDialog(trigger);
  });
  installBrowser.addEventListener('click', async function () {
    if (!promptEvent) return;
    var request = promptEvent;
    promptEvent = null;
    installBrowser.hidden = true;
    try {
      await request.prompt();
      var choice = await request.userChoice;
      if (choice && choice.outcome === 'accepted') {
        finishDialog(true);
        updateVisibility();
      } else if (marketTrigger) close.focus();
    } catch (ignore) {
      if (marketTrigger) close.focus();
    }
  });
  // Only show download buttons when actual release assets exist.
  fetch('https://api.github.com/repos/ATAYI-jo/AfriFlow-Feuille-de-Route/releases/latest', {
    headers: { Accept: 'application/vnd.github+json' }
  }).then(function (response) {
    if (!response.ok) throw new Error('No published release');
    return response.json();
  }).then(function (release) {
    var assets = release.assets || [];
    function setAsset(link, name) {
      var asset = assets.find(function (a) { return a.name === name && a.size > 0; });
      var url = asset && typeof asset.browser_download_url === 'string' ? asset.browser_download_url : '';
      var releasePrefix = 'https://github.com/ATAYI-jo/AfriFlow-Feuille-de-Route/releases/download/';
      if (url.startsWith(releasePrefix) && url.endsWith('/' + name) && /^[^/?#]+$/.test(url.slice(releasePrefix.length, -(name.length + 1)))) {
        link.href = url;
        link.hidden = false;
        return true;
      }
      return false;
    }
    var a = setAsset(androidLink, 'AfriFloW-Android-test.apk');
    var w = setAsset(windowsLink, 'AfriFloW-Windows-Setup.exe');
    releaseState = (a || w) ? 'available' : 'unavailable';
    refreshMarketOptions();
    status.textContent = (a || w)
      ? 'Versions expérimentales : l’installation demande une confirmation. Certaines fonctions, notamment la connexion externe, peuvent ne pas fonctionner.'
      : 'Fichiers en cours de préparation : aucun téléchargement disponible pour le moment.';
  }).catch(function () {
    releaseState = 'unavailable';
    refreshMarketOptions();
    status.textContent = 'Les installateurs Android et Windows ne sont pas encore publiés. Réessayez plus tard.';
  });
  close.addEventListener('click', function () { finishDialog(true); });
  help.addEventListener('click', function (event) { if (event.target === help) finishDialog(true); });
  document.addEventListener('keydown', function (event) {
    if (help.hidden) return;
    if (event.key === 'Escape') { finishDialog(true); event.preventDefault(); return; }
    if (event.key !== 'Tab') return;
    var items = Array.from(help.querySelectorAll('button:not([disabled]),a[href]')).filter(function (item) {return item.getClientRects().length > 0;});
    if (!items.length) return;
    var first = items[0], last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) {event.preventDefault();last.focus();}
    else if (!event.shiftKey && document.activeElement === last) {event.preventDefault();first.focus();}
  });
  var mode = window.matchMedia('(display-mode: standalone)');
  if (mode.addEventListener) mode.addEventListener('change', updateVisibility);
  window.addEventListener('afriflow-update-ready', updateVisibility);
  updateVisibility();
}());;

/* AfriFlow Market — place de marché publique (mise en page inspirée d'Alibaba). */
(function () {
  "use strict";
  var DEF_TITLE = "AfriFlow – De l’Afrique vers le monde", HERO_KEY = "pub:markethero", HERO_LS = "afriflow_markethero_v1", EXT = ["jpg", "jpeg", "webp", "png"];
  function readHeroLocal() { try { return JSON.parse(localStorage.getItem(HERO_LS) || "{}") || {}; } catch (error) { return {}; } }
  /* Le bandeau est toujours repris depuis le serveur : aucune ancienne image locale ne réapparaît au rechargement. */
  var state = { products: [], adminProducts: [], category: "", term: "", catalogOrigin:"", catalogStock:false, catalogSort:"default", maxUnitPrice:"", wantedUnits:"", buyingMode:"", context: { kind: "public" }, timers: [], heroTimer: null, rotationTimer: null, rotationStep: 0, heroIdx: 0, imgs: {}, imgErr: {}, hero: {}, aiPolling: {}, partner: null, partnerAdmin: null, disputes: [], disputeFiles: [], disputesAdmin: [], adminDisputeFiles: [], cart: [], favorites: [], currency: { code: "", rates: {}, loading: false } };

  function el(id) { return document.getElementById(id); }
  function loadStored(key, fallback) { try { var value = JSON.parse(localStorage.getItem(key) || ""); return Array.isArray(value) ? value : fallback; } catch (error) { return fallback; } }
  function shopScope() { var email = state.context && state.context.kind === "authenticated" && window.loggedUserEmail; return email ? String(email).trim().toLowerCase().replace(/[^a-z0-9]/g, "_") : "visitor"; }
  function shopKey(name) { return "afriflow_market_" + name + "_v2_" + shopScope(); }
  function loadShop() { state.cart = loadStored(shopKey("cart"), []).filter(function(row){
    return row && row.id && Number.isSafeInteger(Number(row.quantity)) && Number(row.quantity)>0 && Number(row.quantity)<=1000000;
  }).map(function(row){return Object.assign({},row,{quantity:Number(row.quantity)})}); state.favorites = loadStored(shopKey("favorites"), []); }
  function persistShop() {
    var badge = document.querySelector("#afMarketCart b");
    if (badge) badge.textContent = cartCount();
    if(inCustomerPreview())return;
    try { localStorage.setItem(shopKey("cart"), JSON.stringify(state.cart)); localStorage.setItem(shopKey("favorites"), JSON.stringify(state.favorites)); } catch (error) {} }
  loadShop();
  function esc(value) { return String(value == null ? "" : value).replace(/[&<>"']/g, function (char) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]; }); }
  function icon(name) {
    var paths = {
      search: '<circle cx="11" cy="11" r="6"></circle><path d="m16 16 4 4"></path>',
      bag: '<path d="M6 8h12l1 12H5L6 8Z"></path><path d="M9 8a3 3 0 0 1 6 0"></path>',
      user: '<circle cx="12" cy="8" r="3.5"></circle><path d="M5 21a7 7 0 0 1 14 0"></path>',
      back: '<path d="m12 19-7-7 7-7"></path><path d="M5 12h14"></path>',
      heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.9-8.6a5.5 5.5 0 0 0-.1-7.8Z"></path>',
      logout: '<path d="M10 17l5-5-5-5"></path><path d="M15 12H3"></path><path d="M14 4h5v16h-5"></path>',
      grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"></rect><rect x="14" y="3" width="7" height="7" rx="1.5"></rect><rect x="3" y="14" width="7" height="7" rx="1.5"></rect><rect x="14" y="14" width="7" height="7" rx="1.5"></rect>',
      news: '<path d="M4 4h16v16H4z"></path><path d="M8 8h8M8 12h8M8 16h5"></path>',
      globe: '<circle cx="12" cy="12" r="9"></circle><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"></path>',
      categories: '<path d="M4 5h7v7H4zM14 5h6v6h-6zM4 15h7v5H4zM14 14h6v6h-6z"></path>',
      down: '<path d="m5 9 7 7 7-7"></path>',
      alert: '<path d="M10.3 3.9 2.6 17.2A2 2 0 0 0 4.3 20h15.4a2 2 0 0 0 1.7-2.8L13.7 3.9a2 2 0 0 0-3.4 0Z"></path><path d="M12 9v4M12 17h.01"></path>',
      camera: '<path d="M4 7h4l2-3h4l2 3h4v13H4z"></path><circle cx="12" cy="13" r="3"></circle>',
      video: '<rect x="3" y="6" width="14" height="12" rx="2"></rect><path d="m17 10 4-3v10l-4-3"></path>',
      bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"></path>',
      leaf: '<path d="M20 4C9 4 5 9 5 16c8 1 15-3 15-12Z"></path><path d="M4 20c3-6 6-8 11-11"></path>',
      home: '<path d="m3 10 9-7 9 7v11H3z"></path><path d="M9 21v-7h6v7"></path>',
      sparkle: '<path d="m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5Z"></path>'
    };
    return '<svg class="af-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + (paths[name] || paths.bag) + '</svg>';
  }
  var customerPreviewClient=null;
  function inCustomerPreview(){return state.context?.customerPreview===true;}
  function sb() { return inCustomerPreview()?customerPreviewClient:window.__sb; }
  function isAdmin() { return window.USER_ROLE === "admin"; }
  function notice(message) { if (window.toast) window.toast(message); else window.alert(message); }
  function okImg(d) { return typeof d === "string" && /^data:image\/(png|jpe?g|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(d); }
  function detectedCurrency() {
    var zone = "";
    try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (error) {}
    if (["Africa/Abidjan", "Africa/Bamako", "Africa/Bissau", "Africa/Conakry", "Africa/Dakar", "Africa/Lome", "Africa/Niamey", "Africa/Ouagadougou"].indexOf(zone) > -1) return "XOF";
    if (["Africa/Bangui", "Africa/Brazzaville", "Africa/Douala", "Africa/Kinshasa", "Africa/Libreville", "Africa/Malabo", "Africa/Ndjamena"].indexOf(zone) > -1) return "XAF";
    if (/^Europe\//.test(zone)) return "EUR";
    if (/^America\//.test(zone)) return "USD";
    return "XOF";
  }
  function preferredCurrency() {
    var saved = "";
    try { saved = String(localStorage.getItem("afriflow_market_currency") || "").toUpperCase(); } catch (error) {}
    return ["XOF", "XAF", "EUR", "USD", "GBP", "CHF", "CAD", "CNY", "JPY", "ZAR"].indexOf(saved) > -1 ? saved : detectedCurrency();
  }
  function currentCurrency() { return state.currency.code || preferredCurrency(); }
  function convertedPrice(value, currency) {
    var base = String(currency || "XOF").toUpperCase(), target = currentCurrency(), amount = Number(value);
    if(value==null||value==="")return NaN;
    if (!Number.isFinite(amount) || base === target) return amount;
    var rate = Number(state.currency.rates[base]);
    return Number.isFinite(rate) && rate > 0 ? amount * rate : ["XOF","XAF"].includes(base)&&target==="EUR"?amount/655.957:base==="EUR"&&["XOF","XAF"].includes(target)?amount*655.957:NaN;
  }
  function formatPrice(value, currency) {
    if (value == null || value === "") return "Sur demande";
    var target = currentCurrency(), amount = convertedPrice(value, currency);
    if(!Number.isFinite(amount)){if(!Number.isFinite(Number(value)))return "Tarif à confirmer";target=String(currency||"XOF").toUpperCase();amount=Number(value);}
    try { return new Intl.NumberFormat("fr-FR", { style: "currency", currency: target, maximumFractionDigits: target === "XOF" ? 0 : 2 }).format(amount); }
    catch (error) { return amount.toLocaleString("fr-FR") + " " + target; }
  }
  async function loadCurrencyRates() {
    var target = preferredCurrency(), before = state.currency.code + JSON.stringify(state.currency.rates);
    state.currency.code = target;
    if (!sb()) return;
    state.currency.loading = true;
    try {
      var result = await sb().functions.invoke("afriflow-currency", { body: { currency: target } });
      if (result.error || !result.data || result.data.error) throw new Error(result.data && result.data.error || "Taux indisponible");
      state.currency.rates = result.data.rates || {};
    } catch (error) { state.currency.rates = {}; }
    finally {
      state.currency.loading = false;
      if (before !== state.currency.code + JSON.stringify(state.currency.rates) && el("market-view")) render();
    }
  }
  function discountPercent(product) {
    if(product.price==null||product.price===""||product.compare_at_price==null||product.compare_at_price==="")return 0;
    var current = Number(product.price), previous = Number(product.compare_at_price);
    return Number.isFinite(current) && Number.isFinite(previous) && previous > current ? Math.round((1 - current / previous) * 100) : 0;
  }
  function salesFacts(product) {
    var facts = [];
    if (Number(product.minimum_order_quantity) > 1) facts.push("Minimum : " + Number(product.minimum_order_quantity) + " unités");
    if (product.origin_country) facts.push("Origine : " + product.origin_country);
    if (product.delivery_info) facts.push(product.delivery_info);
    return facts;
  }
  function inStock(product) { return product.is_in_stock !== false; }
  function isAnnouncement(product) { return product && product.listing_type === "announcement"; }
  function titleHtml(text) { return esc(text || DEF_TITLE).replace(/(Afri)(Flo[wW])/, "$1<span>$2</span>"); }
  function roleMode(profile) { return profile && profile.access_mode || "client"; }
  function shouldUseMarket(profile) { return ["client", "shareholder_pending", "partner_waiting", "partner_approved"].indexOf(roleMode(profile)) > -1; }
  function productById(id) { return state.products.filter(function (p) { return p.id === id; })[0] || state.adminProducts.filter(function (p) { return p.id === id; })[0]; }

  function hideWorkspace() {
    document.body.classList.add("af-market-mode");
    document.documentElement.classList.remove("af-role-checking");
    var auth = el("auth-screen"); if (auth&&!auth.classList.contains("off")) {auth.classList.add("off");if(window.cleanupCaptcha)window.cleanupCaptcha();}
  }
  function showWorkspace() {
    disconnectMarketImageObserver();catalogRequest++;
    deliveryCountryDraft="";
    document.getElementById("afCustomerPreviewExit")?.remove();
    document.body.classList.remove("af-market-mode","af-customer-preview");
    var box = el("market-view"); if (box) box.innerHTML = "";
  }
  function clearTimers() { disconnectMarketImageObserver(); state.timers.forEach(function (t) { clearTimeout(t); }); state.timers = []; if (state.rotationTimer) { clearInterval(state.rotationTimer); state.rotationTimer = null; } clearHero(); }
  function clearHero() { if (state.heroTimer) { clearInterval(state.heroTimer); state.heroTimer = null; } }
  function open(context) {
    state.context = context || { kind: "public" }; mobileStoreView="home"; state.favoriteOnly=false; state.category="";state.term="";clearCatalogFilters(); loadShop(); state.currency.code = preferredCurrency(); hideWorkspace(); render(); loadCurrencyRates();
    if (!inCustomerPreview() && window.AfriHasLinkedMessage && window.AfriHasLinkedMessage()) {
      if (state.context.kind === "public") openAuth("login");
      if (state.context.kind === "authenticated") window.AfriOpenLinkedMessage();
    }
    if (window.AfriStartup) window.AfriStartup.routeReady();
    if (roleMode(state.context.market) === "partner_approved") { loadPartnerPortal(); loadCatalog(); return; }
    if (roleMode(state.context.market) === "partner_waiting") { loadCatalog(); return; }
    if(!inCustomerPreview())loadHero(); loadCatalog();
  }
  function openPublic() { open({ kind: "public", market: { access_mode: "public" } }); }
  function openCustomerPreview(viewName){
    if(!isAdmin()||!window.supabase?.createClient||typeof SUPABASE_URL!=="string"||typeof SUPABASE_ANON_KEY!=="string")return false;
    customerPreviewClient=customerPreviewClient||window.supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false,storageKey:"afriflow_customer_preview"}});
    var toolbar=document.createElement("div");toolbar.id="afCustomerPreviewExit";
    toolbar.setAttribute("role","group");toolbar.setAttribute("aria-label","Navigation administrateur");
    function action(label,manage){
      var button=document.createElement("button");button.type="button";button.className="af-market-secondary";button.textContent=label;
      button.onclick=function(){if(el("afModal"))closeModal();clearTimers();state.context={kind:"public"};showWorkspace();if(manage&&isAdmin())window.AfriAdminMarketOpen?.();};
      toolbar.append(button);return button;
    }
    var manage=action("Gestion du catalogue",true);
    action("Quitter",false);
    var old=document.getElementById("afCustomerPreviewExit");if(old)old.remove();
    document.querySelector(".afm-sourcing .afm-close")?.click();
    var view=el("market-view");if(!view)return false;
    document.body.classList.add("af-customer-preview");view.style.removeProperty("display");view.removeAttribute("aria-hidden");
    state.products=[];publicCatalogStatus="loading";
    open({kind:"public",market:{access_mode:"public"},customerPreview:true});
    document.body.append(toolbar);
    if(typeof viewName==="string"&&viewName!=="home"&&mobileStoreMedia.matches)openMobileStore(viewName);
    else manage.focus({preventScroll:true});
    return true;
  }
  window.addEventListener("afriflow:verified-role",function(e){
    if(inCustomerPreview()&&e.detail?.role!=="admin"){if(el("afModal"))closeModal();clearTimers();state.context={kind:"public"};showWorkspace();}
  });
  function closeToWorkspace() {
    var profile=window.afriMarketSession;
    if (!(profile && profile.access_mode === "shareholder_approved") && window.USER_ROLE !== "admin") {
      notice("Cet espace est réservé aux actionnaires approuvés.");
      return;
    }
    clearTimers(); showWorkspace();
    var home = document.querySelector('#navList .nv[data-id="home"]');
    if (home) home.click();
  }
  function openAuth(mode) {
    var auth = el("auth-screen"); if (!auth) return;
    if (window.setAuthMode) window.setAuthMode(mode || "login");
    document.body.classList.add("af-auth-open");
    auth.classList.remove("off");
  }
  function closeAuth() { var auth = el("auth-screen"); if (auth) auth.classList.add("off"); if(window.cleanupCaptcha)window.cleanupCaptcha(); document.body.classList.remove("af-auth-open"); }
  function categoryList() { var seen = {}; state.products.forEach(function (product) { if (product.category) seen[product.category] = true; }); return Object.keys(seen).sort(); }
  function searchKey(value){return String(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("fr").replace(/[^\p{L}\p{N}]+/gu," ").trim();}
  function clearCatalogFilters(){state.catalogOrigin="";state.catalogStock=false;state.catalogSort="default";state.maxUnitPrice="";state.wantedUnits="";state.buyingMode="";}
  function catalogNarrowed(){return !!(state.favoriteOnly||state.category||state.term.trim()||state.catalogOrigin||state.catalogStock||state.catalogSort!=="default"||purchaseFiltered());}
  function purchaseFiltered(){return !!(state.maxUnitPrice||state.wantedUnits||state.buyingMode);}
  function hasUnitPrice(product){return Number.isFinite(Number(product.price))&&Number(product.price)>0;}
  function matchesPurchase(product){
    if(state.buyingMode==="direct"&&(!hasUnitPrice(product)||!inStock(product)))return false;
    if(state.buyingMode==="quote"&&(hasUnitPrice(product)||!inStock(product)))return false;
    if(state.maxUnitPrice){
      var unit=convertedPrice(product.price,product.currency);
      if(!hasUnitPrice(product)||!Number.isFinite(unit)||unit>Number(state.maxUnitPrice))return false;
    }
    return !state.wantedUnits||Math.max(1,Math.ceil(Number(product.minimum_order_quantity)||1))<=Number(state.wantedUnits);
  }
  function filteredProducts(){
    var words=searchKey(state.term).split(" ").filter(Boolean);
    var products=state.products.filter(function(p){
      if(isAnnouncement(p))return !purchaseFiltered()&&!!state.favoriteOnly&&state.favorites.indexOf(p.id)>-1;
      if(state.favoriteOnly&&state.favorites.indexOf(p.id)<0)return false;
      var hay=searchKey([p.name,p.description,p.category,p.origin_country].join(" "));
      return matchesPurchase(p)&&(!state.category||(publicMode()?publicCategory(p):p.category)===state.category)&&(!state.catalogOrigin||p.origin_country===state.catalogOrigin)&&(!state.catalogStock||inStock(p))&&words.every(function(word){return hay.indexOf(word)>-1;});
    });
    if(state.catalogSort==="priceAsc"||state.catalogSort==="priceDesc"){
      var direction=state.catalogSort==="priceAsc"?1:-1;
      products.sort(function(a,b){var x=convertedPrice(a.price,a.currency),y=convertedPrice(b.price,b.currency);return !Number.isFinite(x)?(!Number.isFinite(y)?0:1):!Number.isFinite(y)?-1:direction*(x-y);});
    }else if(state.catalogSort==="available")products.sort(function(a,b){return Number(inStock(b))-Number(inStock(a));});
    else if(state.catalogSort==="newest")products.sort(function(a,b){return String(b.created_at||"").localeCompare(String(a.created_at||""));});
    else if(words.length){
      var query=words.join(" ");
      function relevance(p){
        var title=searchKey(p.name);
        if(title===query)return 4;
        if(title.startsWith(query))return 3;
        if(title.includes(query))return 2;
        return words.every(function(word){return title.includes(word)})?1:0;
      }
      products.sort(function(a,b){return relevance(b)-relevance(a)});
    }
    return products;
  }
  function purchasingFiltersHtml(){
    return '<details class="af-buy-filters"'+(purchaseFiltered()?' open':'')+'><summary>Budget et conditions d’achat</summary><form id="afBuyFilters">'+
      '<label>Prix unitaire maximum ('+esc(currentCurrency())+')<input type="number" name="budget" step="any" min="0" inputmode="decimal" value="'+esc(state.maxUnitPrice)+'"></label>'+
      '<label>Quantité souhaitée<input type="number" name="units" step="1" min="1" max="1000000" inputmode="numeric" value="'+esc(state.wantedUnits)+'"></label>'+
      '<label>Mode d’achat<select name="mode"><option value="">Tous</option><option value="direct"'+(state.buyingMode==="direct"?' selected':'')+'>Achat direct</option><option value="quote"'+(state.buyingMode==="quote"?' selected':'')+'>Prix sur devis</option></select></label>'+
      '<button class="af-market-secondary" type="submit">Appliquer</button></form></details>';
  }
  function catalogFiltersHtml(){
    var commercial=state.products.filter(function(p){return !isAnnouncement(p);});
    function options(values,selected,all){return '<option value="">'+all+'</option>'+values.map(function(v){return '<option value="'+esc(v)+'"'+(v===selected?' selected':'')+'>'+esc(v)+'</option>';}).join("");}
    var origins=Array.from(new Set(commercial.map(function(p){return p.origin_country;}).filter(Boolean))).sort();
    var categories=publicMode()?publicCategories.map(function(k){return k[0]}):Array.from(new Set(commercial.map(function(p){return p.category;}).filter(Boolean))).sort();
    return '<section class="af-catalog-controls" aria-label="Filtrer les produits"><div class="af-catalog-controls-top"><b>Affiner les produits</b><button type="button" id="afCatalogReset" class="af-market-secondary">Réinitialiser</button></div><div class="af-catalog-filter-grid"><label>Catégorie<select id="afCatalogCategory">'+options(categories,state.category,"Toutes les catégories")+'</select></label><label>Origine<select id="afCatalogOrigin">'+options(origins,state.catalogOrigin,"Tous les pays")+'</select></label><label>Trier par<select id="afCatalogSort">'+[["default","Pertinence"],["available","Disponibles en premier"],["newest","Nouveautés"],["priceAsc","Prix croissant"],["priceDesc","Prix décroissant"]].map(function(o){return '<option value="'+o[0]+'"'+(o[0]===state.catalogSort?' selected':'')+'>'+o[1]+'</option>';}).join("")+'</select></label><label class="af-catalog-stock"><input type="checkbox" id="afCatalogStock"'+(state.catalogStock?' checked':'')+'> Disponibles uniquement</label></div>'+purchasingFiltersHtml()+'</section>';
  }

  /* ---------- Images : Dropbox (fonction serveur) puis dossier products/ du site ---------- */
  function slug(s) { return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, ""); }
  function probe(url) { return new Promise(function (ok) { var i = new Image(); i.onload = function () { ok(true); }; i.onerror = function () { ok(false); }; i.src = url; }); }
  async function staticImage(p) {
    var names = [slug(p.name), p.id].filter(Boolean);
    for (var n = 0; n < names.length; n++) for (var e = 0; e < EXT.length; e++) {
      var url = "products/" + names[n] + "." + EXT[e];
      if (await probe(url)) return url;
    }
    return "";
  }
  async function resolveImage(p, rotation) {
    if (sb()) {
      try {
        var r = await sb().functions.invoke("afriflow-market-media", { body: { productId: p.id, rotation: rotation || 0 } });
        if (!r.error && r.data && r.data.url) { delete state.imgErr[p.id]; return r.data.url; }
        state.imgErr[p.id] = r.error ? String(r.error.message || r.error) : "aucune image trouvée dans Dropbox";
      } catch (error) { state.imgErr[p.id] = String(error && error.message || error); }
    }
    var fallback = await staticImage(p);
    if (fallback) delete state.imgErr[p.id];
    else if (isAdmin()) console.warn("Image du produit « " + p.name + " » introuvable :", state.imgErr[p.id]);
    return fallback;
  }
  function fallbackHtml(p) {
    if(publicMode()&&p.original_path==="/AfriFlow/Market/products/ananas.webp"){
      return '<span class="af-market-fallback afm-fallback-photo">'+publicPhoto("ananas",p.name)+'</span>';
    }
    var hint = isAdmin() && !publicMode() && state.imgErr[p.id] ? '<small class="af-fb-hint">Photo non chargée (visible par vous seul) : ' + esc(state.imgErr[p.id]) + "</small>" : "";
    return '<span class="af-market-fallback"><img class="af-fb-logo" src="logo.svg?v=2" alt=""><em>' + esc(p.name) + "</em>" + hint + "</span>";
  }
  function media(p) { var u = state.imgs[p.id]; return u ? '<img class="af-photo" loading="lazy" decoding="async" src="' + esc(u) + '" alt="' + esc(p.name) + '">' : fallbackHtml(p); }
  function announcementMedia(p) {
    if (p.original_path) return '<div class="af-product-media af-media" data-market-image="' + esc(p.id) + '" data-alt="' + esc(p.name) + '">' + media(p) + '<span class="af-promo">Annonce</span></div>';
    return '<div class="af-product-media af-announcement-placeholder"><img src="logo.svg?v=2" alt=""><span>Veille AfriFlow</span><small>Illustration en préparation</small></div>';
  }
  function fitMedia(box, image) {
    if (!box || !image || !image.naturalWidth || !image.naturalHeight) return;
    var ratio = Math.max(0.62, Math.min(1.75, image.naturalWidth / image.naturalHeight));
    box.style.setProperty("--media-ratio", ratio.toFixed(3));
  }
  function applyImage(id, url) {
    state.imgs[id] = url;
    document.querySelectorAll('[data-market-hero="' + id + '"]').forEach(function (slide) {
      var next = "url('" + String(url).replace(/'/g, "%27") + "')", previous = slide.style.getPropertyValue("--slide-img");
      if (previous && previous !== next && !matchMedia("(max-width: 700px), (prefers-reduced-motion: reduce)").matches) {
        slide.style.setProperty("--previous-slide-img", previous);
        slide.classList.add("af-image-crossfade");
        slide.style.setProperty("--slide-img", next);
        requestAnimationFrame(function () { requestAnimationFrame(function () { slide.classList.remove("af-image-crossfade"); }); });
      } else slide.style.setProperty("--slide-img", next);
      slide.classList.add("has-image");
    });
    document.querySelectorAll('[data-market-image="' + id + '"]').forEach(function (box) {
      if (box.classList.contains("af-showcase-picture")) {
        box.style.setProperty("--showcase-bg", 'url("' + String(url).replace(/"/g,"%22") + '")');
      }
      var cur = box.querySelector("img.af-photo");
      if (cur) { cur.onload = function () { fitMedia(box, cur); }; if (cur.getAttribute("src") !== url) cur.src = url; else fitMedia(box, cur); return; }
      var im = new Image(); im.className = "af-photo"; im.alt = box.dataset.alt || "Produit AfriFlow"; im.src = url;
      im.onload = function () { if (!box.isConnected) return; fitMedia(box, im); box.querySelectorAll(".af-market-fallback, .af-showcase-placeholder").forEach(function (n) { n.remove(); }); box.insertBefore(im, box.firstChild); };
    });
  }
  var marketImageObserver=null,marketImagePending=new Map();
  function disconnectMarketImageObserver(){
    if(marketImageObserver)marketImageObserver.disconnect();
    marketImageObserver=null;
  }
  function marketImageOwner(){return typeof window==="undefined"?"":String(window.loggedUserEmail||"").toLowerCase();}
  function requestMarketImage(p,rotation,force){
    if(!p||(!force&&state.imgs[p.id]))return;
    var request=catalogRequest,context=state.context,owner=marketImageOwner();
    var pending=marketImagePending.get(p.id);
    if(pending&&pending.request===request&&pending.context===context&&pending.owner===owner)return;
    var token={request:request,context:context,owner:owner};
    marketImagePending.set(p.id,token);
    resolveImage(p,rotation||0).then(function(url){
      if(request!==catalogRequest||context!==state.context||owner!==marketImageOwner())return;
      if(url){applyImage(p.id,url);return;}
      if(!isAdmin()||publicMode()||!state.imgErr[p.id])return;
      // A missing photo must not replace the catalogue or reset an open form.
      document.querySelectorAll('[data-market-image="'+p.id+'"] .af-market-fallback').forEach(function(fallback){
        var hint=fallback.querySelector(".af-fb-hint");
        if(!hint){hint=document.createElement("small");hint.className="af-fb-hint";fallback.appendChild(hint);}
        hint.textContent="Photo non chargée (visible par vous seul) : "+state.imgErr[p.id];
      });
    }).catch(function(){}).finally(function(){
      if(marketImagePending.get(p.id)===token)marketImagePending.delete(p.id);
    });
  }
  function observeMarketImages(){
    if(typeof IntersectionObserver!=="function")return false;
    disconnectMarketImageObserver();
    var request=catalogRequest,context=state.context,owner=marketImageOwner();
    function current(){return request===catalogRequest&&context===state.context&&owner===marketImageOwner();}
    function load(node){
      if(!current()||!node.isConnected)return;
      var id=node.dataset.marketImage||node.dataset.marketHero;
      var p=productById(id);
      if(!p||!state.products.some(function(row){return row.id===id;})&&(!isAdmin()||publicMode()))return;
      requestMarketImage(p,0,false);
    }
    var observer=new IntersectionObserver(function(entries){
      if(marketImageObserver!==observer||!current())return;
      entries.forEach(function(entry){
        if(!entry.isIntersecting)return;
        observer.unobserve(entry.target);load(entry.target);
      });
    },{root:null,rootMargin:"160px 80px",threshold:0});
    marketImageObserver=observer;
    document.querySelectorAll("[data-market-image], .af-product-slide.on[data-market-hero]").forEach(function(node){
      if(!node.isConnected)return;
      var id=node.dataset.marketImage||node.dataset.marketHero;
      if(!id||state.imgs[id])return;
      var r=node.getBoundingClientRect();
      // Visible images and open detail dialogs do not wait for the observer.
      if(r.width>0&&r.height>0&&r.bottom>0&&r.right>0&&r.top<window.innerHeight&&r.left<window.innerWidth)load(node);
      else observer.observe(node);
    });
    return true;
  }
  function loadInitialImages(){
    if(observeMarketImages())return;
    // Compatibility fallback for browsers without IntersectionObserver.
    /* Only load the first visible cards. Loading every Dropbox link repeatedly
       made a large catalogue perform needless requests on every ten-second turn. */
    // Include all visible welcome-panel headlines, even when they fall beyond
    // the initial catalogue slice. Images still resolve through the secured media API.
    var visibleNews = state.context.kind !== "public" ? state.products.filter(function (item) {
      return isAnnouncement(item) &&
        (item.category === "Actualités mondiales" || item.category === "Veille agroalimentaire");
    }).slice(0, 3) : [];
    var batch = state.products.slice(0, 8).concat(visibleNews.filter(function (item) {
      return !state.products.slice(0, 8).some(function (p) { return p.id === item.id; });
    }));
    // Promotional cards may show products outside the initial eight cards.
    var additional = state.products.filter(function (item) {
      return !isAnnouncement(item) && (item.is_active !== false);
    }).slice(0, 12);
    additional=additional.concat(state.products.filter(isAnnouncement).slice(0,6).filter(function(item){return item.original_path}));
    additional.forEach(function (item) {
      if (!batch.some(function (p) { return p.id === item.id; })) batch.push(item);
    });
    batch.forEach(function(p){requestMarketImage(p,0,false);});
  }
  function rotateVisibleHero(){
    var slide=document.querySelector(".af-product-slide.on[data-market-hero]");
    if(!slide)return;
    var p=productById(slide.dataset.marketHero);if(!p)return;
    if(typeof IntersectionObserver==="function"){
      var r=slide.getBoundingClientRect();
      if(r.width<=0||r.height<=0||r.bottom< -160||r.top>window.innerHeight+160||r.right< -80||r.left>window.innerWidth+80){
        if(marketImageObserver)marketImageObserver.observe(slide);
        return;
      }
    }
    requestMarketImage(p,state.rotationStep,true);
  }
  function scheduleImages() {
    loadInitialImages();
    if (!state.rotationTimer) state.rotationTimer = setInterval(function () {
      if (!document.body.classList.contains("af-market-mode") || document.hidden) return;
      state.rotationStep += 1; rotateVisibleHero();
    }, 10000);
  }

  /* ---------- Bandeau éditable ---------- */
  async function loadHero() {
    if (!sb()) return;
    try {
      var r = await sb().from("afriflow_state").select("value").eq("key", HERO_KEY).maybeSingle();
      if (r.data && r.data.value && JSON.stringify(r.data.value) !== JSON.stringify(state.hero)) {
        state.hero = r.data.value;
        try { localStorage.setItem(HERO_LS, JSON.stringify(state.hero)); } catch (error) {}
        if (!el("afModal")) render();
      }
    } catch (error) {}
  }
  function shrink(file, cb) {
    var fr = new FileReader();
    fr.onload = function () {
      var im = new Image();
      im.onload = function () {
        var k = Math.min(1, 1600 / Math.max(im.width, im.height)), c = document.createElement("canvas");
        c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
        var q = 0.8, d = c.toDataURL("image/jpeg", q); while (d.length > 600000 && q > 0.35) { q -= 0.1; d = c.toDataURL("image/jpeg", q); } cb(d);
      };
      im.onerror = function () { notice("Image illisible."); }; im.src = fr.result;
    };
    fr.readAsDataURL(file);
  }
  function heroEditor() {
    if (!isAdmin()) return;
    var img = state.hero.img || "";
    var m = modal('<h3>Modifier le bandeau</h3><label for="afhT">Titre</label><input type="text" id="afhT" maxlength="90" autocomplete="off"><label for="afhF">Image de fond (facultatif)</label><input type="file" id="afhF" accept="image/*"><div id="afhP"></div><div class="af-actions"><button type="button" class="af-market-primary" id="afhOk">Enregistrer</button><button type="button" class="af-market-secondary" id="afhNo">Annuler</button><button type="button" class="af-market-secondary" id="afhRm">Retirer l’image</button><button type="button" class="af-market-secondary" id="afhRs">Texte d’origine</button></div>');
    var T = m.querySelector("#afhT"); T.value = state.hero.title || DEF_TITLE;
    function prev() { m.querySelector("#afhP").innerHTML = okImg(img) ? '<img class="af-hero-prev" src="' + img + '" alt="">' : ""; } prev();
    m.querySelector("#afhF").onchange = function () { var f = this.files[0]; if (f) shrink(f, function (d) { img = d; prev(); }); };
    m.querySelector("#afhRm").onclick = function () { img = ""; prev(); };
    m.querySelector("#afhRs").onclick = function () { T.value = DEF_TITLE; };
    m.querySelector("#afhNo").onclick = closeModal;
    m.querySelector("#afhOk").onclick = async function () {
      var b = this; b.disabled = true;
      var t = T.value.trim();
      state.hero = { title: t === DEF_TITLE ? "" : t, img: img, at: Date.now() };
      try { localStorage.setItem(HERO_LS, JSON.stringify(state.hero)); } catch (error) {}
      try {
        var r = await sb().from("afriflow_state").upsert({ key: HERO_KEY, value: state.hero, updated_at: new Date().toISOString() });
        if (r.error) throw r.error; notice("Bandeau enregistré pour tous les visiteurs.");
      } catch (error) { notice("Enregistré sur cet appareil seulement : " + (error.message || error)); }
      closeModal(); render();
    };
    T.focus();
  }

  /* ---------- Fenêtres ---------- */
  var modalReturnFocus=null;
  function modal(html) {
    var previous=el("afModal");
    if(!previous)modalReturnFocus=document.activeElement;
    else previous.remove();
    var m = document.createElement("div"); m.className = "af-modal"; m.id = "afModal";
    m.innerHTML = '<div class="af-modal-box" role="dialog" aria-modal="true" tabindex="-1">' + html + "</div>";
    var box=m.querySelector(".af-modal-box"),heading=box.querySelector("h2,h3,h4");
    if(heading){heading.id="afModalTitle";box.setAttribute("aria-labelledby",heading.id);}else box.setAttribute("aria-label","Fenêtre AfriFlow");
    m.addEventListener("click", function (e) { if (e.target === m) closeModal(); });
    document.body.appendChild(m);
    document.body.classList.add("af-market-dialog-open");
    requestAnimationFrame(function(){if(!m.isConnected||m.contains(document.activeElement))return;(m.querySelector(".af-modal-x")||box).focus({preventScroll:true});});
    return m;
  }
  function closeModal() {
    var m=el("afModal");if(!m)return;m.remove();document.body.classList.remove("af-market-dialog-open");
    if(modalReturnFocus&&modalReturnFocus.isConnected)modalReturnFocus.focus({preventScroll:true});modalReturnFocus=null;
  }
  document.addEventListener("keydown", function(e){
    var m=el("afModal");if(!m)return;
    if(e.key==="Escape"){e.preventDefault();closeModal();return;}
    if(e.key!=="Tab")return;
    var nodes=Array.from(m.querySelectorAll('button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex="0"]')).filter(function(n){return n.getClientRects().length>0;});
    if(!nodes.length){e.preventDefault();m.querySelector(".af-modal-box").focus();return;}
    var first=nodes[0],last=nodes[nodes.length-1],active=document.activeElement;
    if(!m.contains(active)||e.shiftKey&&active===first||!e.shiftKey&&active===last){e.preventDefault();(e.shiftKey?last:first).focus();}
  });

  function announcementSources(p) {
    var raw = p && p.news_sources;
    var articles = Array.isArray(raw) ? raw : raw && Array.isArray(raw.articles) ? raw.articles : [];
    var seen = {};
    var links = articles.filter(function (item) {
      var url = item && String(item.url || "").trim();
      if (!/^https:\/\//i.test(url) || seen[url]) return false;
      seen[url] = true;
      return true;
    }).slice(0, 5);
    if (!links.length) return "";
    return '<section class="af-news-sources" aria-label="Sources des informations"><h3>Sources et articles d’origine</h3><p>Ce bulletin est une synthèse AfriFlow des titres publiés par les médias cités, et non une reproduction intégrale de leurs articles.</p><ul>'
      + links.map(function (item, index) {
          var label = String(item.domain || "Source") + " — " + String(item.title || "Lire l’article original");
          return '<li><a href="' + esc(String(item.url).trim()) + '" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">' + esc(label) + ' ↗</a></li>';
        }).join("")
      + '</ul></section>';
  }
  function openDetail(p) {
    if(publicMode()&&!isAnnouncement(p)){if(publicListed(p))showPublicOffer(p);return;}
    if (isAnnouncement(p)) {
      var announcementVisual = p.original_path ? '<div class="af-media" data-market-image="' + esc(p.id) + '" data-alt="' + esc(p.name) + '">' + media(p) + '</div>' : '<div class="af-media af-announcement-placeholder"><img src="logo.svg?v=2" alt=""><span>Veille AfriFlow</span><small>Illustration en préparation</small></div>';
      var announcement = modal('<button type="button" class="af-modal-x" aria-label="Fermer">×</button><div class="af-detail af-announcement-detail">' + announcementVisual + '<div class="af-detail-body"><span class="af-product-cat">ACTUALITÉ AFRIFLOW</span>' + relevantBell(p) + '<h2>' + esc(p.name) + '</h2><p>' + esc(p.description || "") + '</p>' + announcementSources(p) + '<div class="af-actions"><button type="button" class="af-market-secondary" data-x>Fermer</button></div></div></div>');
      announcement.querySelector(".af-modal-x").onclick = closeModal; announcement.querySelector("[data-x]").onclick = closeModal; if (p.original_path) requestMarketImage(p,0,false); return;
    }
    var discount = discountPercent(p), facts = salesFacts(p);
    var available = inStock(p), min=Math.max(1,Math.ceil(Number(p.minimum_order_quantity)||1)), priced=hasUnitPrice(p);
    var m = modal('<button type="button" class="af-modal-x" aria-label="Fermer">×</button><div class="af-detail' + (available ? '' : ' is-out-of-stock') + '"><div class="af-media" data-market-image="' + esc(p.id) + '" data-alt="' + esc(p.name) + '">' + media(p) + (available ? '' : '<span class="af-stock-badge">Rupture de stock</span>') + '</div><div class="af-detail-body">' + (p.promotion_label || discount ? '<span class="af-promo">' + esc(p.promotion_label || "Offre spéciale") + '</span>' : '') + '<div class="af-product-cat">' + esc(p.category) + "</div><h2>" + esc(p.name) + '</h2><div class="af-price-line"><div class="af-product-price">' + esc(hasUnitPrice(p)?formatPrice(p.price, p.currency):"Prix sur devis") + "</div>" + (discount ? '<span class="af-old-price">' + esc(formatPrice(p.compare_at_price, p.currency)) + '</span><span class="af-discount">-' + discount + '%</span>' : '') + '</div><p>' + esc(p.description || "Produit sélectionné par AfriFlow.") + '</p>' + (facts.length ? '<ul class="af-sales-facts">' + facts.map(function (fact) { return '<li>' + esc(fact) + '</li>'; }).join('') + '</ul>' : '') + (available&&priced?'<div class="af-detail-order"><label for="afDetailQty">Quantité (minimum '+min+')</label><input id="afDetailQty" type="number" min="'+min+'" max="1000000" step="1" value="'+Math.max(min,Number(state.wantedUnits)||min)+'" inputmode="numeric"><p id="afDetailTotal" role="status">Sous-total indicatif : '+esc(formatPrice(Number(p.price)*Math.max(min,Number(state.wantedUnits)||min),p.currency))+'</p><button type="button" class="af-market-primary" id="afDetailAdd">Ajouter au panier</button></div>':'') + '<div class="af-actions">' + (available ? '<button type="button" class="af-market-secondary" data-q>Demander un devis</button>' : '<span class="af-stock-note">Indisponible pour le moment</span>') + '<button type="button" class="af-market-secondary" data-x>Fermer</button></div></div></div>');
    m.querySelector(".af-modal-x").onclick = closeModal; m.querySelector("[data-x]").onclick = closeModal;
    requestMarketImage(p,0,false);
    var quote = m.querySelector("[data-q]"); if (quote) quote.onclick = function () {
      if(qty&&!qty.reportValidity())return;
      closeModal();openQuote(p,qty?qty.value:state.wantedUnits);
    };
    var qty=m.querySelector("#afDetailQty"),add=m.querySelector("#afDetailAdd");if(qty&&add){qty.oninput=function(){var q=Number(qty.value),valid=qty.checkValidity()&&Number.isSafeInteger(q)&&q>=min;add.disabled=!valid;m.querySelector("#afDetailTotal").textContent=valid?"Sous-total indicatif : "+formatPrice(Number(p.price)*q,p.currency):"Quantité minimale : "+min;};add.onclick=function(){if(!qty.reportValidity())return;addToCart(p,Number(qty.value));closeModal();};}
  }
  function openQuote(p, quantity) {
    if(inCustomerPreview())return notice("Aucune demande n’est envoyée depuis la vue client de prévisualisation.");
    if (!inStock(p)) { notice("Ce produit est actuellement en rupture de stock."); return; }
    if (state.context.kind === "public") { notice("Identifiez-vous uniquement pour envoyer votre devis et recevoir la réponse."); openAuth(); return; }
    var m = modal('<button type="button" class="af-modal-x" aria-label="Fermer">×</button><h3>Demander un devis</h3><p class="af-quote-prod">' + esc(p.name) + '</p><label for="afqQ">Quantité souhaitée</label><input id="afqQ" type="text" maxlength="60" placeholder="Ex. 200 sachets"><label for="afqM">Message</label><textarea id="afqM" rows="4" maxlength="1500" placeholder="Pays de livraison, délais, questions…"></textarea><div class="af-actions"><button type="button" class="af-market-primary" id="afqGo">Envoyer ma demande</button><button type="button" class="af-market-secondary" id="afqNo">Annuler</button></div>');
    m.querySelector(".af-modal-x").onclick = closeModal; m.querySelector("#afqNo").onclick = closeModal;
    m.querySelector("#afqQ").value=quantity||state.wantedUnits||"";
    m.querySelector("#afqGo").onclick = async function () {
      var b = this; b.disabled = true;
      try {
        var request = { productId: p.id, qty: m.querySelector("#afqQ").value.trim(), message: m.querySelector("#afqM").value.trim() };
        var r = await sb().functions.invoke("afriflow-market-quote", { body: request });
        if (r.error) { var details = ""; try { details = (await r.error.context.json()).error || ""; } catch (ignore) {} throw new Error(details || r.error.message); }
        if (r.data && r.data.error) throw new Error(r.data.error);
        closeModal(); notice("Demande envoyée à AfriFlow. L’équipe a reçu une alerte urgente et vous répondra rapidement.");
      } catch (error) { b.disabled = false; notice("Envoi impossible : " + (error.message || error)); }
    };
  }

  /* ---------- Portail commercial partenaire ---------- */
  async function partnerCall(action, body) {
    var result = await sb().functions.invoke("afriflow-partner-portal", { body: Object.assign({ action: action }, body || {}) });
    if (result.error) { var message = result.error.message || "Service partenaire indisponible"; try { var details = await result.error.context.json(); message = details.error || message; } catch (ignore) {} throw new Error(message); }
    if (result.data && result.data.error) throw new Error(result.data.error);
    return result.data;
  }
  function partnerMoney(amount, currency) { return formatPrice(amount, currency || "XOF"); }
  function partnerStatus(status) {
    var labels = { requested: "À valider", approved: "Validée", supplied: "Prête à vendre", rejected: "Refusée", closed: "Clôturée", pending_review: "À contrôler", validated: "Validée", settled: "Réglée" };
    return '<span class="af-market-tag ' + esc(status) + '">' + esc(labels[status] || status) + "</span>";
  }

  function disputeType(v){
    return ({qualite:"Qualité",quantite:"Quantité",livraison:"Livraison",emballage:"Emballage",tracabilite:"Traçabilité",autre:"Autre"})[v]||v;
  }
  function disputeStatus(v){
    return ({open:"Ouverte",in_review:"En cours d’examen",resolved:"Résolue",rejected:"Non retenue"})[v]||v;
  }
  function partnerTraceHtml(orders,reports,products){
    return '<section class="af-partner-card af-trace" aria-label="Traçabilité des allocations"><h2>Traçabilité des produits</h2><p>Informations vérifiées dans les demandes et déclarations AfriFlow. Une étape non enregistrée n’est pas présentée comme réalisée.</p>'
      +(orders.length?orders.map(function(o){
        var p=products.filter(function(x){return x.id===o.product_id})[0]||((Array.isArray(o.product)?o.product[0]:o.product)||{});
        var sales=reports.filter(function(r){return r.order_id===o.id});
        var qty=sales.filter(function(r){return r.status!=="rejected"}).reduce(function(n,r){return n+Number(r.quantity_sold||0)},0);
        return '<details class="af-trace-item"><summary><b>'+esc(p.name||"Produit")+'</b> · '+esc(String(o.quantity_requested||0))+' unités · '+partnerStatus(o.status)+'</summary>'
          +'<div class="af-trace-meta"><span>Identifiant allocation : <code>'+esc(o.id)+'</code></span><span>Origine déclarée : '+esc(p.origin_country||"Non renseignée")+'</span><span>Numéro de lot : non renseigné dans le système actuel</span><span>Quantités vendues déclarées (hors rejets) : '+esc(qty)+'</span></div>'
          +'<ol class="af-trace-steps"><li>Demande enregistrée : '+esc(new Date(o.created_at).toLocaleString("fr-FR"))+'</li>'
          +'<li>Statut actuel : '+esc(partnerStatus(o.status).replace(/<[^>]*>/g,""))+' (dernière mise à jour : '+esc(new Date(o.updated_at||o.created_at).toLocaleString("fr-FR"))+')</li>'
          +sales.map(function(r){return '<li>Vente déclarée le '+esc(new Date(r.created_at).toLocaleString("fr-FR"))+' · '+esc(r.quantity_sold)+' unités · '+partnerStatus(r.status)+'</li>'}).join("")
          +'</ol><p><small>Les dates détaillées de préparation, transport et livraison ne sont pas encore renseignées.</small></p></details>';
      }).join(""):'<p>Aucune allocation à tracer.</p>')+'</section>';
  }
  function partnerAnalyticsHtml(reports,orders){
    function rawMoney(n,c){
      try{return new Intl.NumberFormat("fr-FR",{style:"currency",currency:c,maximumFractionDigits:c==="XOF"||c==="XAF"?0:2}).format(n)}
      catch(e){return Number(n).toLocaleString("fr-FR")+" "+c}
    }
    var accepted=reports.filter(function(r){return r.status!=="rejected"});
    var currencies={};accepted.forEach(function(r){currencies[r.currency||"XOF"]=true});
    var codes=Object.keys(currencies);
    var code=codes.length===1?codes[0]:null;
    var rows=[],now=new Date();
    for(var i=5;i>=0;i--){
      var d=new Date(now.getFullYear(),now.getMonth()-i,1),year=d.getFullYear(),month=d.getMonth();
      var sample=code?accepted.filter(function(r){var x=new Date(r.created_at);return (r.currency||"XOF")===code&&x.getFullYear()===year&&x.getMonth()===month}):[];
      rows.push({label:d.toLocaleDateString("fr-FR",{month:"short"}),total:sample.reduce(function(n,r){return n+Number(r.gross_amount||0)},0)});
    }
    var max=Math.max(1,...rows.map(function(r){return r.total}));
    return '<section class="af-partner-card af-analytics"><h2>Tableau de bord commercial</h2><div class="af-analytics-stats"><span><b>'+orders.length+'</b> Allocations</span><span><b>'+reports.length+'</b> Déclarations de ventes</span><span><b>'+reports.filter(function(r){return r.status==="pending_review"}).length+'</b> En contrôle</span></div>'
      +(code?'<h3>Évolution mensuelle des ventes déclarées ('+esc(code)+')</h3><div class="af-chart" role="img" aria-label="Chiffre d’affaires déclaré des six derniers mois"><div class="af-chart-bars">'
        +rows.map(function(r){return '<div class="af-chart-col" title="'+esc(r.label)+' : '+esc(rawMoney(r.total,code))+'"><span>'+esc(r.total?rawMoney(r.total,code):"0")+'</span><div class="af-chart-bar" style="height:'+Math.max(3,Math.round(r.total/max*110))+'px"></div><small>'+esc(r.label)+'</small></div>'}).join("")+'</div></div>'
        :'<p>Graphique monétaire indisponible : aucune vente enregistrée ou plusieurs devises différentes. Les montants ne sont pas additionnés entre devises.</p>')
      +'<small>Indicateurs calculés uniquement à partir des allocations et ventes déclarées dans AfriFlow ; ils ne remplacent pas une comptabilité validée.</small></section>';
  }
  function partnerDisputesHtml(orders,products){
    var opts=orders.map(function(o){
      var p=products.filter(function(x){return x.id===o.product_id})[0]||((Array.isArray(o.product)?o.product[0]:o.product)||{});
      return '<option value="'+esc(o.id)+'">'+esc(p.name||"Produit")+' · '+esc(o.quantity_requested)+' unités</option>';
    }).join("");
    return '<section class="af-partner-card af-disputes af-partner-section" id="afPartnerDisputeSection"><div class="af-dispute-title"><span class="af-dispute-mark" aria-hidden="true">'+icon("alert")+'</span><div><h2>Signaler un problème de produit</h2><p>Votre signalement est confidentiel et suivi par AfriFlow.</p></div></div><p>Contestez un défaut de qualité, de quantité, d’emballage, de livraison ou de traçabilité. AfriFlow répondra dans votre espace.</p>'
      +'<form id="afPartnerDisputeForm"><label>Allocation concernée<select name="orderId" required><option value="">Choisir une allocation</option>'+opts+'</select></label>'
      +'<label>Nature du problème<select name="category" required><option value="qualite">Qualité du produit</option><option value="quantite">Quantité manquante</option><option value="livraison">Livraison ou transport</option><option value="emballage">Emballage endommagé</option><option value="tracabilite">Origine / lot / traçabilité</option><option value="autre">Autre</option></select></label>'
      +'<label>Référence du lot, si connue<input name="batch" maxlength="100" placeholder="Facultatif — code imprimé sur le sachet"></label>'
      +'<label>Expliquez précisément le problème<textarea name="description" required minlength="15" maxlength="3000" rows="4" placeholder="Produit, quantité, défaut constaté, date, conséquences…"></textarea></label>'
      +'<label class="af-dispute-attachments">Photos ou vidéos du produit (facultatif)<input type="file" name="evidence" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm" multiple><small>Jusqu’à 3 fichiers, 25 Mo maximum chacun. Les pièces sont conservées de manière sécurisée par AfriFlow. Seuls le partenaire concerné et l’administration autorisée peuvent y accéder.</small></label>'
      +'<p class="af-partner-form-status" id="afPartnerDisputeStatus" role="status" aria-live="polite"></p>'
      +'<button type="submit" class="af-market-primary"'+(orders.length?"":" disabled") +'>Envoyer la contestation</button></form>'
      +'<h3>Mes contestations ('+state.disputes.length+')</h3>'
      +(state.disputes.length?state.disputes.map(function(d){return '<article class="af-dispute-entry"><div><b>'+esc(disputeType(d.category))+'</b> · '+esc(disputeStatus(d.status))+'</div><small>'+esc(new Date(d.created_at).toLocaleString("fr-FR"))+' · Allocation '+esc(d.order_id)+'</small><p>'+esc(d.description)+'</p>'+(d.batch_reference?'<small>Lot déclaré : '+esc(d.batch_reference)+'</small>':'')+(d.admin_response?'<p><b>Réponse AfriFlow :</b> '+esc(d.admin_response)+'</p>':'')
        +disputeEvidenceHtml(d.id,state.disputeFiles)+'</article>'}).join(""):'<p>Aucune contestation envoyée.</p>')
      +'</section>';
  }

  async function partnerDropboxCall(body){
    var r=await sb().functions.invoke("afriflow-partner-dropbox",{body:body});
    if(r.error||!r.data||r.data.error)throw new Error(r.data&&r.data.error||r.error&&r.error.message||"Service de fichiers AfriFlow temporairement indisponible");
    return r.data;
  }
  function partnerChunkBase64(bytes){
    var s="";for(var i=0;i<bytes.length;i+=16384)s+=String.fromCharCode.apply(null,bytes.subarray(i,i+16384));
    return btoa(s);
  }
  async function partnerDropboxUpload(disputeId,file,onProgress){
    var fileId=crypto.randomUUID(),size=2*1024*1024,offset=0,ticket="",last=null;
    while(offset<file.size){
      var end=Math.min(file.size,offset+size);
      var bytes=new Uint8Array(await file.slice(offset,end).arrayBuffer());
      var action=!ticket?"upload_start":end===file.size?"upload_finish":"upload_append";
      last=await partnerDropboxCall({action:action,disputeId:disputeId,fileId:fileId,fileName:file.name,mime:file.type,size:file.size,offset:offset,ticket:ticket,data:partnerChunkBase64(bytes)});
      ticket=last.ticket||ticket;offset=end;
      if(onProgress)onProgress(offset,file.size);
    }
    if(last&&last.ticket){
      last=await partnerDropboxCall({action:"upload_finish",disputeId:disputeId,fileId:fileId,fileName:file.name,mime:file.type,size:file.size,offset:file.size,ticket:ticket,data:""});
    }
    return last;
  }
  function disputeEvidenceHtml(disputeId,files){
    var items=(files||[]).filter(function(f){return f.dispute_id===disputeId});
    return items.length?'<div class="af-dispute-evidence-list"><strong>Pièces jointes</strong>'
      +items.map(function(f){return '<button type="button" class="af-dispute-evidence-link" data-dispute-file="'+esc(f.object_path||"")+'" data-dropbox-file="'+esc(f.id||"")+'" data-dispute-id="'+esc(disputeId)+'">'+icon(String(f.content_type||"").startsWith("video/")?"video":"camera")+'<span>'+esc(f.file_name)+'</span>'+'</button>';}).join("")
      +'</div>':"";
  }
  function bindDisputeEvidenceLinks(root){
    if(!root||!sb())return;
    root.querySelectorAll("[data-dispute-file]").forEach(function(button){
      button.onclick=async function(){
        var path=button.dataset.disputeFile;
        var tab=window.open("about:blank","_blank");
        if(tab){tab.opener=null;tab.document.title="Pièce jointe AfriFlow";}
        try{
          var url;
          if(button.dataset.dropboxFile){
            url=(await partnerDropboxCall({action:"download",disputeId:button.dataset.disputeId,fileId:button.dataset.dropboxFile})).url;
          }else{
            var result=await sb().storage.from("afriflow-partner-evidence").createSignedUrl(path,90);
            if(result.error||!result.data||!result.data.signedUrl)throw new Error(result.error&&result.error.message||"Lien indisponible");
            url=result.data.signedUrl;
          }
          if(tab)tab.location.replace(url);
          else window.location.assign(url);
        }catch(error){if(tab)tab.close();notice("Impossible d’ouvrir la pièce : "+error.message);}
      };
    });
  }
  async function loadPartnerDisputes(){
    if(!sb())return;
    var result=await sb().from("afriflow_partner_disputes").select("id,order_id,category,description,batch_reference,status,admin_response,created_at").order("created_at",{ascending:false}).limit(100);
    if(result.error){notice("Contestations indisponibles : "+result.error.message);return}
    state.disputes=result.data||[];
    var ids=state.disputes.map(function(d){return d.id});
    if(ids.length){
      var media=await Promise.all([
        sb().from("afriflow_partner_dispute_files").select("dispute_id,object_path,file_name,content_type").in("dispute_id",ids),
        sb().from("afriflow_partner_dropbox_files").select("id,dispute_id,dropbox_path,file_name,content_type").in("dispute_id",ids)
      ]);
      state.disputeFiles=(media[0].data||[]).concat(media[1].data||[]);
      if(media[0].error||media[1].error)notice("Certaines pièces jointes sont indisponibles.");
    }else state.disputeFiles=[];
    if(roleMode(state.context.market)==="partner_approved")render();
  }
  async function loadAdminDisputes(target){
    var host=el(target);if(!host||!isAdmin()||!sb())return;
    var r=await sb().from("afriflow_partner_disputes").select("id,partner_user_id,order_id,category,description,batch_reference,status,admin_response,created_at").order("created_at",{ascending:false}).limit(150);
    if(r.error){host.textContent="Contestations indisponibles : "+r.error.message;return}
    if(!host.isConnected)return;
    var fileIds=(r.data||[]).map(function(d){return d.id});
    var fileRows=fileIds.length?await Promise.all([
      sb().from("afriflow_partner_dispute_files").select("dispute_id,object_path,file_name,content_type").in("dispute_id",fileIds),
      sb().from("afriflow_partner_dropbox_files").select("id,dispute_id,dropbox_path,file_name,content_type").in("dispute_id",fileIds)
    ]):[{data:[]},{data:[]}];
    state.adminDisputeFiles=(fileRows[0].data||[]).concat(fileRows[1].data||[]);
    host.innerHTML='<h3>Contestations des partenaires ('+r.data.length+')</h3>'
      +(r.data.length?r.data.map(function(d){
        return '<form class="af-dispute-admin" data-dispute="'+esc(d.id)+'"><b>'+esc(disputeType(d.category))+'</b> · '+esc(d.partner_user_id)+'<small>Allocation : '+esc(d.order_id)+' · '+esc(new Date(d.created_at).toLocaleString("fr-FR"))+'</small><p>'+esc(d.description)+'</p>'
        +(d.batch_reference?'<small>Lot indiqué : '+esc(d.batch_reference)+'</small>':'')
        +disputeEvidenceHtml(d.id,state.adminDisputeFiles)
        +'<label>État<select name="status"><option value="open"'+(d.status==="open"?' selected':'')+'>Ouverte</option><option value="in_review"'+(d.status==="in_review"?' selected':'')+'>En cours</option><option value="resolved"'+(d.status==="resolved"?' selected':'')+'>Résolue</option><option value="rejected"'+(d.status==="rejected"?' selected':'')+'>Non retenue</option></select></label>'
        +'<label>Réponse au partenaire<textarea name="response" maxlength="3000" rows="3">'+esc(d.admin_response||"")+'</textarea></label><button type="submit" class="af-market-secondary">Enregistrer la décision</button></form>';
      }).join(""):'<p>Aucune contestation en attente ou enregistrée.</p>');
    bindDisputeEvidenceLinks(host);
    host.querySelectorAll("form[data-dispute]").forEach(function(form){
      form.onsubmit=async function(ev){
        ev.preventDefault();
        var b=form.querySelector("button"),fields=new FormData(form),status=String(fields.get("status")),response=String(fields.get("response")||"").trim();
        if(["resolved","rejected"].includes(status)&&response.length<10){notice("Indiquez une réponse d’au moins 10 caractères pour clôturer.");return}
        b.disabled=true;
        var result=await sb().from("afriflow_partner_disputes").update({status:status,admin_response:response||null}).eq("id",form.dataset.dispute).select("id");
        if(result.error){notice(result.error.message);b.disabled=false;return}
        try{await partnerDropboxCall({action:"archive",disputeId:form.dataset.dispute});}
        catch(error){notice("Décision enregistrée, mais archive Dropbox à synchroniser : "+error.message);}
        notice("Décision enregistrée.");loadAdminDisputes(target);
      };
    });
  }
  function partnerDisplayName() {
    var profile = window.afriMarketSession || {};
    var complete = String(window.USER_NAME || profile.display_name || "").trim();
    if (!complete) complete = [profile.first_name,profile.last_name].filter(Boolean).join(" ").trim();
    return complete || "Partenaire";
  }
  // The commercial market determines the display currency, not the partner's nationality.
  // Never convert settled or pending earnings without a verified exchange rate.
  function partnerMarketCurrency(code, reports) {
    var table = {
      XOF:"BJ BF CI GW ML NE SN TG".split(" "), XAF:"CM CF CG GA GQ TD".split(" "),
      EUR:"AD AT BE CY DE EE ES FI FR GR HR IE IT LT LU LV MC ME MT NL PT SI SK SM VA".split(" "),
      USD:"EC FM MH PA PW SV TL US ZW".split(" "), GBP:["GB"], CAD:["CA"],
      GHS:["GH"], NGN:["NG"], GMD:["GM"], GNF:["GN"], SLL:["SL"], LRD:["LR"],
      DZD:["DZ"], MAD:["MA"], TND:["TN"], LYD:["LY"], EGP:["EG"], SDG:["SD"],
      ETB:["ET"], ERN:["ER"], DJF:["DJ"], SOS:["SO"], KES:["KE"], UGX:["UG"], TZS:["TZ"],
      RWF:["RW"], BIF:["BI"], CDF:["CD"], AOA:["AO"], ZMW:["ZM"], MWK:["MW"], MZN:["MZ"],
      ZAR:["ZA"], NAD:["NA"], BWP:["BW"], SZL:["SZ"], LSL:["LS"], MGA:["MG"], MUR:["MU"],
      SCR:["SC"], CVE:["CV"], STN:["ST"], KMF:["KM"], SSP:["SS"], MRU:["MR"], KWD:["KW"],
      AED:["AE"], CNY:["CN"], JPY:["JP"], INR:["IN"], BRL:["BR"], CHF:["CH"], AUD:["AU"],
      NZD:["NZ"], TRY:["TR"], RUB:["RU"], KRW:["KR"], SAR:["SA"], QAR:["QA"]
    };
    var iso=String(code||"").toUpperCase();
    var currency=Object.keys(table).filter(function(key){return table[key].indexOf(iso)>-1;})[0];
    if(currency)return currency;
    var fromSales = Array.from(new Set((reports||[]).map(function(r){return String(r.currency||"").toUpperCase();}).filter(function(value){return /^[A-Z]{3}$/.test(value);})));
    return fromSales.length===1 ? fromSales[0] : null;
  }
  function partnerEarningsHtml(reports, statuses, marketCurrency) {
    var totals=Object.create(null);
    reports.filter(function(r){return statuses.indexOf(r.status)>-1;}).forEach(function(r){
      var currency=String(r.currency||marketCurrency||"").toUpperCase();
      var amount=Number(r.partner_net_amount);
      if(!/^[A-Z]{3}$/.test(currency)||!Number.isFinite(amount)||amount<0)return;
      totals[currency]=(totals[currency]||0)+amount;
    });
    var currencies=Object.keys(totals).sort(function(a,b){return (a===marketCurrency?-1:0)-(b===marketCurrency?-1:0)||a.localeCompare(b);});
    if(!currencies.length){
      return marketCurrency ? '<span class="af-partner-money-line">'+esc(partnerFormatEarnings(0,marketCurrency))+'</span>'
        : '<span class="af-partner-money-line">Devise du marché non renseignée</span>';
    }
    return currencies.map(function(currency){
      return '<span class="af-partner-money-line">'+esc(partnerFormatEarnings(totals[currency],currency))+'</span>';
    }).join("");
  }
  function partnerFormatEarnings(amount, currency){
    var n=Number(amount)||0,decimals=["XOF","XAF","GNF","DJF","KMF","RWF","UGX","JPY","KRW"].indexOf(currency)>-1?0:2;
    var digits=new Intl.NumberFormat("fr-FR",{minimumFractionDigits:0,maximumFractionDigits:decimals}).format(n);
    return digits+" "+(currency==="XOF"||currency==="XAF"?"FCFA":currency);
  }
  function assignedPartnerMarket() {
    var market = state.partner && state.partner.market;
    return {
      name: market && typeof market.market_name==="string" && market.market_name.trim() ? market.market_name.trim() : (state.partner ? "Marché non attribué" : "Chargement du marché…"),
      code: market && /^[A-Z]{2}$/.test(String(market.country_code||"").toUpperCase()) ? String(market.country_code).toUpperCase() : ""
    };
  }
  function partnerLandingHeader() {
    var data=state.partner,reports=data&&data.enabled&&Array.isArray(data.reports)?data.reports:[];
    var market=assignedPartnerMarket(), currency=partnerMarketCurrency(market.code,reports);
    var ready=Boolean(data&&data.enabled), toValidate=partnerEarningsHtml(reports,["pending_review"],currency);
    var validated=partnerEarningsHtml(reports,["validated"],currency);
    return '<section class="af-partner-landing" aria-label="Tableau de bord partenaire">'
      + '<div class="af-partner-wallet" aria-label="Solde commercial du partenaire">'
      + '<div class="af-partner-wallet-top"><img class="af-partner-company-logo" src="logo.svg?v=2" alt="AfriFlow" loading="lazy"><span class="af-partner-market-tag" aria-label="Marché attribué">'+esc(market.name)+'</span></div>'
      + '<div class="af-partner-wallet-body">'
      + '<h2>Vos gains sur ventes</h2>'
      + '<div class="af-partner-wallet-value" data-af-partner-amount>'+(ready?toValidate:'<span class="af-partner-money-line">Chargement des ventes…</span>')+'</div>'
      + '<p>Part partenaire des ventes déclarées, en attente de validation par AfriFlow.</p>'
      + '<div class="af-partner-wallet-pending"><span>Validé<small>Part partenaire des ventes validées par AfriFlow, non encore réglées</small></span><strong>'+(ready?validated:'—')+'</strong></div>'
      + '</div></div>'
      + '<div class="af-partner-welcome" aria-label="Accueil du partenaire"><div class="af-partner-identity"><strong class="af-partner-full-name">'+esc(partnerDisplayName())+'</strong></div>'
      + '<h1 class="af-partner-welcome-title" aria-label="Bienvenue"><span class="af-welcome-animated af-partner-welcome-word" lang="fr" aria-hidden="true">Bienvenue</span></h1>'
      + '<div class="af-partner-welcome-logo" id="afPartnerCountryLogo"><img src="logo.svg?v=2" alt="Logo officiel AfriFlow" loading="lazy"></div></div>'
      + '</section>';
  }
  function partnerLandingProducts() {
    var products=filteredProducts().filter(function(item){return !isAnnouncement(item);});
    return '<section class="af-partner-catalog" aria-label="Produits AfriFlow"><div class="af-market-section-head" id="afProductsTop"><h2>Nos produits AfriFlow</h2><p>Découvrez les références disponibles à la vente.</p></div>'
      + productsHtml(products) + '</section>';
  }
  function partnerContent() {
    var data = state.partner;
    if (!data) return '<section class="af-market-wait"><h1>Préparation de votre espace partenaire</h1><p>Nous vérifions vos conditions commerciales sécurisées…</p></section>';
    if (!data.enabled) return '<section class="af-market-wait"><h1>Votre partenariat attend validation</h1><p>AfriFlow doit d’abord définir votre pourcentage commercial et activer votre accès. Vos droits de partenaire ne sont jamais attribués automatiquement.</p><button type="button" class="af-market-secondary" id="afPartnerRefresh">Actualiser</button></section>';
    var terms = data.terms || {}, orders = data.orders || [], reports = data.reports || [], products = data.products || [];
    var pending = reports.filter(function (report) { return report.status === "pending_review"; });
    var accepted=reports.filter(function(report){return report.status!=="rejected"});
    function reportTotal(rows,field){
      var currencies=new Set(rows.map(function(report){return report.currency||"XOF"}));
      if(currencies.size>1)return "Plusieurs devises";
      var total=rows.reduce(function(sum,report){return sum+Number(report[field]||0)},0);
      return partnerMoney(total,rows.length?rows[0].currency||"XOF":"XOF");
    }
    var grossText=reportTotal(accepted,"gross_amount");
    var dueText=reportTotal(accepted.filter(function(report){return report.status!=="settled"}),"afriflow_amount");
    var sellable = orders.filter(function (order) { return order.status === "approved" || order.status === "supplied"; });
    var productOpts = products.map(function (product) { return '<option value="' + esc(product.id) + '">' + esc(product.name) + ' · ' + esc(partnerFormatEarnings(product.price,product.currency||"XOF")) + '</option>'; }).join("");
    var orderOpts = sellable.map(function (order) { var product = Array.isArray(order.product) ? order.product[0] : order.product; return '<option value="' + esc(order.id) + '">' + esc(product && product.name || "Produit") + ' · allocation ' + esc(order.quantity_requested) + ' unités</option>'; }).join("");
    var simulatorOpts=products.map(function(product){return '<option value="'+esc(product.id)+'">'+esc(product.name)+' · '+esc(partnerFormatEarnings(product.price,product.currency||"XOF"))+'</option>'}).join("");
    return '<section class="af-partner-portal" id="afPartnerActivity"><div class="af-partner-portal-intro"><h2>Votre activité commerciale</h2><p>Préparez les allocations, déclarez vos ventes et consultez vos résultats.</p><span>Part AfriFlow : ' + esc(Number(terms.commission_rate || 0).toLocaleString("fr-FR")) + ' %</span></div>'
      + '<div class="af-partner-kpis"><article><small>Chiffre d’affaires déclaré</small><b>' + esc(grossText) + '</b><span>Toutes ventes hors refus</span></article><article><small>À reverser à AfriFlow</small><b>' + esc(dueText) + '</b><span>Selon votre taux personnalisé</span></article><article><small>Déclarations à contrôler</small><b>' + pending.length + '</b><span>AfriFlow est déjà alerté</span></article></div>'
      + '<section class="af-partner-card af-sale-simulator af-partner-section" aria-label="Simulateur de vente"><div class="af-sale-sim-header"><h2>Simuler une vente</h2><span class="af-sim-badge">Simulation · Aucun enregistrement</span></div><p>Testez librement un scénario commercial. Les ventes simulées ne modifient ni les stocks, ni le chiffre d’affaires déclaré, ni les commissions dues. Aucune alerte n’est envoyée.</p>'
      +'<form id="afPartnerSimulator" class="af-partner-sim-form"><label>Produit<select required name="productId"><option value="">Choisir un produit</option>'+simulatorOpts+'</select></label><label>Quantité prévue<input name="quantity" type="number" min="1" max="1000000" step="1" required placeholder="Ex. 50"></label><div class="af-sim-catalog-price"><span>Prix catalogue unitaire</span><strong id="afSimulationCatalogPrice">Sélectionnez un produit</strong><small id="afSimulationFormula">Quantité × prix catalogue = chiffre d’affaires prévisionnel</small></div><div id="afSimulationOutput" class="af-sim-output" role="status" aria-live="polite">Sélectionnez un produit et indiquez la quantité pour obtenir une simulation.</div><button type="submit" class="af-market-secondary af-partner-submit">Calculer la simulation</button></form>'
      +'<small>Les prévisions sont indicatives, hors éventuels frais, taxes, remises ou retours. Pour enregistrer une véritable vente, utilisez la déclaration ci-dessous après validation de votre allocation.</small></section>'
      + '<div class="af-partner-grid"><form class="af-partner-card af-partner-section af-partner-order" id="afPartnerOrder"><h2>1. Préparer une commande</h2><p>Sélectionnez les produits souhaités. AfriFlow valide ensuite votre allocation avant toute vente réelle.</p><label>Produit<select required name="productId"><option value="">Sélectionner un produit</option>' + productOpts + '</select></label><label>Quantité demandée<input required name="quantity" type="number" min="1" step="1" placeholder="Ex. 100"></label><label>Message facultatif<textarea name="note" maxlength="1200" placeholder="Lieu de vente, délai souhaité…"></textarea></label><button type="submit" class="af-market-primary af-partner-submit">Envoyer la demande</button><p class="af-partner-form-status" id="afPartnerOrderStatus" aria-live="polite"></p></form>'
      + '<form class="af-partner-card af-partner-report af-partner-section" id="afPartnerSale"><h2>2. Déclarer une vente réelle</h2><p>Une allocation validée est obligatoire. Le prix unitaire est fixé dans cette allocation, sans saisie manuelle.</p><label>Allocation validée<select required name="orderId"><option value="">Sélectionner une allocation</option>' + orderOpts + '</select></label>'+(sellable.length?"":'<p class="af-sale-not-ready">Aucune allocation validée. Vos demandes doivent être approuvées par AfriFlow avant une déclaration réelle. Le simulateur ci-dessus reste accessible.</p>')+'<div class="af-partner-duo"><label>Quantité vendue<input required name="quantity" type="number" min="1" step="1"></label><div class="af-partner-price-readonly"><span>Prix unitaire d’allocation</span><strong id="afPartnerSaleUnitPrice">Sélectionnez une allocation</strong><small>Fixé lors de la commande, non modifiable</small></div></div><label>Note facultative<textarea name="note" maxlength="1200" placeholder="Canal de vente, précision…"></textarea></label><div id="afPartnerCalc" class="af-partner-calc">Le montant net partenaire et la part AfriFlow seront calculés automatiquement.</div><button type="submit" class="af-market-primary af-partner-submit"' + (sellable.length ? "" : " disabled") + '>Déclarer et alerter</button><p class="af-partner-form-status" id="afPartnerSaleStatus" aria-live="polite"></p></form></div>'
      + '<div class="af-partner-mosaic" id="afPartnerInsights"><div class="af-partner-mosaic-heading"><h2>Suivi et accompagnement</h2><p>Vos résultats, allocations, documents et signalements au même endroit.</p></div>'
      + partnerAnalyticsHtml(reports,orders)
      + partnerTraceHtml(orders,reports,products)
      + partnerDisputesHtml(orders,products)
      + '<section class="af-partner-card af-partner-follow"><h2>Suivi des allocations</h2>' + (orders.length ? '<div class="af-partner-list">' + orders.map(function (order) { var product = Array.isArray(order.product) ? order.product[0] : order.product; return '<article><div><b>' + esc(product && product.name || "Produit") + '</b><small>' + esc(order.quantity_requested) + ' unités demandées · ' + esc(partnerMoney(order.unit_price, order.currency)) + ' / unité</small></div>' + partnerStatus(order.status) + '</article>'; }).join("") + '</div>' : '<p class="af-partner-empty">Aucune demande produit pour le moment.</p>') + '</section>'
      + '<section class="af-partner-card af-partner-follow"><h2>Historique financier</h2>' + (reports.length ? '<div class="af-partner-list">' + reports.map(function (report) { var product = Array.isArray(report.product) ? report.product[0] : report.product; return '<article><div><b>' + esc(product && product.name || "Produit") + '</b><small>' + esc(report.quantity_sold) + ' vendu(s) · CA ' + esc(partnerMoney(report.gross_amount, report.currency)) + ' · net partenaire ' + esc(partnerMoney(report.partner_net_amount, report.currency)) + '</small></div>' + partnerStatus(report.status) + '</article>'; }).join("") + '</div>' : '<p class="af-partner-empty">Vos ventes déclarées apparaîtront ici.</p>') + '</section>'
      + '</div>'
      + (terms.payment_notes ? '<aside class="af-partner-note" aria-label="Conditions financières AfriFlow"><b>Note AfriFlow :</b> ' + esc(terms.payment_notes) + '</aside>' : '') + '</section>';
  }
  async function loadPartnerPortal() {
    if (!sb()) return;
    try { state.partner = await partnerCall("dashboard"); render(); await loadPartnerDisputes(); }
    catch (error) { state.partner = { enabled: false, error: error.message || "Portail indisponible" }; render(); notice(error.message || "Portail partenaire indisponible"); }
  }

  function runPartnerSaleSimulation(){
    var form=el("afPartnerSimulator"),out=el("afSimulationOutput"),data=state.partner;
    if(!form||!out||!data)return;
    var selected=form.querySelector('[name="productId"]').value;
    var product=(data.products||[]).find(function(p){return p.id===selected});
    var rawQty=form.querySelector('[name="quantity"]').value.trim();
    var quantity=Number(rawQty),price=product&&product.price!=null?Number(product.price):NaN;
    var currency=String(product&&product.currency||"XOF").toUpperCase();
    var rate=Number(data.terms&&data.terms.commission_rate);
    var priceBox=el("afSimulationCatalogPrice"),formula=el("afSimulationFormula");
    if(priceBox)priceBox.textContent=product&&Number.isFinite(price)&&price>=0?partnerFormatEarnings(price,currency):"Sélectionnez un produit";
    if(formula)formula.textContent=product&&Number.isSafeInteger(quantity)&&quantity>0&&Number.isFinite(price)&&price>=0
      ?quantity.toLocaleString("fr-FR")+" × "+partnerFormatEarnings(price,currency)+" = "+partnerFormatEarnings(Math.round(quantity*price*100)/100,currency)
      :"Quantité × prix catalogue = chiffre d’affaires prévisionnel";
    if(!product||!rawQty||!Number.isSafeInteger(quantity)||quantity<1||quantity>1000000||!Number.isFinite(price)||price<0||!Number.isFinite(rate)||rate<0||rate>100){
      out.textContent="Sélectionnez un produit et indiquez une quantité valide pour calculer la simulation.";
      return;
    }
    var round=function(n){return Math.round((n+Number.EPSILON)*100)/100};
    var gross=round(quantity*price),share=round(gross*rate/100),net=round(gross-share);
    if(!Number.isFinite(gross)||gross>1000000000000){out.textContent="Montant trop élevé pour cette simulation.";return}
    out.innerHTML='<strong>Simulation — sans enregistrement</strong>'
      +'<div class="af-sim-formula">'+esc(quantity.toLocaleString("fr-FR"))+' × '+esc(partnerFormatEarnings(price,currency))+' = <strong>'+esc(partnerFormatEarnings(gross,currency))+'</strong></div>'
      +'<div class="af-sim-stats"><span>Chiffre d’affaires prévu<b>'+esc(partnerFormatEarnings(gross,currency))+'</b></span><span>Part AfriFlow ('+esc(rate)+' %)<b>'+esc(partnerFormatEarnings(share,currency))+'</b></span><span>Part partenaire ('+esc(round(100-rate))+' %)<b>'+esc(partnerFormatEarnings(net,currency))+'</b></span></div>'
      +'<small>Simulation indicative. Aucun stock, paiement ou montant dû n’a été modifié.</small>';
  }
  function updatePartnerCalculation() {
    var box=el("afPartnerCalc"),form=el("afPartnerSale"),terms=state.partner&&state.partner.terms;
    if(!box||!form||!terms)return;
    var orderId=form.querySelector('[name="orderId"]').value;
    var order=(state.partner&&state.partner.orders||[]).find(function(o){return o.id===orderId&&["approved","supplied"].includes(o.status)});
    var unitBox=el("afPartnerSaleUnitPrice");
    if(!order){
      if(unitBox)unitBox.textContent="Sélectionnez une allocation";
      box.textContent="Sélectionnez une allocation validée pour afficher le calcul.";
      return;
    }
    var unit=Number(order.unit_price),currency=String(order.currency||"XOF").toUpperCase();
    if(unitBox)unitBox.textContent=Number.isFinite(unit)&&unit>=0?partnerFormatEarnings(unit,currency):"Prix indisponible";
    var rawQty=form.querySelector('[name="quantity"]').value;
    var qty=Number(rawQty),rate=Number(terms.commission_rate);
    if(rawQty===""||!Number.isSafeInteger(qty)||qty<1||!Number.isFinite(unit)||unit<0||!Number.isFinite(rate)||rate<0||rate>100){
      box.textContent="Indiquez la quantité vendue pour calculer les montants.";
      return;
    }
    var round=function(n){return Math.round((n+Number.EPSILON)*100)/100};
    var gross=round(qty*unit),share=round(gross*rate/100),net=round(gross-share);
    box.innerHTML='<strong>Calcul de la vente</strong><div class="af-sim-formula">'+esc(qty.toLocaleString("fr-FR"))+' × '+esc(partnerFormatEarnings(unit,currency))+' = <b>'+esc(partnerFormatEarnings(gross,currency))+'</b></div>'
      +'<div class="af-sim-stats"><span>CA déclaré<b>'+esc(partnerFormatEarnings(gross,currency))+'</b></span><span>Part AfriFlow<b>'+esc(partnerFormatEarnings(share,currency))+'</b></span><span>Part partenaire<b>'+esc(partnerFormatEarnings(net,currency))+'</b></span></div>';
  }
  async function accessCall(action,body) {
    var result=await sb().functions.invoke("afriflow-access-admin",{body:Object.assign({action:action},body||{})});
    if(result.error){
      var message=result.error.message||"Service de gestion des accès indisponible";
      try{var details=await result.error.context.json();message=details.error||message;}catch(ignore){}
      throw new Error(message);
    }
    if(result.data&&result.data.error)throw new Error(result.data.error);
    return result.data;
  }
  /* Gestion des comptes : décisions exclusivement exécutées par la fonction admin. */
  async function loadAccessAdmin(targetId) {
    // Reuse the exact same server-controlled approvals in Marketplace and Administration.
    var host=el(targetId||"afAccessAdmin");
    if(!host||!isAdmin()||!sb())return;
    try{
      var data=await accessCall("list");
      if(!host.isConnected)return;
      var users=data.users||[], history=data.history||[];
      var pendingPartners=users.filter(function(u){return u.access_mode==="partner_waiting"});
      var sortedUsers=users.slice().sort(function(a,b){
        return Number(b.access_mode==="partner_waiting")-Number(a.access_mode==="partner_waiting");
      });
      var nClient=users.filter(function(u){return u.access_mode==="client"}).length;
      var nPartner=users.filter(function(u){return u.requested_role==="partner"}).length;
      var nShareholder=users.filter(function(u){return u.requested_role==="shareholder"}).length;
      var legacy=users.filter(function(u){return u.legacy});
      var labels={client:"Client",collaborator:"Ancien collaborateur",partner_waiting:"Partenaire en attente",partner_approved:"Partenaire approuvé",shareholder_pending:"Actionnaire en attente",shareholder_approved:"Actionnaire approuvé"};
      host.innerHTML='<h3>Administration · Gestion des utilisateurs et des accès</h3>'
       +'<p>Demandes de partenariat en attente : <b>'+pendingPartners.length+'</b>. Vérifiez l’identité du demandeur avant de cliquer sur Approuver. Les décisions sont enregistrées côté serveur.</p>'
       +'<p>La connexion Google ne confère aucun droit. Classez les anciens comptes, puis approuvez les demandes vérifiées.</p>'
       +'<div class="af-access-summary"><span>Clients <b>'+nClient+'</b></span><span>Partenaires <b>'+nPartner+'</b></span><span>Actionnaires <b>'+nShareholder+'</b></span><span>Historiques à examiner <b>'+legacy.length+'</b></span></div>'
       +'<label class="af-access-filter">Rechercher un compte<input id="afAccessSearch" type="search" placeholder="Nom ou e-mail" autocomplete="off"></label>'
       +'<div id="afAccessRows">'+(sortedUsers.length?sortedUsers.map(function(u){
         var actions=u.legacy?'<option value="classify_client">Classer Client</option><option value="classify_partner">Classer Partenaire (en attente)</option><option value="classify_shareholder">Classer Actionnaire (en attente)</option>':
           (u.access_mode==="partner_waiting"||u.access_mode==="shareholder_pending"?'<option value="approve">Approuver</option><option value="reject">Refuser / maintenir en attente</option>':
           (u.access_mode==="partner_approved"||u.access_mode==="shareholder_approved"?'<option value="revoke">Révoquer l’accès</option>':""));
         if(["client","partner_waiting","partner_approved"].includes(u.access_mode))actions+='<option value="promote_shareholder">Passer en Actionnaire</option>';
         return '<form class="af-access-user" data-access-user="'+esc(u.user_id)+'" data-search="'+esc(((u.email||"")+" "+(u.name||"")).toLowerCase())+'">'
           +'<div><strong>'+esc(u.email||u.user_id)+'</strong><small>'+esc(u.name||"")+' · '+esc(labels[u.access_mode]||u.access_mode)+'</small></div>'
           +(actions?'<select name="decision" aria-label="Décision pour '+esc(u.email||"ce compte")+'">'+actions+'</select><input name="reason" maxlength="500" placeholder="Motif (recommandé)" aria-label="Motif de décision"><button type="submit" class="af-market-secondary">Appliquer</button>':'<span class="af-partner-enabled">Aucune action nécessaire</span>')
           +'</form>';
       }).join(""):'<p>Aucun utilisateur enregistré.</p>')+'</div>'
       +'<h4>Historique des décisions</h4><div class="af-access-history">'
       +(history.length?history.map(function(h){return '<p><time>'+esc(new Date(h.created_at).toLocaleString("fr-FR"))+'</time> · '+esc(h.action)+' · '+esc(h.previous_access||"—")+' → '+esc(h.new_access)+' · '+esc(h.reason||"Sans motif")+'</p>';}).join(""):'<p>Aucune décision enregistrée.</p>')
       +'</div>';
      var search=host.querySelector("#afAccessSearch");
      if(search)search.oninput=function(){var value=search.value.trim().toLowerCase();host.querySelectorAll("[data-access-user]").forEach(function(row){row.hidden=!!value&&!row.dataset.search.includes(value);});};
      host.querySelectorAll("form[data-access-user]").forEach(function(form){
        form.onsubmit=async function(event){
          event.preventDefault();
          var fields=new FormData(form), decision=String(fields.get("decision")||"");
          if(!decision)return;
          var button=form.querySelector('button[type="submit"]'),reason=String(fields.get("reason")||"");
          var signature=decision+"|"+reason;
          // Two deliberate clicks, without unsupported window.confirm() in the app.
          if(form.dataset.confirming!==signature){
            form.dataset.confirming=signature;
            button.textContent=decision==="promote_shareholder"?"Confirmer le passage en Actionnaire":"Confirmer la décision";
            button.setAttribute("aria-label","Confirmer "+decision+" pour "+(form.querySelector("strong").textContent||"ce compte"));
            return;
          }
          button.disabled=true;
          try{
            var result=await accessCall("decide",{
              userId:form.dataset.accessUser,decision:decision,reason:reason
            });
            notice(result.message||"Décision enregistrée");loadAccessAdmin(targetId);if(!targetId)loadPartnerAdmin();
          }catch(error){notice(error.message||"Décision impossible");button.disabled=false;}
        };
      });
      host.querySelectorAll("form[data-access-user]").forEach(function(form){
        form.onchange=function(){form.dataset.confirming="";var b=form.querySelector('button[type="submit"]');if(b){b.textContent="Appliquer";b.removeAttribute("aria-label")}};
        var reason=form.querySelector('[name="reason"]');
        if(reason)reason.oninput=form.onchange;
      });
    }catch(error){if(host.isConnected)host.innerHTML='<p class="af-market-error">'+esc(error.message||"Gestion des utilisateurs indisponible")+'</p>';}
  }

  // Commercial conditions shown in both Administration and Marketplace.
  // Saving never approves a partner by itself; the administrator must still
  // explicitly approve the identity through afriflow-access-admin.
  function confirmPartnerRemoval(partner, onRemoved) {
    var dialog=modal('<button type="button" class="af-modal-x" aria-label="Fermer">×</button>'
      +'<h3>Supprimer ce partenaire ?</h3><p style="overflow-wrap:anywhere"><strong>'+esc(partner.email||partner.user_id)+'</strong></p>'
      +'<p>Son accès partenaire et ses circuits de paiement à la livraison seront désactivés. Son compte client et son historique seront conservés.</p>'
      +'<div class="af-actions"><button type="button" class="af-market-secondary" data-cancel-removal>Annuler</button>'
      +'<button type="button" class="af-market-danger" data-confirm-removal>Confirmer la suppression</button></div><p role="alert" data-removal-error></p>');
    dialog.querySelector(".af-modal-x").onclick=closeModal;
    var cancel=dialog.querySelector("[data-cancel-removal]"),confirm=dialog.querySelector("[data-confirm-removal]");
    cancel.onclick=closeModal;
    cancel.focus();
    confirm.onclick=async function(){
      if(confirm.disabled||!isAdmin())return;
      confirm.disabled=true;
      var errorBox=dialog.querySelector("[data-removal-error]");
      errorBox.textContent="";
      try{
        var result=await partnerCall("admin_remove_partner",{partnerId:partner.user_id});
        if(dialog.isConnected)closeModal();
        notice(result.message||"Partenaire supprimé.");
        onRemoved();
      }catch(error){
        if(dialog.isConnected){
          errorBox.textContent=error.message||"Suppression impossible.";
          confirm.disabled=false;
          confirm.focus();
        }else notice(error.message||"Suppression impossible.");
      }
    };
  }
  async function loadPartnerTermsAdmin(targetId) {
    var host=el(targetId);
    if(!host||!isAdmin()||!sb())return;
    var canRemove=targetId==="adPartnerTerms";
    try {
      var result=await partnerCall("admin_dashboard");
      if(!host.isConnected)return;
      var partners=(result.partners||[]).filter(function(p){return p&&p.user_id});
      host.innerHTML='<h3>Conditions commerciales des partenaires</h3>'
        +'<p>Avant d’approuver un partenaire, définissez la part AfriFlow, les instructions de règlement et cochez Activer. Cette étape ne valide pas le compte automatiquement.</p>'
        +(partners.length?partners.map(function(p){
          var t=p.terms||{},rate=Number(t.commission_rate||0);
          return '<form class="af-partner-admin-row" data-partner-terms="'+esc(p.user_id)+'">'
            +'<div><strong>'+esc(p.email||"Partenaire")+'</strong><small>'+(t.is_enabled?'Conditions commerciales activées':'Conditions commerciales à configurer')+'</small></div>'
            +'<label>Part AfriFlow (%)<input required name="rate" type="number" min="0" max="100" step="0.01" value="'+esc(rate)+'"></label>'
            +'<label class="af-partner-enable"><input type="checkbox" name="enabled"'+(t.is_enabled?' checked':'')+'> Activer</label>'
            +'<label>Instructions de règlement<input name="notes" maxlength="1200" value="'+esc(t.payment_notes||"")+'"></label>'
            +'<button type="submit" class="af-market-secondary">Enregistrer</button>'
            +(canRemove?'<div style="grid-column:1/-1"><button type="button" class="af-market-danger" data-remove-partner>Supprimer le partenaire</button></div>':'')
            +'</form>';
        }).join(""):'<p>Aucun compte partenaire à configurer.</p>');
      host.querySelectorAll("form[data-partner-terms]").forEach(function(form){
        var remove=form.querySelector("[data-remove-partner]");
        if(remove)remove.onclick=function(){
          var target=partners.find(function(p){return p.user_id===form.dataset.partnerTerms});
          if(!target||!isAdmin())return;
          confirmPartnerRemoval(target,function(){
            if(!host.isConnected)return;
            loadPartnerTermsAdmin(targetId);
            loadPartnerAssignmentsAdmin("adMarketAssignments");
            loadAccessAdmin("adMarketAccess");
            if(window.AfriCOD&&el("afCODAdmin"))window.AfriCOD.mount(el("afCODAdmin"),true);
          });
        };
        form.onsubmit=async function(ev){
          ev.preventDefault();
          var button=form.querySelector('button[type="submit"]'),fields=new FormData(form);
          var rate=Number(fields.get("rate"));
          if(!Number.isFinite(rate)||rate<0||rate>100){notice("La part AfriFlow doit être comprise entre 0 et 100 %.");return}
          button.disabled=true;
          try{
            var saved=await partnerCall("admin_save_partner",{
              partnerId:form.dataset.partnerTerms,commissionRate:rate,
              enabled:fields.get("enabled")==="on",
              paymentNotes:String(fields.get("notes")||"")
            });
            notice(saved.message||"Conditions commerciales enregistrées.");
            loadPartnerTermsAdmin(targetId);
          }catch(error){notice(error.message||"Enregistrement impossible.");button.disabled=false}
        };
      });
    }catch(error){
      if(host.isConnected)host.innerHTML='<p class="af-market-error">'+esc(error.message||"Conditions commerciales indisponibles")+'</p>';
    }
  }
  /* Espace de pilotage par marché : les validations utilisent toujours les fonctions
     serveur existantes ; le navigateur ne peut pas accorder des droits d'approbation. */

  async function certificatesCall(action,body){
    var result=await sb().functions.invoke("afriflow-certificates",{body:Object.assign({action:action},body||{})});
    if(result.error){var msg=result.error.message||"Certificats indisponibles";try{var details=await result.error.context.json();msg=details.error||msg}catch(e){}throw new Error(msg)}
    if(result.data&&result.data.error)throw new Error(result.data.error);
    return result.data;
  }
  async function loadCertificateAdmin(targetId){
    var host=el(targetId);if(!host||!isAdmin()||!sb())return;
    try{
      var results=await Promise.all([partnerCall("admin_dashboard"),certificatesCall("admin_list")]);
      if(!host.isConnected)return;
      var data=results[0],certs=results[1].certificates||[];
      var people=(data.partners||[]).map(function(x){return Object.assign({},x,{kind:"partner"})}).concat((data.shareholders||[]).map(function(x){return Object.assign({},x,{kind:"shareholder"})}));
      host.innerHTML='<p>Émission administrative après validation. Les anciens certificats sont révoqués lors d’une réémission.</p>'
      +(people.length?people.map(function(person){
        var active=certs.filter(function(c){return c.holder_user_id===person.user_id&&c.certificate_type===person.kind&&c.status==="active"})[0];
        var roleOk=person.kind==="partner"?(person.terms&&person.terms.is_enabled):person.access_mode==="shareholder_approved";
        return '<article class="af-cert-admin-row"><div><strong>'+esc(person.email||"Membre")+'</strong><small>'+esc(person.kind==="partner"?"Partenaire commercial":"Actionnaire")+(active?' · Certificat émis le '+esc(new Date(active.issued_at).toLocaleDateString("fr-FR")):" · Aucun certificat actif")+'</small></div>'
          +'<div class="af-cert-actions">'+(person.kind==="shareholder"?'<label><input type="checkbox" data-cert-evidence> Justificatifs d’actionnariat vérifiés par la Direction</label>':'')
          +'<button type="button" class="af-market-secondary" data-cert-issue="'+esc(person.user_id)+'" data-cert-type="'+esc(person.kind)+'"'+(roleOk?'':' disabled')+'>'+(active?"Réémettre":"Émettre le certificat")+'</button>'
          +(active?'<label>Motif de révocation<input type="text" data-cert-reason minlength="5" maxlength="300" placeholder="Motif obligatoire"></label><button type="button" class="af-market-secondary" data-cert-revoke="'+esc(active.id)+'">Révoquer</button>':'')+'</div></article>';
      }).join(""):'<p>Aucun partenaire ou actionnaire déclaré.</p>');
      host.querySelectorAll("[data-cert-issue]").forEach(function(btn){btn.onclick=async function(){
        var evidence=btn.closest(".af-cert-admin-row").querySelector("[data-cert-evidence]");
        if(evidence&&!evidence.checked){notice("Vérifiez les justificatifs d’actionnariat avant émission.");return}
        if(btn.dataset.confirm!=="yes"){btn.dataset.confirm="yes";btn.textContent="Confirmer l’émission";return}
        btn.disabled=true;
        try{await certificatesCall("issue",{userId:btn.dataset.certIssue,type:btn.dataset.certType,legalEvidenceConfirmed:!!(evidence&&evidence.checked)});notice("Certificat émis. Le titulaire peut désormais le télécharger dans son profil.");loadCertificateAdmin(targetId)}
        catch(err){notice(err.message||"Émission impossible");btn.disabled=false}
      }});
      host.querySelectorAll("[data-cert-revoke]").forEach(function(btn){btn.onclick=async function(){
        var field=btn.closest(".af-cert-admin-row").querySelector("[data-cert-reason]"),reason=field?field.value.trim():"";
        if(reason.length<5){notice("Le motif doit comporter au moins cinq caractères.");return}
        if(btn.dataset.confirm!=="yes"){btn.dataset.confirm="yes";btn.textContent="Confirmer la révocation";return}
        btn.disabled=true;try{await certificatesCall("revoke",{certificateId:btn.dataset.certRevoke,reason:reason});notice("Certificat révoqué.");loadCertificateAdmin(targetId)}
        catch(err){notice(err.message||"Révocation impossible");btn.disabled=false}
      }});
    }catch(e){if(host.isConnected)host.innerHTML='<p class="af-market-error">Certificats indisponibles : '+esc(e.message||e)+'</p>'}
  }
  async function loadPartnerManagement(targetId){
    var host=el(targetId);
    if(!host||!isAdmin()||!sb())return;
    try{
      var results=await Promise.all([
        partnerCall("admin_dashboard"),
        sb().from("afriflow_partner_markets").select("partner_user_id,market_name,country_code,updated_at"),
        sb().from("afriflow_partner_events").select("id,partner_user_id,source_type,created_at").order("created_at",{ascending:false}).limit(500),
        sb().from("afriflow_partner_event_reads").select("event_id,admin_user_id").limit(1000),
        sb().from("afriflow_partner_disputes").select("id,partner_user_id,order_id,category,description,batch_reference,status,admin_response,created_at").order("created_at",{ascending:false}).limit(500),
        sb().auth.getUser()
      ]);
      if(!host.isConnected)return;
      var data=results[0]||{},marketsRes=results[1],eventsRes=results[2],readsRes=results[3],disputesRes=results[4],identity=results[5];
      var failure=[marketsRes,eventsRes,readsRes,disputesRes].find(function(r){return r.error;});
      if(failure)throw failure.error;
      var adminId=identity.data&&identity.data.user&&identity.data.user.id;
      if(!adminId)throw new Error("Session administrateur indisponible.");
      var seen=new Set((readsRes.data||[]).filter(function(row){return row.admin_user_id===adminId}).map(function(row){return row.event_id}));
      var unread=(eventsRes.data||[]).filter(function(row){return !seen.has(row.id)});
      if(window.AfriPartnerUnreadUpdate)window.AfriPartnerUnreadUpdate(unread.length);
      var orders=data.orders||[],reports=data.reports||[],disputes=disputesRes.data||[],partners=data.partners||[],marketMap={};
      (marketsRes.data||[]).forEach(function(m){marketMap[m.partner_user_id]={name:String(m.market_name||"").trim(),code:String(m.country_code||"").toUpperCase()};});
      var groups=new Map();
      partners.forEach(function(partner){
        var market=marketMap[partner.user_id]||{},name=market.name||"Marché non attribué";
        var key=(market.code||"XX")+"|"+name.toLocaleLowerCase("fr");
        if(!groups.has(key))groups.set(key,{name:name,code:market.code||"",partners:[],orders:[],sales:[],disputes:[],events:[]});
        groups.get(key).partners.push(partner);
      });
      var groupList=Array.from(groups.values()).sort(function(x,y){
        if(x.name==="Marché non attribué")return 1;
        if(y.name==="Marché non attribué")return -1;
        return x.name.localeCompare(y.name,"fr");
      });
      var byPartner=function(id,rows){return rows.filter(function(x){return x.partner_user_id===id})};
      var isOpenDispute=function(d){return !["resolved","closed","rejected"].includes(String(d.status||"").toLowerCase())};
      var isPendingOrder=function(o){return o.status==="requested"};
      var isPendingSale=function(s){return s.status==="pending_review"};
      groupList.forEach(function(group){
        group.partners.forEach(function(p){
          group.orders.push.apply(group.orders,byPartner(p.user_id,orders));
          group.sales.push.apply(group.sales,byPartner(p.user_id,reports));
          group.disputes.push.apply(group.disputes,byPartner(p.user_id,disputes));
          group.events.push.apply(group.events,byPartner(p.user_id,unread));
        });
      });
      var counts={partners:partners.length,markets:groupList.filter(function(g){return !!g.code||g.name!=="Marché non attribué"}).length,
        orders:orders.filter(isPendingOrder).length,sales:reports.filter(isPendingSale).length,
        disputes:disputes.filter(isOpenDispute).length,alerts:unread.length};
      var iconStats={partners:"user",markets:"globe",orders:"grid",sales:"bag",disputes:"alert",alerts:"bell"};
      var summary=[["markets","Marchés"],["partners","Partenaires"],["orders","Demandes à examiner"],
        ["sales","Ventes à contrôler"],["disputes","Contestations ouvertes"],["alerts","Notifications"]];
      var notices={order:"Demande",sale:"Vente",dispute:"Contestation"};
      function countryShape(code){
        if(!/^[A-Z]{2}$/.test(code))return icon("globe");
        return '<span data-country-outline="'+code+'" style="display:inline-block;width:48px;height:48px;flex:0 0 48px;color:#20543c">'+icon("globe")+'</span>';
      }
      function detailButton(kind,index,label,ico){
        return '<button type="button" class="af-market-secondary" data-market-detail="'+kind+'" data-market-index="'+index+'" style="cursor:pointer;display:inline-flex;align-items:center;gap:7px">'+icon(ico)+esc(label)+'</button>';
      }
      async function openMarketDetail(kind,index){
        if(!isAdmin())return;
        var g=index===""?null:groupList[Number(index)];
        var rows={markets:groupList.filter(function(x){return x.name!=="Marché non attribué"}),partners:g?g.partners:partners,orders:(g?g.orders:orders).filter(isPendingOrder),sales:(g?g.sales:reports).filter(isPendingSale),disputes:(g?g.disputes:disputes).filter(isOpenDispute),alerts:g?g.events:unread}[kind]||[];
        var labels={requested:"À valider",approved:"Validée",supplied:"Prête à vendre",rejected:"Refusée",closed:"Clôturée",pending_review:"À contrôler",validated:"Validée",settled:"Réglée",open:"Ouverte",in_review:"En cours",resolved:"Résolue"};
        function line(label,value){return value==null||value===""?"":'<p style="margin:6px 0;overflow-wrap:anywhere"><strong>'+esc(label)+' :</strong> '+esc(value)+'</p>';}
        function person(id){return (partners.find(function(p){return p.user_id===id})||{}).email||id;}
        var title=(summary.find(function(x){return x[0]===kind})||[])[1]||"Détails";
        var m=modal('<button type="button" class="af-modal-x" aria-label="Fermer">×</button><h3>'+esc(title)+(g?' · '+esc(g.name):'')+'</h3><div style="max-height:65vh;overflow:auto">'+(rows.length?rows.map(function(row){
          var product=Array.isArray(row.product)?row.product[0]:row.product;
          var body=kind==="markets"?line("Marché",row.name)+line("Pays",row.code)+line("Partenaires",row.partners.length):kind==="partners"?line("Partenaire",row.email)+line("Marché",(marketMap[row.user_id]||{}).name||"Non attribué"):line("Partenaire",person(row.partner_user_id))+line("Date",row.created_at?new Date(row.created_at).toLocaleString("fr-FR"):null)+line("Statut",labels[row.status]||row.status)+line("Produit",product&&product.name)+line("Quantité demandée",row.quantity_requested)+line("Chiffre d’affaires",row.gross_amount==null?null:partnerMoney(row.gross_amount,row.currency))+line("Catégorie",row.category?disputeType(row.category):null)+line("Description",row.description)+line("Allocation",row.order_id)+line("Lot",row.batch_reference)+line("Réponse AfriFlow",row.admin_response)+line("Événement",notices[row.source_type]||row.source_type);
          return '<article class="af-market-summary-partner" style="margin:10px 0;padding:14px">'+body+(kind==="disputes"?'<div data-market-evidence="'+esc(row.id)+'" style="margin-top:14px;border-top:1px solid #c7d8cd;padding-top:10px"><strong>Pièces jointes</strong><p>Chargement…</p></div>':'')+'</article>';
        }).join(""):'<p>Aucun élément correspondant.</p>')+'</div>');
        m.querySelector(".af-modal-x").onclick=closeModal;
        var close=m.querySelector(".af-modal-x");close.style.setProperty("color","#20543c","important");close.style.setProperty("font-size","28px","important");close.focus();
        if(kind==="disputes"&&rows.length){
          try{
            var ids=rows.map(function(row){return row.id});
            var files=await Promise.all([
              sb().from("afriflow_partner_dispute_files").select("dispute_id,object_path,file_name,content_type").in("dispute_id",ids),
              sb().from("afriflow_partner_dropbox_files").select("id,dispute_id,dropbox_path,file_name,content_type").in("dispute_id",ids)
            ]);
            if(!m.isConnected)return;
            var all=(files[0].data||[]).concat(files[1].data||[]);
            m.querySelectorAll("[data-market-evidence]").forEach(function(section){
              var attached=all.filter(function(f){return f.dispute_id===section.dataset.marketEvidence});
              section.innerHTML=(attached.length?disputeEvidenceHtml(section.dataset.marketEvidence,attached):'<strong>Pièces jointes</strong>')+(files.some(function(f){return !!f.error})?'<p>Certaines pièces jointes sont indisponibles.</p>':attached.length?'':'<p>Aucune pièce jointe enregistrée.</p>');
            });
            bindDisputeEvidenceLinks(m);
          }catch(error){m.querySelectorAll("[data-market-evidence]").forEach(function(section){section.textContent="Impossible de charger les pièces jointes.";});}
        }
      }
      host.innerHTML='<div class="af-market-overview">'
        +'<div class="af-market-kpis">'+summary.map(function(info){return '<button type="button" data-market-detail="'+info[0]+'" data-market-index="" class="af-market-kpi" style="cursor:pointer;text-align:left">'+icon(iconStats[info[0]])+'<span>'+esc(info[1])+'</span><strong>'+counts[info[0]]+'</strong></button>';}).join("")+'</div>'
        +'<div class="af-market-overview-filter"><label for="afMarketStatusFilter">Afficher un marché</label><select id="afMarketStatusFilter"><option value="">Tous les marchés</option>'
        +groupList.map(function(g,i){return '<option value="'+i+'">'+esc(g.name)+(g.code?' ('+esc(g.code)+')':'')+'</option>';}).join("")+'</select></div>'
        +(groupList.length?groupList.map(function(group,index){
          var ordersPending=group.orders.filter(isPendingOrder),salesPending=group.sales.filter(isPendingSale),
              disputesOpen=group.disputes.filter(isOpenDispute),alerts=group.events.length;
          return '<section class="af-market-summary'+(alerts?' af-market-summary-attention':'')+'" data-market-summary="'+index+'">'
            +'<div class="af-market-summary-top"><div class="af-market-summary-country">'+countryShape(group.code)+'<div><h4>'+esc(group.name)+'</h4>'
            +'<small>'+(group.code?'Pays : '+esc(group.code):'Pays non renseigné')+' · '+group.partners.length+' partenaire(s)</small></div></div>'
            +(alerts?'<span class="af-market-summary-alert">'+icon("bell")+' '+alerts+' nouvelle(s)</span>':'')+'</div>'
            +'<div class="af-market-summary-stats">'+detailButton("orders",index,ordersPending.length+" demande(s) en attente","grid")+detailButton("sales",index,salesPending.length+" vente(s) à contrôler","bag")+detailButton("disputes",index,disputesOpen.length+" contestation(s) ouverte(s)","alert")+'</div>'
            +'<details class="af-market-summary-details"'+(alerts?' open':'')+'><summary>Voir les partenaires et leurs activités</summary>'
            +'<div class="af-market-summary-partners">'+group.partners.map(function(p){
              var pOrders=byPartner(p.user_id,orders),pSales=byPartner(p.user_id,reports),
                  pDisputes=byPartner(p.user_id,disputes),pUnread=byPartner(p.user_id,unread);
              return '<article class="af-market-summary-partner'+(pUnread.length?' af-market-summary-partner-alert':'')+'"><div class="af-market-summary-partner-head"><div>'
                +'<strong>'+esc(p.email||"Partenaire")+'</strong><small>'
                +pOrders.filter(isPendingOrder).length+' demande(s) · '+pSales.filter(isPendingSale).length+' vente(s) à contrôler · '
                +pDisputes.filter(isOpenDispute).length+' contestation(s) ouverte(s)</small></div>'
                +(pUnread.length?'<span class="af-market-summary-unread">'+pUnread.length+' nouvelle(s)</span>':'')+'</div>'
                +(pUnread.length?'<div class="af-market-summary-events">'+pUnread.map(function(event){
                  return '<span>'+icon(event.source_type==="order"?"grid":event.source_type==="sale"?"bag":"alert")
                    +esc(notices[event.source_type]||"Événement")+' · '+esc(new Date(event.created_at).toLocaleString("fr-FR"))+'</span>';
                }).join("")+'</div><button type="button" class="af-market-secondary" data-partner-mark-seen="'+esc(p.user_id)+'">Marquer comme consultées</button>':'')
                +'</article>';
            }).join("")+'</div></details></section>';
        }).join(""):'<p class="af-market-empty">Aucun marché ni partenaire enregistré.</p>')+'</div>';
      host.querySelectorAll("[data-market-detail]").forEach(function(button){button.onclick=function(){openMarketDetail(button.dataset.marketDetail,button.dataset.marketIndex);};});
      host.querySelectorAll("[data-country-outline]").forEach(async function(node){
        try{
          var code=node.dataset.countryOutline.toLowerCase();
          var response=await fetch("https://raw.githubusercontent.com/djaiss/mapsicon/master/all/"+code+"/vector.svg",{credentials:"omit"});
          if(!response.ok)throw Error("Contour indisponible");
          var doc=new DOMParser().parseFromString(await response.text(),"image/svg+xml"),source=doc.documentElement;
          if(source.localName!=="svg")return;
          var ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg");
          var vb=source.getAttribute("viewBox");if(!vb){var w=parseFloat(source.getAttribute("width")),h=parseFloat(source.getAttribute("height"));if(!(w>0&&h>0))return;vb="0 0 "+w+" "+h;}
          svg.setAttribute("viewBox",vb);svg.setAttribute("width","48");svg.setAttribute("height","48");svg.setAttribute("aria-hidden","true");svg.setAttribute("fill","none");svg.setAttribute("stroke","currentColor");svg.setAttribute("stroke-linejoin","round");svg.setAttribute("stroke-linecap","round");svg.style.overflow="visible";
          function copy(parent,target){
            Array.from(parent.children).forEach(function(child){
              var tag=child.localName;if(!["g","path","polygon","polyline","circle","ellipse","rect"].includes(tag))return;
              var el=document.createElementNS(ns,tag);
              ["d","points","transform","x","y","width","height","rx","ry","cx","cy","r"].forEach(function(attr){if(child.hasAttribute(attr))el.setAttribute(attr,child.getAttribute(attr));});
              if(tag!=="g"){el.setAttribute("vector-effect","non-scaling-stroke");el.setAttribute("stroke-width","1.6");}
              target.appendChild(el);if(tag==="g")copy(child,el);
            });
          }
          copy(source,svg);if(svg.querySelector("path,polygon,polyline,circle,ellipse,rect")&&node.isConnected)node.replaceChildren(svg);
        }catch(error){}
      });
      var select=host.querySelector("#afMarketStatusFilter");
      if(select)select.onchange=function(){
        host.querySelectorAll("[data-market-summary]").forEach(function(card){
          card.hidden=select.value!==""&&card.dataset.marketSummary!==select.value;
        });
      };
      host.querySelectorAll("[data-partner-mark-seen]").forEach(function(button){
        button.onclick=async function(){
          button.disabled=true;
          var relevant=unread.filter(function(event){return event.partner_user_id===button.dataset.partnerMarkSeen});
          var entries=relevant.map(function(event){return {event_id:event.id,admin_user_id:adminId}});
          if(!entries.length)return;
          var saved=await sb().from("afriflow_partner_event_reads").upsert(entries,{onConflict:"event_id,admin_user_id"});
          if(saved.error){button.disabled=false;notice("Impossible de marquer les notifications : "+saved.error.message);return;}
          loadPartnerManagement(targetId);
        };
      });
    }catch(error){
      if(host.isConnected)host.innerHTML='<p class="af-market-error">Situation des marchés indisponible : '+esc(error.message||error)+'</p>';
    }
  }
  async function loadPartnerAssignmentsAdmin(targetId){
    var host=el(targetId);
    if(!host||!isAdmin()||!sb())return;
    try{
      var results=await Promise.all([
        partnerCall("admin_dashboard"),
        sb().from("afriflow_partner_markets").select("partner_user_id,market_name,country_code")
      ]);
      if(!host.isConnected)return;
      var data=results[0]||{},m=results[1];
      if(m.error)throw m.error;
      var assigned={};
      (m.data||[]).forEach(function(row){assigned[row.partner_user_id]=row;});
      var people=data.partners||[];
      host.innerHTML='<p>Réservez les modifications d’affectation à Administration. Elles ne figurent plus dans le tableau de suivi.</p>'
        +(people.length?people.map(function(p){
          var record=assigned[p.user_id]||{};
          return '<form class="af-admin-market-assignment" data-market-assignment="'+esc(p.user_id)+'">'
            +'<strong>'+esc(p.email||"Partenaire")+'</strong>'
            +'<label>Marché commercial<input name="market" required minlength="2" maxlength="80" value="'+esc(record.market_name||"")+'" placeholder="Ex. Marché togolais"></label>'
            +'<label>Pays du marché<select name="country_code">'+(window.AfriCountries?window.AfriCountries.options(record.country_code||""):'<option value="">Non renseigné</option>')+'</select></label>'
            +'<button type="submit" class="af-market-secondary">Enregistrer</button></form>';
        }).join(""):'<p>Aucun partenaire enregistré.</p>');
      host.querySelectorAll("form[data-market-assignment]").forEach(function(form){
        form.onsubmit=async function(event){
          event.preventDefault();
          var button=form.querySelector('button[type="submit"]'),market=form.querySelector('[name="market"]').value.trim();
          if(market.length<2||market.length>80)return notice("Le marché doit contenir entre 2 et 80 caractères.");
          var current=await sb().auth.getUser(),user=current.data&&current.data.user;
          if(!user)return notice("Session administrateur indisponible.");
          button.disabled=true;
          var row={partner_user_id:form.dataset.marketAssignment,market_name:market,
            country_code:form.querySelector('[name="country_code"]').value||null,
            assigned_by:user.id,updated_at:new Date().toISOString()};
          var r=await sb().from("afriflow_partner_markets").upsert(row,{onConflict:"partner_user_id"});
          if(r.error){button.disabled=false;notice("Affectation impossible : "+r.error.message);return;}
          notice("Marché attribué.");loadPartnerAssignmentsAdmin(targetId);
        };
      });
    }catch(error){if(host.isConnected)host.innerHTML='<p class="af-market-error">Affectations indisponibles : '+esc(error.message||error)+'</p>';}
  }
  async function loadPartnerAdmin() {
    var box = el("afPartnerAdmin"); if (!box || !isAdmin() || !sb()) return;
    try {
      state.partnerAdmin = await partnerCall("admin_dashboard");loadAdminDisputes("afDisputeAdmin"); var partners = state.partnerAdmin.partners || [], shareholders = state.partnerAdmin.shareholders || [];
      var orders = state.partnerAdmin.orders || [], reports = state.partnerAdmin.reports || [];
      function choices(current, values, labels) { return values.map(function (value) { return '<option value="' + value + '"' + (current === value ? " selected" : "") + '>' + labels[value] + '</option>'; }).join(""); }
      var orderLabels = { requested: "À valider", approved: "Validée", supplied: "Prête à vendre", rejected: "Refusée", closed: "Clôturée" }, reportLabels = { pending_review: "À contrôler", validated: "Validée", settled: "Réglée", rejected: "Refusée" };
      box.innerHTML = '<h3>Demandes actionnaires</h3><p>Une demande actionnaire ne donne aucun droit automatiquement. Validez-la seulement après contrôle.</p>' + (shareholders.length ? shareholders.map(function (shareholder) { var approved = shareholder.access_mode === "shareholder_approved"; return '<form class="af-partner-admin-row" data-shareholder="' + esc(shareholder.user_id) + '"><div><b>' + esc(shareholder.email) + '</b><small>' + (approved ? "Accès actionnaire validé" : "En attente de validation") + '</small></div>' + (approved ? '<span class="af-partner-enabled">Validé</span>' : '<button class="af-market-secondary">Valider l’actionnaire</button>') + '</form>'; }).join("") : '<p class="af-partner-empty">Aucune demande actionnaire en attente.</p>')
        + '<h3 class="af-partner-admin-subtitle">Partenaires commerciaux</h3><p>Activez un partenaire uniquement après validation, puis fixez sa part AfriFlow. Les calculs et alertes restent sécurisés côté serveur.</p>' + (partners.length ? partners.map(function (partner) { var term = partner.terms || {}; return '<form class="af-partner-admin-row" data-partner="' + esc(partner.user_id) + '"><div><b>' + esc(partner.email) + '</b><small>' + (term.is_enabled ? "Accès commercial actif" : "En attente d’activation") + '</small></div><label>Part AfriFlow (%)<input required name="rate" type="number" min="0" max="100" step="0.01" value="' + esc(term.commission_rate || 0) + '"></label><label class="af-partner-enable"><input name="enabled" type="checkbox"' + (term.is_enabled ? " checked" : "") + '> Activer</label><label>Instruction de règlement<input name="notes" maxlength="1200" value="' + esc(term.payment_notes || "") + '"></label><button class="af-market-secondary">Enregistrer</button></form>'; }).join("") : '<p class="af-partner-empty">Aucun partenaire n’a encore demandé cet accès.</p>')
        + '<h3 class="af-partner-admin-subtitle">Allocations à traiter</h3>' + (orders.length ? orders.map(function (order) { var product = Array.isArray(order.product) ? order.product[0] : order.product; return '<form class="af-partner-admin-row af-partner-status-row" data-order="' + esc(order.id) + '"><div><b>' + esc(product && product.name || "Produit") + '</b><small>' + esc(order.quantity_requested) + ' unités · partenaire ' + esc((partners.filter(function (p) { return p.user_id === order.partner_user_id; })[0] || {}).email || "") + '</small></div><label>Statut<select name="status">' + choices(order.status, ["requested", "approved", "supplied", "rejected", "closed"], orderLabels) + '</select></label><button class="af-market-secondary">Mettre à jour</button></form>'; }).join("") : '<p class="af-partner-empty">Aucune allocation à traiter.</p>')
        + '<h3 class="af-partner-admin-subtitle">Ventes déclarées</h3>' + (reports.length ? reports.map(function (report) { var product = Array.isArray(report.product) ? report.product[0] : report.product; return '<form class="af-partner-admin-row af-partner-status-row" data-report="' + esc(report.id) + '"><div><b>' + esc(product && product.name || "Produit") + '</b><small>CA ' + esc(partnerMoney(report.gross_amount, report.currency)) + ' · part AfriFlow ' + esc(partnerMoney(report.afriflow_amount, report.currency)) + '</small></div><label>Statut<select name="status">' + choices(report.status, ["pending_review", "validated", "settled", "rejected"], reportLabels) + '</select></label><button class="af-market-secondary">Mettre à jour</button></form>'; }).join("") : '<p class="af-partner-empty">Aucune vente déclarée.</p>');
      box.querySelectorAll("form[data-partner]").forEach(function (form) { form.onsubmit = async function (event) { event.preventDefault(); var button = form.querySelector("button"), fields = new FormData(form); button.disabled = true; try { var result = await partnerCall("admin_save_partner", { partnerId: form.dataset.partner, commissionRate: fields.get("rate"), enabled: fields.get("enabled") === "on", paymentNotes: fields.get("notes") }); notice(result.message); loadPartnerAdmin(); } catch (error) { notice(error.message || "Mise à jour impossible"); button.disabled = false; } }; });
      box.querySelectorAll("form[data-shareholder]").forEach(function (form) { form.onsubmit = async function (event) { event.preventDefault(); var button = form.querySelector("button"); if (!button) return; button.disabled = true; try { var result = await partnerCall("admin_approve_shareholder", { shareholderId: form.dataset.shareholder }); notice(result.message); loadPartnerAdmin(); } catch (error) { notice(error.message || "Validation impossible"); button.disabled = false; } }; });
      box.querySelectorAll("form[data-order]").forEach(function (form) { form.onsubmit = async function (event) { event.preventDefault(); var button = form.querySelector("button"), fields = new FormData(form); button.disabled = true; try { await partnerCall("admin_set_order_status", { orderId: form.dataset.order, status: fields.get("status") }); notice("Allocation mise à jour."); loadPartnerAdmin(); } catch (error) { notice(error.message || "Mise à jour impossible"); button.disabled = false; } }; });
      box.querySelectorAll("form[data-report]").forEach(function (form) { form.onsubmit = async function (event) { event.preventDefault(); var button = form.querySelector("button"), fields = new FormData(form); button.disabled = true; try { await partnerCall("admin_set_report_status", { reportId: form.dataset.report, status: fields.get("status") }); notice("Vente mise à jour."); loadPartnerAdmin(); } catch (error) { notice(error.message || "Mise à jour impossible"); button.disabled = false; } }; });
    } catch (error) { box.innerHTML = '<p class="af-market-error">Gestion des partenaires indisponible.</p>'; }
  }

  /* ---------- Panier et favoris (données stockées uniquement dans ce navigateur) ---------- */
  function cartCount() { return state.cart.reduce(function (sum, row) { return sum + Number(row.quantity || 0); }, 0); }
  function cartTotal() { return state.cart.reduce(function (sum, row) { return sum + Number(row.quantity || 0) * convertedPrice(row.price, row.currency); }, 0); }
  function addToCart(product,quantity) {
    if (!product || isAnnouncement(product) || !inStock(product)) return notice("Ce produit est actuellement indisponible.");
    if(product.price==null||product.price===""||!Number.isFinite(Number(product.price))||Number(product.price)<=0)return openQuote(product);
    var row = state.cart.filter(function (item) { return item.id === product.id; })[0];
    var min=Math.max(1,Math.ceil(Number(product.minimum_order_quantity)||1));
    var count=quantity==null?(row?1:min):Number(quantity);
    if(!Number.isSafeInteger(count)||count<1||count>1000000||(!row&&count<min))return notice("Quantité invalide. Minimum : "+min+" unités.");
    if(row){if(!Number.isSafeInteger(row.quantity+count)||row.quantity+count>1000000)return notice("Quantité trop élevée.");row.quantity=Math.max(min,row.quantity+count);}
    else state.cart.push({ id: product.id, name: product.name, price: product.price, currency: product.currency, quantity: count });
    persistShop(); render(); notice("Produit ajouté au panier.");
  }
  function favoriteButton(product) {
    var selected=state.favorites.indexOf(product.id)>-1;
    return '<button type="button" class="af-favorite'+(selected?' on':'')+'" data-favorite="'+esc(product.id)+'" aria-pressed="'+selected+'" aria-label="'+(selected?'Retirer des favoris':'Ajouter aux favoris')+'" title="'+(selected?'Retirer des favoris':'Ajouter aux favoris')+'">'+icon("heart")+'</button>';
  }
  function toggleFavorite(product) {
    if (!product) return;
    var index=state.favorites.indexOf(product.id),selected=index<0;
    if(selected)state.favorites.push(product.id);else state.favorites.splice(index,1);
    persistShop();
    document.querySelectorAll("[data-favorite]").forEach(function(button){
      if(button.dataset.favorite!==String(product.id))return;
      button.classList.toggle("on",selected);
      button.setAttribute("aria-pressed",String(selected));
      button.setAttribute("aria-label",selected?"Retirer des favoris":"Ajouter aux favoris");
      button.title=selected?"Retirer des favoris":"Ajouter aux favoris";
      button.classList.remove("af-fav-add","af-fav-remove");
      void button.offsetWidth;
      button.classList.add(selected?"af-fav-add":"af-fav-remove");
    });
    document.querySelectorAll("[data-market-favorites] [data-favorite-count]").forEach(function(label){label.textContent="Favoris ("+state.favorites.length+")";});
    notice(selected?"Ajouté à vos favoris.":"Retiré de vos favoris.");
    if(mobileStoreView==="favorites"&&!selected&&mobileStoreMedia.matches){render();el("afMobileStoreTitle")?.focus({preventScroll:true});return;}
    if(state.favoriteOnly&&!selected){
      var reduced=window.matchMedia&&window.matchMedia("(max-width: 700px), (prefers-reduced-motion: reduce)").matches;
      setTimeout(function(){if(state.favoriteOnly&&state.favorites.indexOf(product.id)<0){var restore=document.activeElement&&document.activeElement.dataset.favorite===String(product.id);render();if(restore){var nav=document.querySelector("[data-market-favorites]");if(nav)nav.focus({preventScroll:true});}}},reduced?0:420);
    }
  }
  function openCart() {
    if (!state.cart.length) return notice("Votre panier est vide pour le moment.");
    var currency = currentCurrency();
  // Guest checkout: present transparent, non-transactional preparatory flow until the
  // merchant is approved and a server-side FedaPay payment session is deployed.
  function openGuestCheckout() {
    if (!state.cart.length) return notice("Votre panier est vide.");
    var html = '<button type="button" class="af-modal-x" aria-label="Fermer">×</button>' +
      '<div class="af-cart af-guest-checkout"><h3>Commander sans compte</h3>' +
      '<p>Préparez votre commande en tant qu’invité. Aucun compte AfriFlow n’est requis.</p>' +
      '<div class="af-guest-step"><strong>1. Livraison</strong>' +
      '<label for="afGuestCountry">Pays de livraison</label><input id="afGuestCountry" type="text" autocomplete="country-name" maxlength="100" placeholder="Écris ton pays de livraison" value="'+esc(deliveryCountryDraft)+'">'+
      '<p>Les frais et délais de livraison seront confirmés avant tout encaissement.</p></div>' +
      '<div class="af-guest-step"><strong>2. Moyen de paiement souhaité</strong>' +
      '<label><input type="radio" name="afGuestPay" value="card" checked> Carte bancaire (Visa / Mastercard)</label>' +
      '<label><input type="radio" name="afGuestPay" value="mobile"> Mobile Money (selon le pays)</label></div>' +
      '<div class="af-guest-step"><strong>3. Récapitulatif</strong>' +
      '<p>' + esc(cartCount()) + ' article(s) · Total produits estimatif : <b>' + esc(Number.isFinite(cartTotal())?formatPrice(cartTotal(),currentCurrency()):"À confirmer") + '</b></p>' +
      '<p>Prix, disponibilité, taxes, conversion et livraison à vérifier côté serveur avant tout paiement.</p></div>' +
      '<div class="af-guest-pending" role="status"><strong>Paiement invité en préparation</strong>' +
      '<p>Le paiement en ligne n’est pas encore disponible. Demandez un devis pour connaître les modalités possibles.</p></div>' +
      '<div class="af-actions"><button type="button" class="af-market-secondary" id="afGuestBack">Retour au panier</button></div></div>';
    var m=modal(html);
    m.querySelector(".af-modal-x").onclick=closeModal;
    m.querySelector("#afGuestCountry").addEventListener("input",function(){deliveryCountryDraft=this.value;});
    m.querySelector("#afGuestBack").onclick=function(){closeModal();openCart();};
  }
    var html = '<button type="button" class="af-modal-x" aria-label="Fermer">×</button><div class="af-cart"><h3>Mon panier <span>' + cartCount() + ' article' + (cartCount() > 1 ? "s" : "") + '</span></h3><p>Préparez votre demande : AfriFlow confirmera les prix, stocks et délais avant tout paiement.</p><div class="af-cart-list">' + state.cart.map(function (row) { return '<article><div><b>' + esc(row.name) + '</b><small>' + esc(formatPrice(row.price, row.currency)) + ' / unité</small></div><div class="af-cart-qty"><button type="button" aria-label="Diminuer la quantité" data-cart-minus="' + esc(row.id) + '">−</button><b>' + esc(row.quantity) + '</b><button type="button" aria-label="Augmenter la quantité" data-cart-plus="' + esc(row.id) + '">+</button></div><button type="button" class="af-cart-remove" data-cart-remove="' + esc(row.id) + '">Retirer</button></article>'; }).join("") + '</div><div class="af-cart-total"><span>Total estimatif</span><b>' + esc(Number.isFinite(cartTotal())?formatPrice(cartTotal(), currency):"À confirmer") + '</b><small>Conversion indicative : le devis final reste le montant de référence.</small></div><div class="af-actions"><button type="button" class="af-market-primary" id="afCartCOD">Paiement à la livraison</button><button type="button" class="af-market-secondary" id="afCartGuest">Autres moyens de paiement</button><button type="button" class="af-market-primary" id="afCartQuote">Demander un devis groupé</button><button type="button" class="af-market-secondary" id="afCartClose">Continuer mes achats</button></div></div>';
    var m = modal(html); m.querySelector(".af-modal-x").onclick = closeModal; m.querySelector("#afCartClose").onclick = closeModal;
    m.querySelectorAll("[data-cart-plus]").forEach(function (button) { button.onclick = function () { var row = state.cart.filter(function (x) { return x.id === button.dataset.cartPlus; })[0]; if (row) { row.quantity += 1; persistShop(); closeModal(); openCart(); } }; });
    m.querySelectorAll("[data-cart-minus]").forEach(function (button) { button.onclick = function () { var row = state.cart.filter(function (x) { return x.id === button.dataset.cartMinus; })[0]; if (row) { var product=productById(row.id),min=Math.max(1,Math.ceil(Number(product&&product.minimum_order_quantity)||1)); if(row.quantity<=min)return notice("Minimum : "+min+" unités. Utilisez Retirer pour supprimer le produit.");row.quantity=Math.max(min,row.quantity-1); persistShop(); closeModal(); if (state.cart.length) openCart(); else render(); } }; });
    m.querySelectorAll("[data-cart-remove]").forEach(function (button) { button.onclick = function () { state.cart = state.cart.filter(function (x) { return x.id !== button.dataset.cartRemove; }); persistShop(); closeModal(); if (state.cart.length) openCart(); else render(); }; });
    m.querySelector("#afCartGuest").onclick = openGuestCheckout;
    m.querySelector("#afCartCOD").onclick=function(){if(!window.AfriCOD)return notice("Module de commande indisponible.");var dialog=modal('<button type="button" class="af-modal-x" aria-label="Fermer">×</button><div id="afCODCheckout"></div>');dialog.querySelector(".af-modal-x").onclick=closeModal;window.AfriCOD.checkout(dialog.querySelector("#afCODCheckout"),state.cart.slice(),function(){closeModal();openAuth("login");}).catch(function(e){notice(e.message);});};
    m.querySelector("#afCartQuote").onclick = async function () {
      if (state.context.kind === "public") { closeModal(); openAuth("login"); return; }
      var send = this; send.disabled = true;
      try {
        for (var i = 0; i < state.cart.length; i += 1) { var item = state.cart[i]; var response = await sb().functions.invoke("afriflow-market-quote", { body: { productId: item.id, qty: String(item.quantity), message: "Demande groupée depuis le panier AfriFlow." } }); if (response.error || response.data && response.data.error) throw new Error(response.data && response.data.error || response.error.message); }
        state.cart = []; persistShop(); closeModal(); render(); notice("Votre demande groupée a été envoyée à AfriFlow.");
      } catch (error) { send.disabled = false; notice("Envoi impossible : " + (error.message || error)); }
    };
  }

  /* ---------- Rendu ---------- */
  function productCard(product, i) {
    var discount = discountPercent(product), facts = salesFacts(product), available = inStock(product);
    return '<article class="af-product' + (available ? '' : ' is-out-of-stock') + '" style="--i:' + i + '" tabindex="0" role="button" data-market-detail="' + esc(product.id) + '" aria-label="Voir les détails de ' + esc(product.name) + '"><div class="af-product-media af-media" data-market-image="' + esc(product.id) + '" data-alt="' + esc(product.name) + '">' + media(product) + (product.promotion_label || discount ? '<span class="af-promo">' + esc(product.promotion_label || "Offre spéciale") + '</span>' : '') + favoriteButton(product) + (available ? '' : '<span class="af-stock-badge">Rupture de stock</span>') + "</div>"
      + '<div class="af-product-body"><div class="af-product-cat">' + esc(product.category) + '</div><h3>' + esc(product.name) + '</h3><div class="af-price-line"><div class="af-product-price">' + esc(hasUnitPrice(product)?formatPrice(product.price, product.currency):"Prix sur devis") + '</div>' + (discount ? '<span class="af-old-price">' + esc(formatPrice(product.compare_at_price, product.currency)) + '</span><span class="af-discount">-' + discount + '%</span>' : '') + '</div>'
      + '<div class="af-product-meta">' + (product.minimum_order_quantity ? '<span>Min. ' + esc(product.minimum_order_quantity) + ' unité' + (Number(product.minimum_order_quantity) > 1 ? 's' : '') + '</span>' : '<span>Sur demande</span>') + (product.origin_country ? '<span>' + esc(product.origin_country) + '</span>' : '') + '</div><div class="af-verified"><i>✓</i><b>Certifié</b><span>AfriFlow</span></div>'
      + '<div class="af-card-actions">' + (available ? purchaseButton(product,"Ajouter") : '<button type="button" class="af-market-unavailable" disabled>Rupture</button>') + '<button type="button" class="af-market-secondary" data-market-detail="' + esc(product.id) + '">Détails</button></div></div></article>';
  }
  function purchaseButton(p,label){
    if(!hasUnitPrice(p))return '<button type="button" class="af-market-primary" data-market-quote="'+esc(p.id)+'">Demander un devis</button>';
    return '<button type="button" class="af-market-primary" data-add-cart="'+esc(p.id)+'">'+icon("bag")+'<span>'+label+'</span></button>';
  }
  function featuredCard(p) {
    var available = inStock(p), discount = discountPercent(p);
    return '<div class="af-feature-wrap"><article class="af-feature' + (available ? '' : ' is-out-of-stock') + '"><div class="af-media af-feature-media" data-market-image="' + esc(p.id) + '" data-alt="' + esc(p.name) + '">' + media(p) + favoriteButton(p) + (available ? '' : '<span class="af-stock-badge">Rupture de stock</span>') + "</div>"
      + '<div class="af-feature-body"><div class="af-feature-top"><span class="af-chip">' + esc(p.promotion_label || "Produit à la une") + '</span><span class="af-verified"><i>✓</i><b>Certifié</b> <span>AfriFlow</span></span></div><h3>' + esc(p.name) + '</h3><div class="af-feature-pricing"><div class="af-product-price af-big">' + esc(hasUnitPrice(p)?formatPrice(p.price, p.currency):"Prix sur devis") + '</div>' + (discount ? '<div><span class="af-old-price">' + esc(formatPrice(p.compare_at_price, p.currency)) + '</span><span class="af-discount">-' + discount + '%</span></div>' : '') + '</div><p>' + esc(p.description || "Produit sélectionné par AfriFlow.") + "</p>"
      + '<div class="af-feature-meta">' + (p.minimum_order_quantity ? 'Commande minimum : <b>' + esc(p.minimum_order_quantity) + ' unité' + (Number(p.minimum_order_quantity) > 1 ? 's' : '') + '</b>' : 'Quantité sur demande') + (p.origin_country ? ' <span>· Origine : ' + esc(p.origin_country) + '</span>' : '') + '</div><ul class="af-points"><li>Produit contrôlé par AfriFlow</li><li>Devis personnalisé sur demande</li><li>Contact direct avec l’équipe</li></ul>'
      + '<div class="af-actions">' + (available ? purchaseButton(p,"Ajouter au panier") : '<button type="button" class="af-market-unavailable" disabled>Rupture de stock</button>') + '<button type="button" class="af-market-secondary" data-market-detail="' + esc(p.id) + '">Voir les détails</button></div></div></article></div>';
  }
  function productsHtml(products) {
    if (!products.length) return '<section id="afMarketGrid"><div class="af-market-empty">'+(state.favoriteOnly?"Aucun favori correspondant aux filtres.":"Aucun produit ne correspond à votre recherche pour le moment.")+'</div></section>';
    // Keep a stable card layout even when a filter returns a single product.
    return '<section id="afMarketGrid" class="af-market-grid" data-n="' + Math.min(products.length, 5) + '">' + products.map(function (item, index) { return isAnnouncement(item) ? announcementCard(item) : productCard(item, index); }).join("") + "</section>";
  }
  function relevantBell(item) {
    return item && item.news_relevance === true
      ? '<span class="af-news-relevance" title="Actualité en lien avec les activités AfriFlow" aria-label="Actualité pertinente pour AfriFlow">'+icon("bell")+' Pertinent pour AfriFlow</span>'
      : "";
  }
  function announcementCard(item) {
    return '<article class="af-product af-announcement-card" tabindex="0" role="button" data-market-detail="' + esc(item.id) + '" aria-label="Lire l’annonce : ' + esc(item.name) + '">' + announcementMedia(item) + '<div class="af-product-body"><div class="af-product-cat">Information · actualité</div>' + relevantBell(item) + '<h3>' + esc(item.name) + '</h3><div class="af-product-assurance">Publication officielle AfriFlow</div><p class="af-announcement-text">' + esc(item.description || "Découvrez les nouveautés et informations AfriFlow.") + '</p><div class="af-announcement-label">Lire l’annonce</div></div></article>';
  }
  function announcementsHtml() {
    var items = state.products.filter(isAnnouncement).slice(0, 6);
    if (!items.length) return "";
    return '<section class="af-announcements" id="afMarketNews"><div class="af-market-section-head"><h2>À la une chez AfriFlow</h2><p>Actualités, lancements et informations utiles</p></div><div class="af-market-grid af-announcements-grid">' + items.map(announcementCard).join("") + "</div></section>";
  }
  function heroHtml() {
    var h = state.hero, bg = okImg(h.img) ? ' style="--hero-img:url(\'' + h.img + '\')"' : "";
    var picks = state.products.filter(function (product) { return !isAnnouncement(product); }).slice(0, 4);
    var slides = '<div class="af-slide on"><img class="af-hero-watermark" src="logo.svg?v=2" alt=""><div class="af-slide-text"><h1>' + titleHtml(h.title) + '</h1><div class="af-actions"><button type="button" class="af-market-primary" data-act="products">Voir les produits</button><button type="button" class="af-ghost" data-act="quote">Demander un devis</button></div></div></div>';
    picks.forEach(function (p) {
      var image = state.imgs[p.id] ? ' style="--slide-img:url(\'' + esc(String(state.imgs[p.id]).replace(/'/g, "%27").replace(/\\/g,"%5C")) + '\')"' : "";
      var discount = discountPercent(p);
      slides += '<div class="af-slide af-product-slide" data-market-hero="' + esc(p.id) + '"' + image + '><img class="af-hero-watermark" src="logo.svg?v=2" alt=""><div class="af-slide-text"><span class="af-kicker">' + esc(p.promotion_label || "Produit à la une") + '</span><h2>' + esc(p.name) + '</h2><div class="af-slide-price">' + esc(hasUnitPrice(p)?formatPrice(p.price, p.currency):"Prix sur devis") + '</div>' + (discount ? '<div class="af-slide-deal"><span>' + esc(formatPrice(p.compare_at_price, p.currency)) + '</span><b>−' + discount + '%</b></div>' : '') + '<button type="button" class="af-market-primary" data-market-detail="' + esc(p.id) + '">Découvrir</button></div></div>';
    });
    var dots = picks.length ? '<div class="af-dots">' + [0].concat(picks.map(function (_, i) { return i + 1; })).map(function (i) { return '<button type="button" class="af-dot' + (i === 0 ? " on" : "") + '" data-go="' + i + '" aria-label="Diapositive ' + (i + 1) + '"></button>'; }).join("") + "</div>" : "";
    return '<div class="af-ali-hero" id="afHero"' + bg + ">" + slides + dots + (isAdmin() ? '<button type="button" class="af-hero-pencil" data-act="hero-edit" title="Modifier le texte et l’image du bandeau" aria-label="Modifier le bandeau">✎</button>' : "") + "</div>";
  }
  function sideHtml() {
    // The welcome panel is rendered for both signed-in members and visitors.
    // Private news are taken only from the catalogue returned under Supabase RLS.
    var member = state.context && state.context.kind !== "public";
    if (!member) {
      return '<aside class="af-ali-side af-welcome-guest" aria-label="Bienvenue sur AfriFlow"><h2 class="af-welcome-animated" aria-hidden="true" lang="fr">Bienvenue</h2></aside>';
    }
    var news = state.products.filter(function (item) {
      return isAnnouncement(item) &&
        (item.category === "Actualités mondiales" || item.category === "Veille agroalimentaire");
    }).slice(0, 3);
    var headline = '<div class="af-side-news-heading"><span aria-hidden="true">'+icon("news")+'</span><h2>Actualités AfriFlow</h2></div>';
    var body = news.length
      ? '<ul class="af-side-news-list">' + news.map(function (item) {
          return '<li><button type="button" class="af-side-news-item" data-market-detail="' + esc(item.id) +
            '" aria-label="Lire l’actualité : ' + esc(item.name) + '">' +
            '<span class="af-side-news-thumb" data-market-image="' + esc(item.id) + '" data-alt="' + esc(item.name) + '">' +
              (state.imgs[item.id]
                ? '<img class="af-photo" src="' + esc(state.imgs[item.id]) + '" alt="" loading="lazy">'
                : '<span class="af-market-fallback"><img src="logo.svg?v=2" alt="" aria-hidden="true"></span>') +
            '</span>' +
            '<span class="af-side-news-copy">' +
              (item.news_relevance === true ? '<span class="af-side-news-bell" aria-label="Pertinent pour AfriFlow">'+icon("bell")+'</span>' : '') +
              '<span>' + esc(item.name) + '</span>' +
            '</span></button></li>';
        }).join("") + '</ul>'
      : '<p class="af-side-news-empty">Les nouvelles actualités apparaîtront ici après publication.</p>';
    return '<aside class="af-ali-side af-welcome-member" aria-label="Actualités réservées aux membres">' +
      headline + body + '<h2 class="af-side-news-footnote" aria-label="Bienvenue"><span class="af-welcome-animated" lang="fr" aria-hidden="true">Bienvenue</span></h2></aside>';
  }
  function marketCategoryIcon(category) {
    var text = String(category || "").toLocaleLowerCase("fr");
    if (text.indexOf("actualité") > -1 || text.indexOf("veille") > -1) return icon("news");
    if (text.indexOf("fruit") > -1 || text.indexOf("agri") > -1) return icon("leaf");
    if (text.indexOf("bienvenue") > -1 || text.indexOf("afriflow") > -1) return icon("home");
    return icon("categories");
  }
  function catsHtml() {
    var cats = categoryList();
    return '<aside class="af-ali-cats" id="afMarketCategories" aria-label="Catégories"><h3>' + icon("categories") + ' Catégories</h3><div class="af-cat-scroll">' +
      '<button type="button" data-market-category="" class="' + (!state.category ? "on" : "") + '">' + icon("grid") + '<span>Toute la Marketplace</span><i>›</i></button>' +
      cats.map(function (c) { return '<button type="button" data-market-category="' + esc(c) + '" class="' + (state.category === c ? "on" : "") + '">' +
        marketCategoryIcon(c) + '<span>' + esc(c) + '</span><i>›</i></button>'; }).join("") + '</div></aside>';
  }
  function scrollCueHtml() {
    return '<button type="button" class="af-scroll-cue" data-market-scroll="products" title="Défiler vers les produits" aria-label="Défiler vers les produits">' +
      icon("down") + '<span class="af-scroll-cue-label">Défiler</span></button>';
  }

  /* Showcase is generated only from products already visible to the viewer.
     Discounts use real compare_at_price; gift suggestions are not giveaways. */
  function showcasePhoto(product, fallback) {
    if (!product) return '<span class="af-showcase-empty-art" aria-hidden="true">' + icon("leaf") + '</span>';
    return '<span class="af-showcase-picture" data-market-image="' + esc(product.id) + '" data-alt="' + esc(product.name) + '">' +
      (state.imgs[product.id] ? '<img class="af-photo" src="' + esc(state.imgs[product.id]) + '" alt="" loading="lazy">' :
       '<img class="af-showcase-placeholder" src="logo.svg?v=2" alt="" aria-hidden="true">') + '</span>';
  }
  function openGiftSelection() {
    var eligible = state.products.filter(function (p) {
      return p && !isAnnouncement(p) && p.is_active !== false && inStock(p);
    });
    var giftPackages = eligible.filter(function (p) { return /coffret|cadeau|assortiment|box/i.test(p.name || ""); });
    var items = (giftPackages.length ? giftPackages : eligible).slice(0, 4);
    var actualPack = giftPackages.length > 0;
    var title = actualPack ? 'Cadeaux disponibles chez AfriFlow' : 'Composez votre cadeau AfriFlow';
    var intro = actualPack
      ? 'Découvrez les coffrets et cadeaux proposés dans notre catalogue. Consultez chaque fiche pour connaître sa composition exacte.'
      : 'Voici des produits actuellement proposés par AfriFlow qui peuvent composer un cadeau. Il ne s’agit pas de coffrets préassemblés ni de cadeaux offerts.';
    var cards = items.length ? items.map(function (p) {
      return '<article class="af-gift-content-product">' +
        '<div class="af-gift-content-photo" data-market-image="' + esc(p.id) + '" data-alt="' + esc(p.name) + '">' +
        (state.imgs[p.id] ? '<img class="af-photo" src="' + esc(state.imgs[p.id]) + '" alt="" loading="lazy">' :
          '<img class="af-showcase-placeholder" src="logo.svg?v=2" alt="" aria-hidden="true">') + '</div>' +
        '<div class="af-gift-content-copy"><h4>' + esc(p.name) + '</h4><p>' + esc(formatPrice(p.price,p.currency)) +
        '</p><button type="button" class="af-market-secondary" data-gift-product="' + esc(p.id) + '">Voir le contenu et les détails</button></div></article>';
    }).join("") : '<p>Aucun cadeau n’est disponible actuellement. Revenez consulter nos nouveautés.</p>';
    var layer = modal('<button type="button" class="af-modal-x" aria-label="Fermer">×</button>' +
      '<div class="af-gift-dialog"><div class="af-gift-dialog-header"><span class="af-showcase-eyebrow">Cadeaux AfriFlow</span>' +
      '<h2>' + esc(title) + '</h2><p>' + esc(intro) + '</p></div>' +
      '<div class="af-gift-content-grid">' + cards + '</div></div>');
    layer.querySelector(".af-modal-x").onclick = closeModal;
    layer.querySelectorAll("[data-gift-product]").forEach(function (button) {
      button.onclick = function () {
        var product = productById(button.dataset.giftProduct);
        if (product) openDetail(product);
      };
    });
    items.forEach(function (p) {
      if (state.imgs[p.id]) return;
      resolveImage(p,0).then(function (url) { if (url && el("afModal")) applyImage(p.id,url); });
    });
  }
  function marketShowcaseHtml() {
    var offers = state.products.filter(function (item) { return !isAnnouncement(item) && item.is_active !== false; });
    var featured = offers.filter(inStock);
    var discounted = featured.filter(function (p) { return discountPercent(p) > 0; })
      .sort(function (a, b) { return discountPercent(b) - discountPercent(a); });
    var promo = discounted[0] || featured.find(function (p) { return !!p.promotion_label; }) || featured[0];
    var gift = featured.find(function (p) { return /coffret|cadeau|assortiment|box|découverte/i.test(p.name || "") && (!promo || p.id !== promo.id); }) ||
      featured.find(function (p) { return !promo || p.id !== promo.id; }) || promo;
    var second = discounted.find(function (p) { return !promo || p.id !== promo.id; }) ||
      featured.find(function (p) { return (!promo || p.id !== promo.id) && (!gift || p.id !== gift.id); }) || gift;
    var promoText = promo ? (discountPercent(promo) ? "−" + discountPercent(promo) + " % sur ce produit" : "Produit à découvrir") : "Les saveurs d’Afrique";
    var bigCard = '<article class="af-showcase-card af-showcase-main"><div class="af-showcase-copy">' +
      '<span class="af-showcase-eyebrow">' + icon("sparkle") + ' À la une AfriFlow</span>' +
      '<h3>' + (promo ? esc(promo.name) : "Découvrez nos produits d’Afrique") + '</h3>' +
      '<p>' + esc(promoText) + '</p>' +
      (promo ? '<button type="button" class="af-showcase-cta" data-market-detail="' + esc(promo.id) + '">Découvrir ' + icon("back") + '</button>' :
        '<button type="button" class="af-showcase-cta" data-market-scroll="products">Voir le catalogue ' + icon("back") + '</button>') +
      '</div><div class="af-showcase-art">' + showcasePhoto(promo) + '</div></article>';
    var promoLabel = second && discountPercent(second) ? "−" + discountPercent(second) + " %" : "Sélection";
    var offerCard = '<article class="af-showcase-card af-showcase-deal">' +
      '<span class="af-showcase-pill">' + esc(promoLabel) + '</span>' +
      '<h3>' + (second ? esc(second.name) : "Nos offres") + '</h3>' +
      showcasePhoto(second) +
      (second ? '<button type="button" data-market-detail="' + esc(second.id) + '" class="af-showcase-text-link">Voir le produit ' + icon("back") + '</button>' : '<span>À découvrir</span>') + '</article>';
    var giftCard = '<article class="af-showcase-card af-showcase-gifts">' +
      '<h3>' + icon("sparkle") + ' Cadeaux</h3>' +
      '<button type="button" class="af-gift-open" data-showcase-gifts aria-label="Découvrir le contenu des cadeaux">' +
        '<span class="af-gift-photo-wrap"><img class="af-gift-art af-gift-photo" src="https://images.pexels.com/photos/31496295/pexels-photo-31496295/free-photo-of-elegant-gift-box-with-green-and-gold-ribbons.jpeg?auto=compress&amp;dpr=1&amp;h=750&amp;w=1260" alt="Photographie d’un paquet cadeau vert aux rubans dorés" loading="lazy" decoding="async"><span class="af-gift-brand" aria-hidden="true"><img src="logo.svg?v=2" alt=""></span></span>' +
        '<span class="af-gift-open-label">Voir ce que contient la sélection ' + icon("back") + '</span>' +
      '</button>' +
      '<p>Découvrez des produits d’Afrique pour composer un cadeau.</p>' +
      '<small class="af-gift-photo-credit">Photo : <a href="https://www.pexels.com/photo/elegant-gift-box-with-green-and-gold-ribbons-31496295/" target="_blank" rel="noopener noreferrer">Grzegorz Lewandowski / Pexels</a></small>' +
      '</article>';
    // Curated country-specific photos (Wikimedia Commons) and representative strengths.
    // A country is more than one industry: these are illustrative editorial themes.
    var photos = [
      { code:"CIV", country:"Côte d’Ivoire", strength:"Cacao", detail:"Culture du cacao et savoir-faire agricole", file:"Cacao fruit in Côte d'Ivoire (6).JPG", place:"Cacaoyère en Côte d’Ivoire" },
      { code:"TGO", country:"Togo", strength:"Commerce et artisanat", detail:"Marchés et échanges à Lomé", file:"Lomé grand market.jpg", place:"Grand Marché de Lomé, Togo" },
      { code:"GHA", country:"Ghana", strength:"Artisanat", detail:"Poterie et échanges dans les marchés", file:"A typical african market in Northern Ghana.jpg", place:"Marché dans le nord du Ghana" },
      { code:"BEN", country:"Bénin", strength:"Patrimoine culturel", detail:"Ouidah et les traditions vodun", file:"Voodoo Temple (Ouidah, Benin).jpg", place:"Ouidah, Bénin" },
      { code:"TZA", country:"Tanzanie", strength:"Paysages et tourisme", detail:"Le Kilimandjaro et les grands espaces", file:"View of Mt. Kilimanjaro at a distance.jpg", place:"Kilimandjaro, Tanzanie" },
      { code:"KEN", country:"Kenya", strength:"Thé", detail:"Paysages agricoles et plantations de thé", file:"Tea Plantations Kenya.jpg", place:"Plantations de thé, Kenya" },
      { code:"MAR", country:"Maroc", strength:"Artisanat et souks", detail:"Savoir-faire des marchés traditionnels", file:"MoroccoMarrakech souq.jpg", place:"Souk de Marrakech, Maroc" },
      { code:"SEN", country:"Sénégal", strength:"Patrimoine et tourisme", detail:"L’île historique de Gorée", file:"Island of Gorée, Senegal.jpg", place:"Île de Gorée, Sénégal" }
    ];
    var photoHtml = photos.map(function (p, index) {
      var href = 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(p.file).replace(/%20/g, '_');
      var src = 'https://commons.wikimedia.org/wiki/Special:FilePath/' + encodeURIComponent(p.file).replace(/%20/g, '_') + '?width=960';
      return '<figure class="af-africa-frame' + (index === 0 ? ' is-active' : '') + '" data-country="' + esc(p.code) + '">' +
        '<div class="af-africa-photo"><img src="' + esc(src) + '" loading="' + (index === 0 ? 'eager' : 'lazy') + '" decoding="async" alt="' + esc(p.place) + '">' +
        '<div class="af-country-map" data-country-map="' + esc(p.code) + '" aria-hidden="true"></div></div>' +
        '<figcaption><strong>' + esc(p.country) + ' · ' + esc(p.strength) + '</strong><span>' + esc(p.detail) + '</span>' +
        '<small>' + esc(p.place) + '</small></figcaption></figure>';
    }).join('');
    var credits = '<span>Photos documentaires localisées : </span>' + photos.map(function (p) {
      return '<a href="https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(p.file).replace(/%20/g, '_') +
        '" target="_blank" rel="noopener noreferrer" title="Photographie, auteur et licence sur Wikimedia Commons">' + esc(p.country) + '</a>';
    }).join(' · ');
    var africa = '<article class="af-showcase-card af-africa-gallery"><div class="af-africa-heading"><span class="af-showcase-eyebrow">' +
      icon("globe") + ' Regards d’Afrique</span><h3>Les richesses de nos pays</h3><p>Productions, artisanat, paysages et patrimoine</p></div>' +
      '<div class="af-africa-images" aria-label="Photographies géolocalisées par pays et leurs atouts">' + photoHtml + '</div>' +
      '<div class="af-africa-credits">' + credits + '</div></article>';
    return '<section class="af-market-showcase" aria-label="Sélections AfriFlow et Afrique en images">' +
      bigCard + offerCard + giftCard + africa + '</section>';
  }
  function catalogContent() {
    var products = filteredProducts();
    return (catalogNarrowed() ? "" : '<section class="af-ali">' + catsHtml() + heroHtml() + sideHtml() + scrollCueHtml() + "</section>" +
      '<details class="af-buyer-guide"><summary>Produits africains · Livraison, paiement et retours</summary>' +
      '<p><strong>Avant de commander</strong> — Choisissez un produit et indiquez votre pays dans la demande de devis. Demandez confirmation du pays d’expédition, du délai, des frais de port et des éventuels droits de douane.</p>' +
      '<p><strong>Paiement</strong> — En mode test, la simulation ne débite aucun montant. Faites préciser la devise et le moyen de paiement sur le devis.</p>' +
      '<p><strong>Retours et litiges</strong> — Avant d’accepter, vérifiez le délai de retour, l’adresse et la prise en charge des frais. Conservez votre devis et vos échanges. Si un certificat AfriFlow vous est présenté, scannez son QR code pour vérifier sa validité.</p></details>')
      // Results are immediately visible during search and filtering.
      + '<div class="af-market-section-head" id="afProductsTop"><h2>' + (state.favoriteOnly ? "Vos favoris" : state.category ? esc(state.category) : "Nos produits") + "</h2><p>" + (products.length + " produit" + (products.length !== 1 ? "s" : "")) + "</p></div>"
      + catalogFiltersHtml() + productsHtml(products)
      + (catalogNarrowed() ? "" : marketShowcaseHtml()) + announcementsHtml()
      + (isAdmin() ? adminPanel() : "");
  }
  function waitContent() {
    return '<section class="af-market-wait"><h1>Espace partenaire en préparation</h1><p>Votre demande de rôle partenaire est enregistrée. Cet espace sera ouvert prochainement. En attendant, vous pouvez revenir à la vitrine publique de la Marketplace.</p><button type="button" class="af-market-primary" id="afPartnerCatalog">Voir la Marketplace</button></section>';
  }
  function shareholderWaitContent() {
    return '<section class="af-market-wait"><h1>Validation actionnaire en attente</h1><p>Votre demande a bien été reçue. Un administrateur AfriFlow doit la valider avant l’ouverture de tout espace actionnaire. Vous pouvez consulter la Marketplace pendant ce temps.</p><button type="button" class="af-market-primary" id="afShareholderCatalog">Voir la Marketplace</button></section>';
  }
  function marketInstallButton(css){
    if(!window.AfriFlowInstall?.available())return "";
    var label=mt("Installer AfriFlow","Install AfriFlow");
    return '<button type="button" class="'+css+' af-market-install-trigger" data-af-market-install lang="'+publicLang()+'" aria-label="'+label+'" title="'+label+'" aria-haspopup="dialog" aria-controls="afPwaHelp"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M7.5 18.5H6a4 4 0 0 1-.6-7.95A7 7 0 0 1 19 9.9a4.3 4.3 0 0 1-.7 8.6H16.5"/><path d="M12 12v9m0 0-3.2-3.2M12 21l3.2-3.2"/></svg></button>';
  }
  function top() {
    var workspace = state.context.kind !== "public", partner = ["partner_waiting","partner_approved"].includes(roleMode(state.context.market));
    return '<header class="af-market-top"><div class="af-market-topline">'
      + '<a class="af-market-brand" href="#" id="afMarketHome"><img src="logo.svg?v=2" alt=""><b>Afri<span>FloW</span> Marketplace</b></a>'
      + (partner ? '<div class="af-market-search af-partner-top-label">Portail commercial partenaire</div>' : '<form class="af-market-search" id="afMarketSearch"><input id="afMarketSearchInput" value="' + esc(state.term) + '" type="search" placeholder="Rechercher un produit, une catégorie…" aria-label="Rechercher dans la Marketplace"><button type="submit" aria-label="Rechercher">' + icon("search") + '<span>Rechercher</span></button></form>')
      + (!partner ? '<label class="af-currency" title="Devise d’affichage"><span>Devise</span><select id="afCurrency" aria-label="Choisir la devise d’affichage"><option value="XOF"' + (currentCurrency() === "XOF" ? " selected" : "") + '>FCFA (XOF)</option><option value="XAF"' + (currentCurrency() === "XAF" ? " selected" : "") + '>FCFA (XAF)</option><option value="EUR"' + (currentCurrency() === "EUR" ? " selected" : "") + '>Euro (EUR)</option><option value="USD"' + (currentCurrency() === "USD" ? " selected" : "") + '>Dollar US (USD)</option><option value="GBP"' + (currentCurrency() === "GBP" ? " selected" : "") + '>Livre sterling (GBP)</option><option value="CHF"' + (currentCurrency() === "CHF" ? " selected" : "") + '>Franc suisse (CHF)</option><option value="CAD"' + (currentCurrency() === "CAD" ? " selected" : "") + '>Dollar canadien (CAD)</option><option value="CNY"' + (currentCurrency() === "CNY" ? " selected" : "") + '>Yuan chinois (CNY)</option><option value="JPY"' + (currentCurrency() === "JPY" ? " selected" : "") + '>Yen japonais (JPY)</option><option value="ZAR"' + (currentCurrency() === "ZAR" ? " selected" : "") + '>Rand sud-africain (ZAR)</option></select></label>' : '')
      + ((window.afriMarketSession && window.afriMarketSession.access_mode==="shareholder_approved" || window.USER_ROLE==="admin") ? '<button type="button" class="af-market-link" id="afMarketBack">' + icon("back") + '<span>Retour à mon espace</span></button>' : '')
      + (state.context.kind === "public" ? '<button type="button" class="af-market-link" id="afMarketSignIn">' + icon("user") + '<span>Se connecter</span></button>' : "")
      + (state.context.kind === "authenticated" ? '<button type="button" class="af-market-link" id="afMarketAccount">' + icon("user") + '<span>Mon compte</span></button>' : "")
      + (!partner ? '<button type="button" class="af-market-cart" id="afMarketCart" aria-label="Ouvrir le panier">' + icon("bag") + '<span>Panier</span><b>' + cartCount() + '</b></button>' : '')
      + (state.context.kind !== "public" ? '<button type="button" class="af-market-link" id="afCODOrders">'+icon("bag")+'<span>Commandes</span>'+(partner?'<b data-cod-count class="af-cod-count" hidden></b>':"")+'</button>' : "")
      + (state.context.kind === "authenticated" ? '<button type="button" class="af-market-link" id="afMarketSignOut">' + icon("logout") + '<span>Déconnexion</span></button>' : "")
      + marketInstallButton("af-market-link")
      + '</div>' + (!partner ? '<nav class="af-market-nav" aria-label="Navigation Marketplace">' +
        '<button type="button" data-market-category="">' + icon("grid") + 'Tout le marché</button>' +
        '<button type="button" data-market-jump="categories">' + icon("categories") + 'Catégories</button>' +
        '<button type="button" data-market-jump="products">' + icon("bag") + 'Nos produits</button>' +
        '<button type="button" data-market-jump="news">' + icon("globe") + 'Actualités</button>' +
        '<button type="button" data-market-favorites aria-pressed="'+!!state.favoriteOnly+'">' + icon("heart") + '<span data-favorite-count>Favoris (' + state.favorites.length + ')</span></button>' +
        '<span class="af-market-nav-trust">' + icon("sparkle") + 'Produits contrôlés · Support AfriFlow</span></nav>' : '') + "</header>";
  }
  function adminPanel() {
    var choices = state.adminProducts.length ? state.adminProducts : state.products;
    var opts = choices.map(function (product) { return '<option value="' + esc(product.id) + '">' + esc(product.name) + "</option>"; }).join("");
    return '<section class="af-market-admin" id="afMarketAdmin"><h2>Administration de la Marketplace</h2><p>Les originaux et variantes sont envoyés depuis ici vers Dropbox. Seules les variantes approuvées entrent dans la rotation horaire.</p><div class="af-market-admin-quick"><button type="button" class="af-market-primary" id="afPublishAnnouncement">Publier une annonce ou une affiche</button><small>Réservé aux administrateurs : l’affiche apparaîtra dans « À la une chez AfriFlow », sans panier.</small></div>'
      + '<div class="af-market-admin-grid">'
      + '<form class="af-market-admin-card" id="afProductUpload"><h3>Ajouter une fiche</h3><div id="afDropboxStatus" class="af-market-status">Vérification de Dropbox…</div><button type="button" class="af-market-secondary" id="afDropboxReconnect">Reconnecter Dropbox</button><label>Type de fiche<select name="listingType"><option value="product">Produit commercial</option><option value="announcement">Annonce / actualité</option></select></label><label>Nom du produit ou titre de l’annonce<input required name="name" maxlength="160"></label><label>Catégorie<input required name="category" maxlength="80" value="Découvrir"></label><label>Prix (facultatif pour une annonce)<input name="price" type="number" min="0" step="0.01"></label><label>Ancien prix (promotion réelle)<input name="compareAtPrice" type="number" min="0" step="0.01"></label><label>Devise<select name="currency"><option>XOF</option><option>EUR</option><option>USD</option></select></label><label>Quantité minimale (facultatif)<input name="minimumOrderQuantity" type="number" min="1" step="1"></label><label>Pays / origine (facultatif)<input name="originCountry" maxlength="80" placeholder="Ex. Togo"></label><label>Délai ou livraison (facultatif)<input name="deliveryInfo" maxlength="160" placeholder="Ex. Expédition sous 3 à 5 jours"></label><label>Badge promotion (facultatif)<input name="promotionLabel" maxlength="40" placeholder="Ex. Offre de lancement"></label><label>Description<textarea name="description" maxlength="4000"></textarea></label><label>Photo originale<input required name="image" type="file" accept="image/jpeg,image/png,image/webp"></label><small>Les annonces sont séparées des produits et ne sont jamais ajoutées au panier.</small><button class="af-market-primary">Envoyer vers Dropbox</button></form>'
      + '<form class="af-market-admin-card" id="afVariantUpload"><h3>Ajouter une variante</h3><label>Produit<select required name="productId">' + opts + '</select></label><label>Image de variante<input required name="image" type="file" accept="image/jpeg,image/png,image/webp"></label><label>Origine<select name="source"><option value="manual">Retouche manuelle</option><option value="ai">Création IA validée manuellement</option></select></label><label>Consigne / provenance<textarea name="prompt" maxlength="2000" placeholder="Ex. conserver fidèlement le produit, éclairage naturel…"></textarea></label><small>Une variante reste invisible tant qu’elle n’est pas approuvée.</small><button class="af-market-primary">Envoyer la variante</button></form>'
      + '<form class="af-market-admin-card" id="afAiRequest"><h3>Pipeline IA</h3><div id="afAiStatus" class="af-market-status">Vérification de la configuration…</div><label>Produit<select required name="productId">' + opts + '</select></label><label>Consigne de transformation<textarea required name="prompt" minlength="8" maxlength="2000" placeholder="Conserver exactement le produit ; modifier seulement l’ambiance…"></textarea></label><small>L’IA travaille uniquement côté serveur. Chaque variante créée reste en attente de votre approbation.</small><button class="af-market-secondary">Créer une variante IA</button></form>'
      + '</div><div id="afMarketAdminList" class="af-market-admin-list"><p>Chargement des brouillons et variantes…</p></div><div id="afMarketQuotes" class="af-market-admin-list"></div><div id="afAccessAdmin" class="af-partner-admin"><p>Chargement des utilisateurs et des accès…</p></div><div id="afPartnerAdmin" class="af-partner-admin"><p>Chargement des partenaires commerciaux…</p></div><div id="afDisputeAdmin" class="af-partner-admin"><p>Chargement des contestations…</p></div></section>';
  }
  // Translations in widely used official languages; independent of the user's locale.
  // Keep the accessible label stable while the decorative text is animated.
  var welcomeTranslations = [
    ["fr", "Bienvenue"], ["en", "Welcome"], ["pt", "Bem-vindo"],
    ["es", "Bienvenido"], ["ar", "أهلاً وسهلاً"], ["sw", "Karibu"],
    ["de", "Willkommen"], ["it", "Benvenuto"], ["nl", "Welkom"],
    ["zh", "欢迎"], ["hi", "स्वागत है"], ["ja", "ようこそ"],
    ["ko", "환영합니다"], ["ru", "Добро пожаловать"], ["tr", "Hoş geldiniz"],
    ["id", "Selamat datang"], ["el", "Καλώς ήρθατε"], ["he", "ברוכים הבאים"]
  ];
  var welcomeTimer = null;
  function clearWelcomeAnimation() {
    if (welcomeTimer !== null) clearTimeout(welcomeTimer);
    welcomeTimer = null;
  }
  function startWelcomeAnimation() {
    clearWelcomeAnimation();
    var title = document.querySelector("#market-view .af-welcome-animated");
    if (!title) return;
    var reduced = window.matchMedia && window.matchMedia("(max-width: 700px), (prefers-reduced-motion: reduce)").matches;
    if (reduced) { title.textContent = "Bienvenue"; return; }
    var words = welcomeTranslations, index = 0;
    var segmenter = typeof Intl !== "undefined" && Intl.Segmenter
      ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;
    function characters(word) {
      return segmenter ? Array.from(segmenter.segment(word), function (part) { return part.segment; }) : Array.from(word);
    }
    function step() {
      if (!title.isConnected) { clearWelcomeAnimation(); return; }
      var entry = words[index], letters = characters(entry[1]), visible = 0, deleting = false;
      title.lang = entry[0];
      title.dir = entry[0] === "ar" || entry[0] === "he" ? "rtl" : "ltr";
      title.textContent = "";
      function tick() {
        if (!title.isConnected) { clearWelcomeAnimation(); return; }
        if (document.hidden) {
          welcomeTimer = setTimeout(tick, 1000);
          return;
        }
        if (!deleting) {
          visible = Math.min(visible + 1, letters.length);
          title.textContent = letters.slice(0, visible).join("");
          if (visible === letters.length) {
            deleting = true;
            welcomeTimer = setTimeout(tick, 1800);
          } else welcomeTimer = setTimeout(tick, 95);
        } else {
          visible = Math.max(visible - 1, 0);
          title.textContent = letters.slice(0, visible).join("");
          if (visible === 0) {
            index = (index + 1) % words.length;
            welcomeTimer = setTimeout(step, 380);
          } else welcomeTimer = setTimeout(tick, 60);
        }
      }
      tick();
    }
    step();
  }
  var africaGalleryTimer = null;
  function startAfricaGallery() {
    if (africaGalleryTimer) clearInterval(africaGalleryTimer);
    africaGalleryTimer = null;
    var gallery = document.querySelector("#market-view .af-africa-images");
    if (!gallery) return;
    var frames = Array.from(gallery.querySelectorAll(".af-africa-frame"));
    if (!frames.length) return;
    var current = 0;
    // GeoJSON outlines are genuine country borders, not decorative approximations.
    frames.forEach(function(frame){
      var code = frame.getAttribute("data-country");
      var target = frame.querySelector("[data-country-map]");
      if (!code || !target) return;
      fetch("https://raw.githubusercontent.com/johan/world.geo.json/master/countries/" + code + ".geo.json")
        .then(function(response){ if(!response.ok) throw Error("Carte indisponible"); return response.json(); })
        .then(function(json){
          if (!target.isConnected || !json.geometry) return;
          var polygons = json.geometry.type === "Polygon" ? [json.geometry.coordinates] :
            json.geometry.type === "MultiPolygon" ? json.geometry.coordinates : [];
          var dots = [];
          polygons.forEach(function(poly){poly.forEach(function(ring){ring.forEach(function(pt){
            if(Array.isArray(pt)&&Number.isFinite(pt[0])&&Number.isFinite(pt[1])) dots.push(pt);
          });});});
          if(!dots.length)return;
          var minX=Math.min.apply(null,dots.map(function(p){return p[0];}));
          var maxX=Math.max.apply(null,dots.map(function(p){return p[0];}));
          var minY=Math.min.apply(null,dots.map(function(p){return p[1];}));
          var maxY=Math.max.apply(null,dots.map(function(p){return p[1];}));
          var scale=Math.min(85/Math.max(maxX-minX,.001),85/Math.max(maxY-minY,.001));
          var dx=(100-(maxX-minX)*scale)/2,dy=(100-(maxY-minY)*scale)/2;
          var path=polygons.map(function(poly){return poly.map(function(ring){
            return ring.map(function(pt,i){
              var x=(dx+(pt[0]-minX)*scale).toFixed(2);
              var y=(100-dy-(pt[1]-minY)*scale).toFixed(2);
              return (i?"L":"M")+x+" "+y;
            }).join(" ")+" Z";
          }).join(" ");}).join(" ");
          var svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
          svg.setAttribute("viewBox","0 0 100 100");svg.setAttribute("focusable","false");
          var shape=document.createElementNS("http://www.w3.org/2000/svg","path");
          shape.setAttribute("d",path);svg.appendChild(shape);target.appendChild(svg);
        }).catch(function(){/* Country label remains visible if maps cannot load. */});
    });
    africaGalleryTimer = setInterval(function(){
      if (document.hidden || !gallery.isConnected) return;
      frames[current].classList.remove("is-active");
      current = (current+1)%frames.length;
      frames[current].classList.add("is-active");
    }, 6500);
  }
  var codAlertBusy=false;
  async function refreshOrderAlerts(){
    var panel=el("afPartnerOrderAlert"),orders=el("afCODOrders");
    if(!panel||!orders||document.hidden||!document.body.classList.contains("af-market-mode")||!window.AfriCOD||codAlertBusy)return;
    codAlertBusy=true;
    try{
      var count=await window.AfriCOD.pendingCount();
      if(panel!==el("afPartnerOrderAlert")||orders!==el("afCODOrders"))return;
      var badge=orders.querySelector("[data-cod-count]");if(badge){badge.hidden=!count;badge.textContent=String(count);orders.setAttribute("aria-label",count?"Commandes : "+count+" à valider":"Commandes");}
      panel.hidden=!count;panel.querySelector("[data-cod-alert-text]").textContent=count===1?"Une nouvelle commande attend votre validation.":count+" commandes attendent votre validation.";
    }catch(_error){if(panel===el("afPartnerOrderAlert")){panel.hidden=true;var badge=orders.querySelector("[data-cod-count]");if(badge)badge.hidden=true;orders.setAttribute("aria-label","Commandes");}}
    finally{codAlertBusy=false;}
  }
  window.addEventListener("afri:cod-changed",refreshOrderAlerts);
  document.addEventListener("visibilitychange",function(){if(!document.hidden)refreshOrderAlerts();});
  setInterval(refreshOrderAlerts,30000);
  // Public storefront: shared appearance, but only server catalogue rows can enter the cart.
  var publicCatalogStatus="loading";
  var publicCategories=[
    ["Fruits séchés","Dried fruit","mango"],["Épicerie","Pantry","cacao"],["Beauté naturelle","Natural beauty","karite"],
    ["Boissons","Drinks","hibiscus"],["Artisanat","Crafts","panier"],["Textile wax","Wax textiles","wax"]
  ];
  // Photo lookup only: these labels never create public offers.
  var publicImageLabels=[
    ["cajou","Noix de cajou grillée","Roasted cashews",1],["karite","Beurre de karité pur","Shea butter",2],
    ["cacao","Cacao en poudre","Cocoa powder",1],["cafe","Café arabica","Arabica coffee",3],
    ["miel","Miel d’acacia","Acacia honey",1],["ananas","Ananas séché","Dried pineapple",0],
    ["moringa","Moringa en poudre","Moringa powder",2],["baobab","Baobab en poudre","Baobab powder",3],
    ["hibiscus","Hibiscus séché (bissap)","Dried hibiscus",3],["wax","Pagne wax — coupon","Wax fabric",5],
    ["panier","Panier tissé main","Handwoven basket",4],["dattes","Dattes","Dates",1]
  ].map(function(a){return {key:a[0],name:a[1],english:a[2],category:publicCategories[a[3]][0]};});
  var publicAssetUrl={"hero":"data:image/webp;base64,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","mango":"data:image/webp;base64,UklGRmYVAABXRUJQVlA4IFoVAADwYQCdASrgAJUAPrlMnkonJCKksZU88OAXCWQAy6JqXd6xfyvPMuX+24sJDNsv0qbfbzJebP6ev8Bvxm8/Wj3y1xfdYYiFyPZU7beAo+vcjp7v1MzlnjvBp+4L2c6dUdur49YRLdnBFVPnedJlzez5JMSH2c6jlzz4/lm8Refata0SGosxR2vfpmKPJ5VR+gYz7O+F2toh+2GJ7CNjTE9Ksemw4tH3IzDZuzl22o+vJ9CEXxoEjDw0IAvX5DRml0D9GIpU4BlDzAFMDojpyagL4/k6j5r9JOuttccNYLIY1QGGjJMifen2nc73QlRigdJWGjX3i/qAtH5rb7u7RSKs3z9J/Ztt4tpMUt3cZcQ02SueYNUvHSnjusFeP3nG1XRnhkWrBcBr+zERPVxqKoosgDhZ/BAvctKrLA4Z1HuOV/D+qnGbGLmoRw/iSaOBwLKPwe9BHcHEXa3mYsJ8xHHFh12/KshFqPYwaGISkUT+BbVE8uN2hN7iC+5HeTZtRQixPbKYHMmo/aUXEg/j5dBSL5uxmU6RRbaINGp7Ktf0S811fA14PZiovelcs120MNVPmrcPfnbz4M0Jm14Oyy3vShfldLntBvxbL5HnL4m4clrcKSGmEA6SMkrONUhH70mtnYVJPjH5m/APdzEWUaIyIMe7mE2ZKU65Rig3Jf8gdKssb8+3lu/pR9vbxLkN2yLYxac5vhPaT8DH3PxlLXEXjb5UemeXreCvOG9PKbqJ4nUtDk/9f8y4KvX1MXF1I4olAaQap79be+UqbDXdRiDSdqn7RiLipx1rHL9eZivxPzxMGyGXexBu5ZK8TkHoDMCj2mQV/hLLz3Gkxlmt6+eyN3raNmEhplpZ6Tuicw477Ixm5UXYPpvGl+hNQdaFAASb9IrT+UrhOe+5tDVI8Ld9lS/tgZYlA7V+nr1eMQeeLigAlLyBLabmRRklHhLOzczL7l4soSJcNsYUeBa2vLE1Y5KGnMAhNfiOo3UvHGOoU3+y1NMyLwl3YpNHUrUVj/ZbxQbS6SG3TM7xMKUMekkQcdxnyWAACNgA/vv75EUjRRSTeHb1+/GG7HpgvGNf2PeEFrYT3A2sZYDDbV+fVa+9lQC5K8n0mi/lc3Nx2Ahh3CwYfPJzJnQH9DKrUrzVgbG/onogcUUbKostgE+Fgxw5lz+WqgGHtPfugwoCzkl1CD5lo2uZue0nve+4FEvqf7GKBeP58lCbMKYm+j/yZF01WNXa8cbzKWwcjG5q2zW93aPZhzj8yufwx/i7vZO6N9houJXjn5sLtybXPmQt3gqwv10ILo7Nylbvyei4MTxzTVpv/HybvjxiFcvjcBY61JeKIc6DZWjDoaqEgRpflYkr+95ECLe/4J0U5oJHAOLBeFXJ21Bbr0DcSPjEYClTDFh9k3HFy1KcEz86xEAo/HMSdNf6G4Gp1EixPZ51kPTEXV0WtzbRJgAIdkOxN1oYQ6/4CjglgqnmaOwYSXy66J9N6nYyN03Jr1Xx7t7EctKLV4A6VJLlKnfgxh9tRd1WNXbg22nRWiwecONqt5H0lTG+L0DB8xN6xmpTMfQGjVAL9aXy9OHdRVIGYFRJWKN95njKm244nz+5ouFXDCRxYY9DJhqERKDwnjDueqgFEqBXzSiRFbj/36/MgAxsIuuq3rL72lH6L75nf3xOAFB7XBi1YBUu8sSd31ysJqGFC9YN9mD7m6TDpjSBJcL4phsjMA2B3wJAVie3QYyl+2yYDT50ruoHW/rYzUJQlVd3Dlj6h2JAL/0CfnQDGCz2y10MhxGV4XxJRgFF+vadXuTh9rl8Dh7RHsp9bPr2CQlbZY3Q8h1ZECo27h3PN+Lq7wAHJZoBNY0POwLXBofrN5/8ZdKlnk2rTgDHp+RxKMnvEhCle2i+tdknOmkaFtcVWkqAmTyyYP15E1wVGHfClEHlY9rKZeMQ47sfa2Uc0LwnCCgpPOw6XCV/Q7h1PntUSEGLL6y62XX4MRivmMl+uDmxnf61PdW/ThrFVjOP3M6vt4/9wqLtHB5yeU8p6lElk3afPwvnxCdcYqbleoGcC2g+qRRuT6lNstdjaX5dSHWN7jdbi1erlEtktuNVrgwcbEmqxKokDQC51lRPxIFnQ4COA2SGK79ASPsvMn/3IFc7OkVprLiYbfhG674FbAFhnE896pKpZ8sWdqwn3nP1htV1YnBaSH0WT7h1joOqbZbimVlMxzU8GO3E9RtMA7wG9t1JHQ3Hupdi7k2rCZ3lMv71R5XVcfqNI8Q9tn8s9Eh1vuImu9+Af7Vye1+9uz9ksLFrVslbAlSe3l3wlk/dRw3+L/Oz8F69ujtCkhUyqxiiSM9O0tYKHdHiQzzfcHM4/uBRrHMYjFBXOSsHyynYVps3m8uO2wMI4csS/QocE9bvkZPq4h+OnGPVuHBTa8JIxg5bMrQ4npgJvoccgU/KN11do0v8SfkS5nYcEvWiCn4OgFFHWZsL+6xtpasBeyC9RVk8xcRlN756PL6DPtTypZl9YLbu1SpFAyIGbI08QbAQ8petww2usMHcqSC6RK0f+qSaN1S1qG3SN0mqJ4DvCDceGgeLCuPwcjDF53yRe/UPec/3N6uUeQLzxwWzJmXlF3M7oJQxIkE1IBalL27UKqvd20hFGfjGsR8np7NlxgLBHCHgZM9sVy4mFCDHNcH8DxMgs3zMOTvaENvVls2k7S3B8c3UMOXae3AtRfVKooYL78c02/k7eOapQF0cBJ8Vnh4tpsxrkKRsJ7nPGGKwBZvvgIcCJg2IInkcofrpPlZEpvHEYgZChQiuiefZNqWMgPW2TMH7X9Wii4FqaahavHKz2NbLK4PTvGqr/BK+lwpNVtjceCwLTkoLfHLXzDFIu8orSWPWAdrdIOOU0MUCVVY+e9iUBOTIcUfzSAKYNdAE13uWN0R9c0Y8g1ha4YLt49h61ItRpMIBee3yUIuUlDC9xdFZ7M/JVwFJw9tcqWeKDFdUGndOFoMJQs3rTOQXk8lZefKjmL2vGlk7Hf+aGdcoPNzVbDagcEcDuUbzRjJ0uY7wW16vMsx7ZeyDsP01ls/uNP/5Gm4pWRtqqIaXMrqgJm6TaDd1fw9g8Ys9P2jUHLSSWdFxnV6GSPuQ1AHlp4RbETmpDer6CDXsihYEpg+zqTQSDuImQhAZYSSYlBDWZ2AhfVrU6Pa28bogCd4xw68emjGkTsWbY01vYv8SxCNMOSInf5duOx63QeSD1bqSFWWIpBt1bYYJaO2XqlUqqT7CclLh2r5lKcdExwiRlYVcRfHqHu4L9OXnvn72BaSfB7FOoLWsr3Ds9k+JPGPuuYsu0+BFTjq4HDMou/18TwoYwj5T0EO+X2lcTVvi3270gLkc/FoFt56eQcZkarNg4CNj/gfX8MH9zhJhz2vG68bLEqctE3hp/9Jl1F9xVUXnjhFLliy7bBmB3jzdVKjya1HHXwD78pi5phIvO/MLKzApCzRLU5qxkLicrSkpfw5Ob2IF6FrhmCG5bUEKka1qQrRtIJgYOH6qbCIlG9BLU1ol3FJ/p/HvljMWBW+U36gsbbHgm3yq6re9qE2wixREhhrGtgfYqBAtaGMGstOQvMh8CtoMToSG1JsCM/S3s4OiP02KyllG0JZ86ZpLznDBsLcGdHuI2mhtca9ewX+vCaUW4StI9+G4jtYg/7qXajvrhilbhwaw7/pFntF8Q8L/mIF2iNbLHGzXp3WL3qbR/EJ5x4SewUVUyqwbfgPoAL6XSFoUEDUrvcbtuuHA/oJVI//hroDMP5k/FP94X0xfOe83bNan7lhviGMERUrWh+we8LIPoV6KLxhpKl2Yr7QgLpPYMLlqXV0O/2PYvVr8itnfzkIt4d5Jo+b1esgd/GL2Ae5GaVx8ZFxL3bu+DYZRozJv2OyFwhtvzIWXJYtmkf0+hd8sod3sLHoBDQz4qZkVFtKcDiKSFfq1cSpsGE3mZyV5sRgkHNZfTC/AV+UE7vYpsjgq1ESZWusCkZx9T02eZvIpel4jxfFE0KmDRb+nNJ0e/EvpIqiOoHlicpXy8ps5qXVmFKKJQOrJFW/xNGJNOG8/vS0PDmXy8OoTyvN30JjxmdA/2uN4HCohnKimeJ4ReXmOM6Z7iGOduSTRLFx/RjgnAAWpdrmcnode0okDI/VifbVVNE8F/LXcEiuuH6rvj3b4wvFyUKzKTGU378wl0XPzVI6RXiIwQQyekBY5gQq8zQpsbcwnOYC4vl/+rkQyCdReVX+u4dNf6zUM8o/+e4ovFSyxEdvJI2d7zUAjW+LeuoB0SCA5GfLp6kcs9OV1bxjGlC3lb1Vq3s3sjFnWN3fur9th8f0h7TKYdkKN1oara+S9O0xRQmoEdtORhuyyLlKV+BWz+rU6THuBWIHKYDgc+epYvRBUHSwuPju4KC1vk+cNYP9+CTCD94vdz9N3sg/xyJwEzmWehX2OOKV2Bh2sTliffVMN7fWDCQnO/keTwv97gRk/r0HCxqIenv/Jwo48ajvTQvZeOnCL+oQ3J/I7DbGjf2kTFeOLne3WR4bvrLrc4/Lta6d4z895YGQ2jZx1jyWgznHcrqCPmV6XWY/9su3DmLfEbmk2dgI4GCrk6f//uZzsgU87Vb1U10Y+CUvXiTX9oROzk/CwBeL/WtlfNVCFP5FPLiiavEIlopdWeHjIdlQ5lBM8DoS+6unHOPAbEghEq/9QTZ6cIZr2svKeGNTurGoXaT733/Kg2HtEYiZ7B8OXd7NQhegYE0yKzdaTc2J3UngTGKoLCsA1GS5zA/PknjxIogZI/O3r2/o7EIAF+l9nGkuKwYYkFTHYRpe3EqzqWjxsFNtN7T0VZgdyMYtlQ3vMf3tpWE65pjaPTwUcpBrnP1psP8WF1VcmJLGxN0u3LcxOUU2LUe9kzprUgZzoWfVo80ELuq4s7GmyXiwlBHRL51n5PipdiYF+C1DnEegZbAl2s664FddwRXXYl/z+XbIyc7UvKzlm8Go8IqpLCa39VnsBjzBNiueXso251aCWw8SRwa4TcLEeJRm2e8feMdaXqJab3KtMm96ZGOx3LYnPP+bLnO1knGa6ZuxOipmE13BR0DvqVLrZQgXHvVnDMAjN6I8RJTbkMUvqvHO+wpm7j3xaxZLVnk76bB+78xoGa7FDvU9XlXbTn9igMSnSiuSItuBgGCaZ3st3hzOk14FP0GYGyYQO1SbT4nPz4YQ6VtSgDEAqrFxTOEQUhEtljB8IHxqhmoQSZOnXHtysoOoL4ulRL2ipjI3wFPhY8aFkMF2AEDfSpkGDy8fDpMNAxtodZAVEtTBsOxKc1NsoXx20Zq1iN5bjw8op+00YjcQTzwTtrQ3jSunTWrFb4AI7bA8leqOWlxKBOqT4e7SGgrapKUcb6WtR1zO3+YuAngWhDs+3uHfHEmGmxXpo/0l+9hJnPaAzo4qtV+nSwX0YwfSFnioq/0TxYhA33lQKnFDKDazxLpOzS9s2GFvJcar/7caM2pRaKUhpnDlZRNEoyB8Ki4TTVM5INpa2VW1x0mz8vr/RXep6DEPNtn3LzyuV38LVYW05y/oUkXt6BiwUVblaJ1fNN26Jd3q4NZpiDRLvHMXZg3iPBA1zkn1bLMumGuDzCKYAwVkoj5tiRiUD/UvKBmsgtCqyTYvnK5zlSJoq7pId7qmcaeFYhRVymjmT0bqLcl8ufWIkqvJljse6E7gSbH+QwIo6d5xCdxkTvicw66oq9CMQ1nIepyAEWa8mi7O64aD43CUhZ5a5AOWW+/4OfZVYfw2DsB0bQIWvLg2MNuOkHFiQpy8lCyQFJb1vjNtBvvoPTeWJEmbdt5hKeO5vMaHJIU4oPin/hNO7FJAi4HMkhugYy5ZTNmKetBeKrtkm/bJ+J/f4oYX7nD2cce+DfCc1Y8Rk6hBk4mcYshCi0XFmcrsJNPkTjXY8341244cGOv82K67Gw+BwDWYbZDOKGBFiZkdZ2mswtqUh0L0noke83/h/+2b71jnxgng5dzV5xUbLgdhWj27/7KiH/kKmF6ECh+9iBi80XZhueuLtRs7SWaevwLKHWKyHHeqRZ3FT9B1dZHT6RDSGGdfY4R9+Biy02G+yRmt1hfmixawAcAgHg+ecAmUzhiS0ETTsdwLwBKQiDjgzBVEYrgdIV2RVBd8Kf6/F/cscXj3ED8XmNE9pbC4w1F3ehOPta1ycmFmQ9Fbq4SrIR0iQ47OE2vRq8fxqpV958U8sDzN2iusjzVm5grd19yDw8w1X7//cc9/WIxHyPPNBvmBoySVHwJ/xcMNid+ePA8RtBoQxrCJhMXQNZplRuhhT1oWQU5joZEctOzlZ0pbPCD+TPbH55TO2OezkQu7bL8sCuZmLmniELoq7+3zgOBZ2IhgneWTtWOe1b023UGWjvfUG+nF+K3fUT3juc0hWqSbSRBqywi2NH71LSzI7j4cvAtNKbeJtZk1Y6bguyQupufC7C3bfmgLpmWa3iuLaCCY8KHQ4XDq2kXtwyOsegDfD5m7M/YjDL25alLkd7vyiyVASyo02j/KQibjPGv6Ybdk83hKA9lW5E9Y0s/FGIRcT8/I15gaK7ZyEZeYGgVrPTZXIPUWNl5m0zZnKEjZ5Nlck/ZyvWIDwuBKGstxJs3F5k7jAMzwCxXXrLdIDOlAeMJRiA7EIuXoL5pYj4npPUxOdlV5Eo/oEmBJPSTnVC4btoUJZW8W0KFh5TIHorIYCVCFZt1ZDOMes2wh6SFJFcgE1/9nRNfRAA8IIyFWPVwuG22z0JkT/WC2ahavCo3Xa46qzfD/y0+eBXyIu6o/767X3A1zK4bW7ENdlkvxIpSqRwXeX5DWAj3BrStS6yFKt+WfaNii+rbvCf7OWDR0fuWiR1TyFjHsqjt/rXalm0ITXxG18p9ZNC8bBa226FfCUm23E+LYYAj6WLoSXOpmFzTQoE/UVCc4WWHxO1UV4F7b0Zn+18/lCGQNhJozj6Bra5N7dBE3/LeVAJsXJnRSpiF9pCepZ1s26EkQOEFIYs5MZUz8KhEtfAN/EChPrMMri0s+gOYb/y+fFZKD0FTYgGNt4/LE0jkRNbkBA3wI3DKOfMIB3hGtRzVX2uG0fo1BetQhASH45mMxsKyBE41ni8cAsdsDEn5m5Vn0gf2x9nxADoA/epvMwR6McQ4SNIkpO02E5AFRACovi1Ip1qKk9yec43a/YmXr3mOPErVJK+6u9iXwe7JGkzM7ucF8ZBV9jA3mkOWtzW03FM72X/1sWAAJimBzGrJkQJRrEZxUSQgIeTRdtN3XcV73E2AAAAAA=","mascotte":"data:image/webp;base64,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","cajou":"data:image/webp;base64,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","karite":"data:image/webp;base64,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","cacao":"data:image/webp;base64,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","cafe":"data:image/webp;base64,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","miel":"data:image/webp;base64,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","ananas":"data:image/webp;base64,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","moringa":"data:image/webp;base64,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","baobab":"data:image/webp;base64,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","hibiscus":"data:image/webp;base64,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","wax":"data:image/webp;base64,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","panier":"data:image/webp;base64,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","dattes":"data:image/webp;base64,UklGRswFAABXRUJQVlA4IMAFAADQLgCdASqXALgAPr1Wo0ynJLooKnNK80AXiWMAz1yvDoJyooXrYwcM+sU3QbZI82aJINFFm3ImUjUDHhIdIGCJMQ9BdCXLyWoneTJFe53y+LPG9kEDpfjojlX7S1AeBXkyqRBxt6JJqKEDTnFt34eEAMLyCS0oh6YNgW9Qlm5+tzLiBHuFFwDY0qR4hdebgo8gnSCX9ymspf082Ct30EtmIgRaGt63OESdf4Mo9hn3cfcwDv89a43bl6nbvmIrm+NzAcrI21oFJG5xlNK5WffJD7TlT/lxm5/dJuj+JhGd50ZD9+s3qpmbY8MTCaIUw5FaqHowvaSKVrCo2hfLxPNsryMlLOBAafZ0ykicgul67+q61HLJoK6aab5thX4teqTDodICp/zfIXUoXEHxj/Oiz2ebqzaUN1L1BNPN74pcshyqucdTxz5qQlJrEdjdU6xgVe+kXDsk/oEXevDXbuar1660Is34aX4eAwbu791GES3sXcOKAnYSqW1XQQ44QAD+8glOAOL3EMtxjQD20lz1e48FbRt8fCgOmH1MKR+7IN3OxGBbZV71H2GcQeintqsQ5YVjV9o1wfQdBOEXoeS6Rgnf4VeuvPmrmYvmfBelCOiCEbo5hHSadRj1jV/M3zsTxS0rtWkC+YhtGrzVVyzUNUPnnJUyyxig3KHENp2AfzRJWqvbIlrQmg0OZ53cqTwVQ/unGCl9XJW9U0AHWP7x/iVHpVB8cAsOaj5I0twWLAoGqAm93NwN1LDwmSxjM7Y8VttF3kwkhCNSsomkSL4J/TgCpB8DBTPv8lovlp5u3lDvvyQ/ILM2jxYNpOgulSb3FTWcEW7LinPRH3k/uFIjEWDULzag2tPCSwX+3lyeXMyPo8a+l/+MFylAiPvIlZDRUQ1TAsJJsq8mEtAif5xZLIMWo4pdsNO4JQNa+1ufEbLdAFkd30ZeAvfFk9EIhYbHAAVrVk+gAKr5yrZxmOQ26IyM1PGSc2EntsKwPTG1oTTRTr3aBDqMWWOZXosZrZIwY6dG1o+87QMqBSpCo9BsV15cRIxaMxKrkqbGY4qb4SXVtCdMUdw+MvcIkj3prfKcZtNJA2yXs9S1fYb3b1A0ib4ib8ZAcKb8RLe8sx2jA3z6VRqxE6MBR2Q3OhJrOeayfYIrjST6vI8rySjct61T++z0x304cI9wPxRQfE1CKIQo5b4+W1Kwn5TK9snggUNxXDXgDdgSUrrJlrzy7bZ9ce8AScE8WDoDF2uEZX49qHmvqyBgWR9aldSx9XyJRbF2FhmyetQWXVfZWMp2vi7u4kcQRgEs2xP8kAjErgB0fZefH0Rk66FMuOKZcA4uR4JypMyxDujiIbauBcl18DTLy5xjPG+M1SqsBHLsf36mWUVPtrmQGEt0F8FuI0YG505IQ5vTL5tbL1/hQIhc4NhsQz5UjEn0qPNhoRl3Jqo2i8ztaKmnShDUhg6UIYjMPN19eD7za6y1KV1gGs++0QKx7mT8rePD0RrKI+yTsOmnORjDovor0ytGFGOc6aklvrxAkFLD1PKtZ/Ae0Um63utJ/uDF9SVACKcdRalFjrDJ8RIqHIbvHKvJXnto6swHAToE8G/J6RJM1d339UXIJtGM1hATWhEYG1KKHeJ1JDGh6t4CHhKpHtV8/FN+fFpXIjYezwHGr/tYVSoHDh7OqvHc7ow78ZYzMw8+IJPc1mKAQBW+smMt0TQi65ulMQLgBE/hk/yLaea6DYzKHaC/mOe4QgYEwpZXeqO7aLxhP7nghAe9N4vyzyEKm+X7p3kHzqtMYmRt4Z4r3lNbQrdxLwvA9G/KVbkf2uRcX1tqKfa1X5GkEQCEBmROvHsflxYnp9ygwqq78x/N7ESbzAiTg2EYRnLp7ZQ1OyEF2BJsTiLCBAcBKCiMDhza+TAUS9MWuCHW8rWzu/bf7XibvoIJQffrBGO74tI1QDiqi4uhKxQgAA==","benin":"data:image/webp;base64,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","cacao-pays":"data:image/webp;base64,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","senegal":"data:image/webp;base64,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","kenya":"data:image/webp;base64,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"};
  function publicPhoto(key,alt){
    var url=publicAssetUrl[key];
    return url?'<img loading="lazy" decoding="async" src="'+esc(url)+'" alt="'+esc(alt||"")+'">':'<img loading="lazy" src="./logo.svg?v=2" alt="">';
  }
  function publicAssetKey(p){
    if(searchKey(p.name).includes("mangue"))return "mango";
    var a=publicImageLabels.find(function(v){return searchKey(p.name).includes(searchKey(v.name).split(" ")[0]);});
    return a?a.key:"hero";
  }
  function publicCover(p){return p.id&&p.original_path?media(p):publicPhoto(p.key||publicAssetKey(p),"");}
  function publicMode(){
    var role=roleMode(state.context.market);
    return inCustomerPreview()||(!["partner_approved","partner_waiting","shareholder_pending"].includes(role)&&!isAdmin());
  }
  function marketPref(key,fallback){try{return localStorage.getItem(key)||fallback;}catch(_){return fallback;}}
  function publicLang(){return marketPref("af_market_lang","fr")==="en"?"en":"fr";}
  function publicTheme(){return marketPref("af_market_theme","light")==="dark"?"dark":"light";}
  function mt(fr,en){return publicLang()==="en"?en:fr;}
  function publicCategory(p){
    var c=String(p.category||"");
    return publicCategories.find(function(k){return searchKey(c).includes(searchKey(k[0]));})?.[0]||c;
  }
  function publicCategoryLabel(c){return mt(c,publicCategories.find(function(k){return k[0]===c;})?.[1]||c);}
  function publicListed(p){return !!(p&&p.id)&&!isAnnouncement(p)&&p.is_active===true&&searchKey(p.name)!=="annonce"&&searchKey(p.category)!=="bienvenue";}
  function publicCanBuy(p){return !!(p.id&&publicListed(p)&&p.is_in_stock===true&&hasUnitPrice(p));}
  function publicName(p){return mt(p.name,p.english||p.name);}
  function publicPrice(p){return p.id&&hasUnitPrice(p)?formatPrice(p.price,p.currency):mt("Sur demande","On request");}
  function publicMark(p){
    if(!p.id||!["made","verified"].includes(p.afriflow_badge))return "";
    var made=p.afriflow_badge==="made",label=made?mt("Fabriqué par AfriFlow","Made by AfriFlow"):mt("Validé par AfriFlow","Verified by AfriFlow");
    return '<span class="afm-made-badge" data-kind="'+(made?"made":"verified")+'"><img src="./logo.svg?v=2" width="16" height="16" alt=""><span>'+label+'</span></span>';
  }
  function publicKey(p){return ' data-market-detail="'+esc(p.id)+'"';}
  function publicImgSlot(p){
    return p.id&&p.original_path?' data-market-image="'+esc(p.id)+'" data-alt="'+esc(p.name)+'"':'';
  }
  function publicOffers(rows){return rows.filter(publicListed);}
  function publicServices(p){
    var label=mt("Délai à confirmer","Delivery time to confirm");
    return '<div class="afm-card-service" data-pub-cues><small class="afm-card-delivery">'+icon("bag")+'<span>'+label+'</span></small><small class="afm-card-return">'+icon("back")+'<span>'+mt("Retours : à vérifier","Returns: check terms")+'</span></small></div>';
  }
  function publicCard(p){
    var buy=publicCanBuy(p);
    return '<article class="afm-card'+(buy?"":" afm-pub-request")+'"><div class="afm-img af-media"'+publicImgSlot(p)+'>'+publicCover(p)+(p.id?favoriteButton(p):"")+'</div>'+
      '<h3>'+esc(publicName(p))+'</h3><div class="afm-price">'+esc(publicPrice(p))+publicMark(p)+'</div>'+
      '<p class="afm-origin">'+esc(p.origin_country||publicCategoryLabel(publicCategory(p)))+'</p>'+
      '<p class="afm-ship">'+(p.id&&p.minimum_order_quantity?'Min. '+esc(p.minimum_order_quantity)+' '+mt("unité(s)","unit(s)"):buy?"":mt("Sur demande","On request"))+'</p>'+publicServices(p)+
      '<button type="button" class="afm-open-offer afm-add"'+publicKey(p)+'>'+ mt("Ajouter au panier","Add to cart")+'</button></article>';
  }
  function publicCategoriesHtml(){
    return '<nav class="afm-cats" id="afMarketCategories" aria-label="'+mt("Catégories","Categories")+'">'+
      [["","All products","hero"]].concat(publicCategories).map(function(k){
        var label=k[0]?mt(k[0],k[1]):mt("Tout le marché","All products");
        return '<button type="button" class="afm-cat'+(state.category===k[0]?' afm-cat-on':'')+'" data-market-category="'+esc(k[0])+'" aria-pressed="'+(state.category===k[0])+'"><span class="afm-cat-thumb">'+publicPhoto(k[2])+'</span><span class="afm-cat-label">'+esc(label)+'</span></button>';
      }).join("")+'</nav>';
  }
  function publicIntro(){
    return '<div class="afm-market-band"><section class="afm-market-intro"><div><h1>'+mt("Du territoire africain vers le monde","From Africa to the world")+'</h1></div>'+
      '<div class="afm-intro-actions"><nav class="afm-social-links" aria-label="'+mt("Réseaux sociaux AfriFlow","AfriFlow social media")+'"><a href="https://www.facebook.com/profile.php?id=61597298624718" target="_blank" rel="noopener noreferrer" aria-label="AfriFlow sur Facebook" title="Facebook"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M22 12a10 10 0 1 0-11.56 9.88v-6.99H7.9V12h2.54V9.8c0-2.51 1.49-3.9 3.78-3.9 1.1 0 2.24.2 2.24.2v2.47H15.2c-1.25 0-1.64.78-1.64 1.58V12h2.79l-.45 2.89h-2.34v6.99A10 10 0 0 0 22 12Z"/></svg></a><a href="https://www.linkedin.com/company/afriflow/" target="_blank" rel="noopener noreferrer" aria-label="AfriFlow sur LinkedIn" title="LinkedIn"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M5.2 7.6a2 2 0 1 1 0-4 2 2 0 0 1 0 4ZM3.55 9h3.3v11.4h-3.3V9Zm5.55 0h3.16v1.56h.05A3.47 3.47 0 0 1 15.43 8.8c3.34 0 3.97 2.2 3.97 5.06v6.54h-3.3v-5.8c0-1.38-.03-3.16-1.93-3.16-1.94 0-2.24 1.51-2.24 3.06v5.9H9.1V9Z"/></svg></a></nav><div class="afm-theme-control afm-theme-icons" role="group" aria-label="'+mt("Thème","Theme")+'"><button type="button" data-afm-theme="light" aria-pressed="'+(publicTheme()==="light")+'" aria-label="'+mt("Clair","Light")+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2m0 15v2M2.5 12h2m15 0h2M5.28 5.28l1.42 1.42m10.6 10.6 1.42 1.42M18.72 5.28l-1.42 1.42M6.7 17.3l-1.42 1.42"/></svg></button><button type="button" data-afm-theme="dark" aria-pressed="'+(publicTheme()==="dark")+'" aria-label="'+mt("Sombre","Dark")+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true"><path d="M20.2 15.15A8.8 8.8 0 0 1 8.85 3.8 8.9 8.9 0 1 0 20.2 15.15Z"/></svg></button></div><button type="button" class="afm-quote-trigger" data-pub-quote>'+mt("Demander un devis","Request a quote")+'</button></div></section>'+publicCategoriesHtml()+'</div>';
  }
  function publicHeader(){
    var legacy=top(), currency=legacy.match(/<label class="af-currency"[\s\S]*?<\/label>/)?.[0]||"";
    return '<header class="afm-head af-market-top"><a class="afm-logo" href="#" id="afMarketHome"><img src="./logo.svg?v=2" width="56" height="56" alt=""><div><strong>AfriFlow</strong><span>Marketplace</span></div></a>'+
      '<form class="afm-searchform" id="afMarketSearch" role="search"><input class="afm-search" id="afMarketSearchInput" value="'+esc(state.term)+'" type="search" aria-label="'+mt("Recherche","Search")+'" placeholder="'+mt("Produit, catégorie ou pays","Product, category, or country")+'"><button type="submit">'+icon("search")+'<span>'+mt("Rechercher","Search")+'</span></button></form>'+
      '<div class="afm-head-actions">'+currency+'<div class="afm-languages" role="group" aria-label="'+mt("Langue","Language")+'"><button type="button" data-pub-lang="fr" aria-pressed="'+(publicLang()==="fr")+'">FR</button><button type="button" data-pub-lang="en" aria-pressed="'+(publicLang()==="en")+'">EN</button></div>'+
      '<button type="button" class="afm-cart" id="afMarketCart">'+icon("bag")+'<span>'+mt("Panier","Cart")+'</span> <b class="afm-count">'+cartCount()+'</b></button></div></header>'+
      '<aside class="afm-welcome afm-welcome-strip">'+publicPhoto("mascotte")+'<div><h2 class="afm-welcome-word">'+mt("Bienvenue","Welcome")+'</h2><p>'+mt("Bienvenue sur la Marketplace, où que vous soyez.","Welcome to the marketplace, wherever you are.")+'</p></div>'+
      '<div class="afm-pub-account"><button type="button" class="afm-quote-trigger" data-market-favorites aria-pressed="'+!!state.favoriteOnly+'">'+icon("heart")+'<span data-favorite-count>'+mt("Favoris","Favourites")+' ('+state.favorites.length+')</span></button>'+
      (state.context.kind==="public"?'<button type="button" class="afm-quote-trigger" id="afMarketSignIn">'+mt("Se connecter","Sign in")+'</button>':'<button type="button" class="afm-quote-trigger" id="afMarketAccount">'+mt("Mon compte","My account")+'</button><button type="button" class="afm-quote-trigger" id="afMarketSignOut">'+mt("Déconnexion","Sign out")+'</button>')+
      (window.afriMarketSession?.access_mode==="shareholder_approved"?'<button type="button" class="afm-quote-trigger" id="afMarketBack">'+mt("Mon espace","My workspace")+'</button>':'')+marketInstallButton("afm-quote-trigger")+'</div></aside>';
  }
  function publicBoard(items,fr,en){
    return '<div class="afm-mini-board"><strong class="afm-mini-heading">'+mt(fr,en)+'</strong>'+items.slice(0,4).map(function(p){
      return '<button type="button" class="afm-mini-tile"'+publicKey(p)+'><span class="afm-mini-picture af-media"'+publicImgSlot(p)+'>'+publicCover(p)+'</span><span class="afm-mini-name">'+esc(publicName(p))+'</span><span class="afm-mini-price">'+esc(publicPrice(p))+'</span></button>';
    }).join("")+'</div>';
  }
  function publicEditorial(){
    var items=publicOffers(state.products), byKey=new Map();
    items.forEach(function(p){var key=publicAssetKey(p);if(!byKey.has(key))byKey.set(key,p);});
    function pick(keys){return keys.map(function(key){return byKey.get(key);}).filter(Boolean);}
    function board(keys,fr,en){var group=pick(keys);return group.length?publicBoard(group,fr,en):"";}
    function card(key){var p=byKey.get(key);return p?publicCard(p):"";}
    function story(key,title,copy){
      var p=byKey.get(key);
      return p?'<button type="button" class="afm-story-card"'+publicKey(p)+'><span class="af-media"'+publicImgSlot(p)+'>'+publicCover(p)+'</span><span class="afm-story-copy"><strong>'+esc(title)+'</strong><span>'+esc(copy)+'</span><span class="afm-story-link">'+mt("Voir la fiche","View product")+'</span></span></button>':"";
    }
    var feature=items.find(publicCanBuy)||byKey.get("cajou")||items[0];
    if(!feature)return "";
    var discoveries=pick(["hibiscus","cacao"]).filter(function(p){return p!==feature;}).map(function(p){
      var hibiscus=publicAssetKey(p)==="hibiscus";
      return '<button class="afm-mix-discovery" type="button"'+publicKey(p)+'><span class="af-media"'+publicImgSlot(p)+'>'+publicCover(p)+'</span>'+
        '<span class="afm-mix-card-copy"><small>'+ (hibiscus?mt("SÉLECTION · INFUSIONS","SELECTION · INFUSIONS"):mt("SÉLECTION · ÉPICERIE","SELECTION · PANTRY"))+'</small><strong>'+
        (hibiscus?mt("Découvrir le bissap","Discover hibiscus"):mt("Sur la route du cacao","Follow the cocoa trail"))+'</strong><span>'+esc(publicName(p))+'</span></span></button>';
    }).join("");
    return '<section class="afm-market-mix" aria-labelledby="afm-public-mix"><div class="afm-mix-heading"><div class="afm-mix-heading-copy"><p class="afm-mix-kicker">'+mt("ACHETER & DÉCOUVRIR","SHOP & EXPLORE")+'</p><h3 id="afm-public-mix">'+mt("Le marché en sélection","The market edit")+'</h3><p>'+mt("Des offres et des savoir-faire à découvrir.","Offers and craftsmanship to explore.")+'</p></div></div>'+
      '<div class="afm-mix-grid"><article class="afm-mix-offer"><div class="af-media"'+publicImgSlot(feature)+'>'+publicCover(feature)+'</div><div class="afm-mix-offer-copy"><h4>'+esc(publicName(feature))+'</h4><strong class="afm-mix-price">'+esc(publicPrice(feature))+'</strong><span class="afm-mix-caption">'+esc(feature.origin_country||"")+'</span><button type="button" class="afm-mix-go"'+publicKey(feature)+'>'+mt("Voir l’offre","View the offer")+'</button></div></article>'+discoveries+'</div></section>'+
      '<section class="afm-editorial-select afm-selection-revealed"><div class="afm-selection-lead"><div><p class="afm-selection-kicker">'+mt("À DÉCOUVRIR","DISCOVER AFRIFLOW")+'</p><h3>'+mt("Les sélections AfriFlow","AfriFlow selections")+'</h3><p>'+mt("Parcours les saveurs et les savoir-faire. Sélectionne une mini-carte pour ouvrir sa fiche.","Explore by flavour or craft. Select any mini-card to open the full offer.")+'</p></div>'+
      '<button type="button" class="afm-selection-feature"'+publicKey(feature)+'><span class="af-media"'+publicImgSlot(feature)+'>'+publicCover(feature)+'</span><span><small>'+mt("OFFRE MISE EN AVANT","FEATURED OFFER")+'</small><strong>'+esc(publicName(feature))+'</strong><span class="afm-selection-feature-price">'+esc(publicPrice(feature))+'</span></span></button></div><div class="afm-editorial-rhythm">'+
      card("cacao")+board(["cajou","karite","cafe","ananas"],"Saveurs et ingrédients","Flavours and ingredients")+
      board(["karite","moringa","wax","panier"],"Matières et savoir-faire","Materials and craftsmanship")+
      board(["cafe","baobab","hibiscus","wax"],"À découvrir","Discover more")+
      story("wax",mt("Le wax, côté textile","Explore wax-print fabric"),mt("Un imprimé à découvrir en détail.","Take a closer look at a wax-print design."))+
      board(["cafe","hibiscus","baobab","moringa"],"Boissons et infusions","Drinks and infusions")+card("panier")+
      board(["karite","cacao","ananas","wax"],"Produits et savoir-faire","Products and craftsmanship")+
      story("cacao",mt("Le cacao du Ghana","Cocoa from Ghana"),mt("Retrouve son origine et sa fiche produit.","See the product’s origin and details."))+
      board(["cajou","cacao","miel","baobab"],"La sélection épicerie","Pantry selection")+'</div></section>';
  }
  function publicFooter(){
    return '<section class="afm-regards"><h3>'+mt("Regards d’Afrique · Les richesses de nos pays","Across Africa · Our countries")+'</h3><div class="afm-regards-grid">'+
      [["benin","Bénin · Patrimoine","Voodoo_Temple_(Ouidah,_Benin).jpg"],["cacao-pays","Côte d’Ivoire · Cacao","Cacao_fruit_in_C%C3%B4te_d%27Ivoire_(6).JPG"],["senegal","Sénégal · Île de Gorée","Island_of_Gor%C3%A9e,_Senegal.jpg"],["kenya","Kenya · Thé","Tea_Plantations_Kenya.jpg"]].map(function(a){return '<figure>'+publicPhoto(a[0],a[1])+'<figcaption><a href="https://commons.wikimedia.org/wiki/File:'+a[2]+'" target="_blank" rel="noopener noreferrer">'+a[1]+'</a></figcaption></figure>';}).join("")+
      '</div></section><section class="afm-steps"><h3>'+mt("Commander, c’est simple","How to order")+'</h3><ol><li>'+mt("Choisissez vos produits","Choose products")+'</li><li>'+mt("Demandez confirmation du total et de la livraison","Confirm your total and shipping")+'</li><li>'+mt("Recevez et vérifiez","Receive and check")+'</li></ol></section>'+
      '<section class="afm-trust"><h3>'+mt("Acheter en confiance","Buy with confidence")+'</h3><p>'+mt("AfriFlow confirme les frais, le délai et les conditions de retour avant votre commande. Aucun paiement par carte ou Mobile Money n’est activé dans cette vitrine.","AfriFlow confirms shipping costs, dates and return terms before your order. Online card and mobile payments are not enabled in this storefront.")+'</p></section>'+
      '<footer class="afm-foot"><strong>AfriFlow Marketplace</strong><p>'+mt("Du territoire africain vers le monde.","From Africa to the world.")+'</p><a href="mailto:afriflow.info@gmail.com">Contact AfriFlow</a></footer>';
  }
  var mobileStoreView="home";
  var mobileStoreMedia=window.matchMedia("(max-width: 700px)");
  var mobileStoreTabs=[["home","Accueil","Home","home"],["categories","Catégories","Categories","grid"],["cart","Panier","Cart","bag"],["favorites","Favoris","Favourites","heart"],["account","Compte","Account","user"]];
  function mobileStoreDock(){
    return '<nav class="afm-customer-dock'+(publicTheme()==='dark'?' afm-night':'')+'" aria-label="'+mt("Navigation Marketplace","Marketplace navigation")+'">'+mobileStoreTabs.map(function(item){
      return '<button type="button" data-mobile-store="'+item[0]+'"'+(mobileStoreView===item[0]?' aria-current="page"':'')+'>'+icon(item[3])+'<span>'+mt(item[1],item[2])+'</span></button>';
    }).join("")+'</nav>';
  }
  function mobileStoreLink(view,fr,en,glyph){
    return '<button type="button" class="afm-mobile-jump" data-mobile-store="'+view+'">'+icon(glyph)+'<span>'+mt(fr,en)+'</span></button>';
  }
  function mobileStoreGroup(title,content){
    return '<section class="afm-mobile-group"><h3>'+title+'</h3>'+content+'</section>';
  }
  function mobileStoreDiscover(items){
    return items.length?mobileStoreGroup(mt("À découvrir","Discover more"),'<div class="afm-mobile-discover">'+items.slice(0,4).map(function(item){
      return '<button type="button"'+publicKey(item)+'><span class="af-media"'+publicImgSlot(item)+'>'+publicCover(item)+'</span><span>'+esc(publicName(item))+'</span></button>';
    }).join("")+'</div>'):"";
  }
  function mobileStorePanel(){
    var tab=mobileStoreTabs.find(function(item){return item[0]===mobileStoreView;}), items=publicOffers(state.products);
    if(!tab||tab[0]==="home")return "";
    var body="",intro="";
    if(tab[0]==="categories"){
      intro=mt("Trouve une offre par univers.","Find offers by category.");
      var links='<div class="afm-mobile-jumps">'+mobileStoreLink("home","Toutes les offres","All offers","grid")+mobileStoreLink("favorites","Mes favoris","My favourites","heart")+'</div>';
      body=mobileStoreGroup(mt("Vos raccourcis","Quick links"),links)+mobileStoreGroup(mt("Parcourir par catégorie","Browse by category"),'<div class="afm-mobile-directory">'+[["","All products","hero"]].concat(publicCategories).map(function(cat){
        var label=cat[0]?mt(cat[0],cat[1]):mt("Tout le marché","All products");
        return '<button type="button" data-mobile-category="'+esc(cat[0])+'">'+publicPhoto(cat[2])+'<span>'+esc(label)+'</span>'+icon("down")+'</button>';
      }).join("")+'</div>');
    }else if(tab[0]==="cart"){
      intro=mt("Retrouve tes articles et les conditions de commande.","Review your items and order details.");
      var rows=state.cart.filter(function(row){return items.some(function(item){return item.id===row.id&&publicCanBuy(item);});});
      if(!rows.length)body=mobileStoreGroup(mt("Mes articles","My items"),'<div class="afm-mobile-empty">'+icon("bag")+'<h4>'+mt("Ton panier est vide","Your cart is empty")+'</h4><button type="button" class="afm-add" data-mobile-store="home">'+mt("Découvrir les offres","Browse offers")+'</button></div>')+mobileStoreDiscover(items);
      else {
        var subtotal=rows.reduce(function(total,row){return total+convertedPrice(row.price,row.currency)*row.quantity;},0);
        var count=rows.reduce(function(n,row){return n+Number(row.quantity||0);},0);
        body='<section class="afm-mobile-cart-summary"><h3>'+mt("Récapitulatif","Order summary")+'</h3><div><span>'+mt("Sous-total indicatif","Estimated subtotal")+'</span><b>'+esc(formatPrice(subtotal,currentCurrency()))+'</b></div><p>'+mt("Frais et délai de livraison à confirmer avant toute commande.","Shipping costs and timing must be confirmed before ordering.")+'</p><button type="button" class="afm-add" id="afMarketCart">'+mt("Ouvrir les options du panier","Open cart options")+'</button></section>'+
        mobileStoreGroup(mt("Mes articles","My items")+' ('+count+')','<div class="afm-mobile-cart-rows">'+rows.map(function(row){
          var item=items.find(function(p){return p.id===row.id;});
          return '<article><div class="af-media"'+publicImgSlot(item)+'>'+publicCover(item)+'</div><div><button type="button" class="afm-mobile-item-title"'+publicKey(item)+'>'+esc(publicName(item))+'</button><p><strong>'+esc(publicPrice(item))+'</strong></p><p>'+mt("Quantité : ","Quantity: ")+esc(row.quantity)+'</p><button type="button" class="afm-quote-trigger" data-mobile-remove="'+esc(item.id)+'">'+mt("Retirer","Remove")+'</button></div></article>';
        }).join("")+'</div>');
      }
    }else if(tab[0]==="favorites"){
      intro=mt("Retrouve les produits que tu as mis de côté.","Find the products you saved.");
      var saved=items.filter(function(p){return state.favorites.indexOf(p.id)!==-1;});
      body=mobileStoreGroup(mt("Mes produits enregistrés","Saved products")+' ('+saved.length+')',saved.length?'<div class="afm-grid">'+saved.map(publicCard).join("")+'</div>':'<div class="afm-mobile-empty">'+icon("heart")+'<h4>'+mt("Pas encore de favoris","No favourites yet")+'</h4><p>'+mt("Touche le cœur d’une fiche pour la retrouver ici.","Tap the heart on a product to save it here.")+'</p></div>')+(saved.length?"":mobileStoreDiscover(items));
    }else{
      var guest=state.context.kind==="public";
      intro=mt("Ton espace client AfriFlow","Your AfriFlow account");
      body=mobileStoreGroup(mt("Mon profil","My profile"),'<div class="afm-mobile-account-card">'+icon("user")+'<p>'+(guest?mt("Connecte-toi pour accéder à ton profil.","Sign in to access your profile."):mt("Accède aux informations de ton profil.","Access your profile information."))+'</p>'+(guest?'<button type="button" id="afMarketSignIn" class="afm-add">'+mt("Se connecter","Sign in")+'</button>':'<button type="button" id="afMarketAccount" class="afm-add">'+mt("Mon profil","My profile")+'</button><button type="button" id="afMarketSignOut" class="afm-quote-trigger">'+mt("Déconnexion","Sign out")+'</button>')+'</div>')+
      mobileStoreGroup(mt("Retrouver mes achats","Shopping shortcuts"),'<div class="afm-mobile-jumps">'+mobileStoreLink("cart","Mon panier","My cart","bag")+mobileStoreLink("favorites","Mes favoris","My favourites","heart")+mobileStoreLink("categories","Catégories","Categories","grid")+'</div>')+
      mobileStoreGroup(mt("Aide et contact","Help and contact"),'<div class="afm-mobile-account-links"><a href="mailto:afriflow.info@gmail.com">'+mt("Contacter AfriFlow","Contact AfriFlow")+'</a></div>');
    }
    return '<main class="afm-customer-panel afm-customer-panel-'+tab[0]+'" aria-labelledby="afMobileStoreTitle"><header><div><h2 id="afMobileStoreTitle" tabindex="-1">'+mt(tab[1],tab[2])+'</h2><p>'+intro+'</p></div><button type="button" class="afm-customer-close" data-mobile-store="home" aria-label="'+mt("Fermer","Close")+'">×</button></header>'+body+'</main>';
  }
  function openMobileStore(view,category){
    if(!mobileStoreMedia.matches||!mobileStoreTabs.some(function(t){return t[0]===view;}))return;
    if(view==="home"){
      state.favoriteOnly=false;state.term="";clearCatalogFilters();state.category=category||"";
    }
    mobileStoreView=view;render();scheduleImages();
    window.scrollTo(0,0);
    if(category)el("afProductsTop")?.scrollIntoView({block:"start"});
    else if(view==="home")document.querySelector('.afm-customer-dock [data-mobile-store="home"]')?.focus({preventScroll:true});
    else el("afMobileStoreTitle")?.focus({preventScroll:true});
  }
  mobileStoreMedia.addEventListener("change",function(){
    if(!mobileStoreMedia.matches&&mobileStoreView!=="home"){mobileStoreView="home";if(document.body.classList.contains("af-market-mode")&&publicMode())render();}
  });
  function publicHome(){
    var filtered=catalogNarrowed(),products=publicOffers(filteredProducts());
    var loading=publicCatalogStatus==="loading";
    if(!state.catalogSort||state.catalogSort==="default"){
      var rank=new Map(["mango"].concat(publicImageLabels.map(function(x){return x.key;})).map(function(key,index){return [key,index];}));
      products.sort(function(a,b){return (rank.get(publicAssetKey(a))??100)-(rank.get(publicAssetKey(b))??100);});
    }
    var shell='<section class="afm-public-shell afm-public-wax afm-public-sourcing'+(publicTheme()==="dark"?" afm-night":"")+'" lang="'+publicLang()+'">';
    if(mobileStoreMedia.matches&&mobileStoreView!=="home")return shell+mobileStorePanel()+'</section>'+mobileStoreDock();
    return shell+publicHeader()+publicIntro()+
      '<main><section id="afProductsTop" class="afm-offers-heading"><div><h2>'+mt("Découvrir les offres","Browse offers")+'</h2><p>'+mt("Ouvre une fiche pour consulter le produit avant de confirmer.","Open a product for details before confirming.")+'</p></div></section>'+
      '<div class="afm-pub-filters">'+catalogFiltersHtml()+'</div><section id="afMarketGrid" class="afm-grid" aria-busy="'+loading+'">'+
      (loading&&!state.products.length?'<div class="afm-pub-skeleton" role="status"><span>'+mt("Chargement des offres…","Loading offers…")+'</span>'+Array.from({length:6},function(){return '<i aria-hidden="true"></i>';}).join("")+'</div>':
        (products.length?products.map(publicCard).join(""):'<p class="afm-pub-empty">'+mt("Aucune offre ne correspond à ces filtres.","No matching products.")+'</p>'))+'</section>'+
      (publicCatalogStatus==="error"?'<p class="afm-pub-failure" role="status">'+mt("Le catalogue en ligne n’a pas répondu.","The online catalogue did not respond.")+' <button type="button" data-pub-retry>'+mt("Réessayer","Retry")+'</button></p>':'')+
      (filtered?"":publicEditorial()+publicFooter())+'</main></section>'+mobileStoreDock();
  }
  var deliveryCountryDraft="";
  function showPublicOffer(p){
    var canBuy=publicCanBuy(p),minimum=Math.max(1,Math.ceil(Number(p.minimum_order_quantity)||1));
    var material=p.description||mt("Contacte AfriFlow pour confirmer les caractéristiques, la disponibilité et les conditions de livraison.","Contact AfriFlow to confirm specifications, availability and delivery terms.");
    var mail="mailto:afriflow.info@gmail.com?subject="+encodeURIComponent("AfriFlow · "+p.name);
    var m=modal('<div class="afm-pub-sheet'+(publicTheme()==="dark"?' afm-night':'')+'"><button type="button" class="af-modal-x" aria-label="'+mt("Fermer","Close")+'">×</button><section class="afm-pub-gallery af-media"'+publicImgSlot(p)+'>'+publicCover(p)+'</section><section class="afm-pub-sheet-info"><p class="afm-product-cat">'+esc(publicCategoryLabel(publicCategory(p)))+'</p><h2>'+esc(publicName(p))+'</h2><div class="afm-offer-price-line"><strong>'+esc(publicPrice(p))+'</strong>'+publicMark(p)+'</div><h3>'+mt("À propos du produit","About this product")+'</h3><p>'+esc(material)+'</p>'+(p.origin_country?'<p>'+mt("Origine : ","Origin: ")+esc(p.origin_country)+'</p>':'')+(p.id&&p.delivery_info?'<p>'+esc(p.delivery_info)+'</p>':'')+'</section><aside class="afm-pub-sheet-order"><label for="afDetailCountry">'+mt("Pays de livraison","Delivery country")+'</label><input id="afDetailCountry" type="text" autocomplete="country-name" maxlength="100" placeholder="'+mt("Écris ton pays de livraison","Enter your delivery country")+'" value="'+esc(deliveryCountryDraft)+'" aria-describedby="afDetailDelivery"><p id="afDetailDelivery">'+mt("Délai à confirmer","Delivery time to confirm")+'</p>'+ (canBuy?
      '<label for="afDetailQty">'+mt("Quantité","Quantity")+'</label><input id="afDetailQty" type="number" min="'+minimum+'" max="1000000" step="1" value="'+minimum+'" inputmode="numeric"><button type="button" id="afDetailAdd" class="afm-add">'+mt("Confirmer l’ajout au panier","Confirm add to cart")+'</button>':
      '<a class="afm-quote-trigger" href="'+esc(mail)+'">'+mt("Contact","Contact")+'</a>')+'</aside></div>');
    m.classList.add("af-market-public-modal");
    m.querySelector(".af-modal-x").onclick=closeModal;
    var country=m.querySelector("#afDetailCountry"),contact=m.querySelector("a.afm-quote-trigger");
    function updateDeliveryDraft(){
      deliveryCountryDraft=country.value;
      var destination=country.value.trim().slice(0,100);
      if(contact)contact.href=mail+(destination?"&body="+encodeURIComponent(mt("Pays de livraison : ","Delivery country: ")+destination):"");
    }
    country.addEventListener("input",updateDeliveryDraft);
    updateDeliveryDraft();
    var q=m.querySelector("#afDetailQty"),a=m.querySelector("#afDetailAdd");
    if(a&&q){a.onclick=function(){if(!q.reportValidity()||!publicCanBuy(p))return;addToCart(p,Number(q.value));closeModal();};}
    if(p.id&&p.original_path)requestMarketImage(p,0,false);
  }
  function bindPublic(root){
    root.querySelectorAll("[data-mobile-store]").forEach(function(b){b.onclick=function(){openMobileStore(b.dataset.mobileStore);};});
    root.querySelectorAll("[data-mobile-category]").forEach(function(b){b.onclick=function(){openMobileStore("home",b.dataset.mobileCategory);};});
    root.querySelectorAll("[data-mobile-remove]").forEach(function(b){b.onclick=function(){
      state.cart=state.cart.filter(function(row){return row.id!==b.dataset.mobileRemove;});persistShop();openMobileStore("cart");
    };});
    root.querySelectorAll("[data-afm-theme],[data-pub-lang]").forEach(function(b){b.onclick=function(){
      var theme=b.dataset.afmTheme,lang=b.dataset.pubLang;
      try{localStorage.setItem(theme?"af_market_theme":"af_market_lang",theme||lang);}catch(_){}
      var pos=window.scrollY||0;render();window.scrollTo(0,pos);
      root.querySelector(theme?'[data-afm-theme="'+theme+'"]':'[data-pub-lang="'+lang+'"]')?.focus({preventScroll:true});
    };});
    root.querySelector("[data-pub-quote]")?.addEventListener("click",function(){var p=state.products.filter(publicListed).find(publicCanBuy);if(p)openQuote(p,1);else window.location.href="mailto:afriflow.info@gmail.com?subject=Demande%20de%20devis%20AfriFlow";});
    root.querySelector("[data-pub-retry]")?.addEventListener("click",function(){loadCatalog();});
    if(window.IntersectionObserver&&!matchMedia("(max-width: 700px), (prefers-reduced-motion: reduce)").matches){
      if(publicCueObserver)publicCueObserver.disconnect();
      publicCueObserver=new IntersectionObserver(function(rows,obs){rows.forEach(function(r){if(r.isIntersecting){r.target.classList.add("afm-card-service-motion");obs.unobserve(r.target);}});},{threshold:.45});
      root.querySelectorAll("[data-pub-cues]").forEach(function(c){publicCueObserver.observe(c);});
    }
  }
  var publicCueObserver=null;

  function render() {
    var root = el("market-view"); if (!root) return;
    clearHero();
    if (africaGalleryTimer) clearInterval(africaGalleryTimer);
    africaGalleryTimer = null;
    clearWelcomeAnimation();
    var mode = roleMode(state.context.market);
    root.classList.toggle("af-market-public-layout", publicMode());
    if(publicMode()){root.innerHTML=publicHome();bind();bindPublic(root);observeMarketImages();return;}
    root.innerHTML = top() + '<main class="af-market-main">' + (mode === "partner_approved"
      ? '<section id="afPartnerOrderAlert" class="af-cod-alert" hidden aria-live="polite">'+icon("bag")+'<div><b>Commandes à valider</b><p data-cod-alert-text></p></div><button type="button" id="afPartnerOrderAction" class="af-market-primary">Traiter</button></section><div class="af-partner-top-section">'+partnerLandingHeader()+'<button type="button" class="af-partner-scroll-cue" data-partner-scroll="afProductsTop" aria-label="Défiler vers les produits">'+icon("down")+'<span>Défiler</span></button></div>'
        + partnerLandingProducts()
        + partnerContent() + announcementsHtml()
      : mode === "partner_waiting"
      ? '<section class="af-ali">' + catsHtml() + heroHtml() + sideHtml() + scrollCueHtml() + '</section>' + waitContent() + announcementsHtml()
      : mode === "shareholder_pending"
      ? '<section class="af-ali">' + catsHtml() + heroHtml() + sideHtml() + scrollCueHtml() + '</section>' + shareholderWaitContent() + announcementsHtml()
      : catalogContent()) + "</main>";
    bind();
    var codOrders=el("afCODOrders");if(codOrders)codOrders.onclick=function(){if(!window.AfriCOD)return notice("Module de commande indisponible.");var dialog=modal('<button type="button" class="af-modal-x" aria-label="Fermer">×</button><div id="afCODList"></div>');dialog.querySelector(".af-modal-x").onclick=closeModal;window.AfriCOD.mount(dialog.querySelector("#afCODList"),false);dialog.querySelector("details").open=true;};
    var orderAction=el("afPartnerOrderAction");if(orderAction&&codOrders)orderAction.onclick=function(){codOrders.click();};
    if(mode==="partner_approved")refreshOrderAlerts();
    if (mode === "partner_approved" && window.AfriMarketCountryLogo) {
      var market = assignedPartnerMarket();
      window.AfriMarketCountryLogo.mount(el("afPartnerCountryLogo"),market.code,market.name);
    }
    startHero(); startWelcomeAnimation(); startAfricaGallery();observeMarketImages();
  }
  function startHero() {
    var hero = el("afHero"); if (!hero) return;
    var slides = hero.querySelectorAll(".af-slide"); if (slides.length < 2) return;
    function go(i) {
      state.heroIdx = (i + slides.length) % slides.length;
      slides.forEach(function (s, k) { s.classList.toggle("on", k === state.heroIdx); });
      hero.querySelectorAll(".af-dot").forEach(function (d, k) { d.classList.toggle("on", k === state.heroIdx); });
      rotateVisibleHero();
    }
    go(Math.min(state.heroIdx, slides.length - 1));
    hero.querySelectorAll(".af-dot").forEach(function (d) { d.onclick = function () { go(+d.dataset.go); }; });
    var paused = false; hero.onmouseenter = function () { paused = true; }; hero.onmouseleave = function () { paused = false; };
    if (window.matchMedia && matchMedia("(max-width: 700px), (prefers-reduced-motion: reduce)").matches) return;
    state.heroTimer = setInterval(function () { if (!paused && !document.hidden) go(state.heroIdx + 1); }, 10000);
  }
  function bind() {
    function scrollMarketTo(id) {
      var target = el(id);
      if (!target && id === "afProductsTop") target = document.querySelector("#market-view .af-ali + *");
      if (!target) return;
      var reduced=window.matchMedia&&window.matchMedia("(max-width: 700px), (prefers-reduced-motion: reduce)").matches;
      var header=document.querySelector("#market-view .af-market-top");
      var top=target.getBoundingClientRect().top+window.scrollY-(header?header.getBoundingClientRect().height:96)-12;
      if (reduced) { window.scrollTo(0,Math.max(0,top)); return; }
      // Explicit eased animation for hosts where native scrollIntoView is abrupt.
      var from=window.scrollY,to=Math.max(0,top),start=null,duration=Math.min(950,Math.max(420,Math.abs(to-from)*0.65));
      function frame(now){
        if(start===null)start=now;
        var t=Math.min(1,(now-start)/duration);
        var ease=t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
        window.scrollTo(0,from+(to-from)*ease);
        if(t<1)window.requestAnimationFrame(frame);
      }
      window.requestAnimationFrame(frame);
    }
    document.querySelectorAll("[data-market-jump]").forEach(function (button) {
      button.onclick = function () {
        var jump = button.dataset.marketJump;
        if(jump==="categories"&&!el("afMarketCategories")){scrollMarketTo("afProductsTop");var category=el("afCatalogCategory");if(category)category.focus({preventScroll:true});return;}
        scrollMarketTo(jump === "categories" ? "afMarketCategories" : jump === "news" ? "afMarketNews" : "afProductsTop");
      };
    });
    document.querySelectorAll("[data-partner-scroll]").forEach(function(button){
      button.onclick=function(){scrollMarketTo(button.dataset.partnerScroll);};
    });
    bindDisputeEvidenceLinks(el("market-view"));
    document.querySelectorAll("[data-market-scroll]").forEach(function (button) {
      button.onclick = function () { scrollMarketTo("afProductsTop"); };
    });
    document.querySelectorAll("[data-showcase-gifts]").forEach(function (button) {
      button.onclick = openGiftSelection;
    });
    document.querySelectorAll(".af-showcase-picture[data-market-image]").forEach(function (box) {
      var url = state.imgs[box.dataset.marketImage];
      if (url) box.style.setProperty("--showcase-bg", 'url("' + String(url).replace(/"/g,"%22") + '")');
    });
    var home = el("afMarketHome"); if (home) home.onclick = function (event) { event.preventDefault(); state.favoriteOnly=false; state.category = ""; state.term = ""; clearCatalogFilters(); render(); loadCatalog(); };
    var back = el("afMarketBack"); if (back) back.onclick = closeToWorkspace;
    var signIn = el("afMarketSignIn"); if (signIn) signIn.onclick = function () { if(inCustomerPreview())return notice("Tu es dans la vue client de prévisualisation.");openAuth("login"); };
    var sideIn = el("afSideSignIn"); if (sideIn) sideIn.onclick = function () { openAuth("login"); };
    var sideUp = el("afSideSignUp"); if (sideUp) sideUp.onclick = function () { openAuth("register"); };
    [el("afMarketProfile"), el("afMarketAccount")].forEach(function (button) { if (button) button.onclick = function () { if (window.AfriProfileOpen) window.AfriProfileOpen(); else notice("Votre profil est indisponible pour le moment."); }; });
    var signOut = el("afMarketSignOut"); if (signOut) signOut.onclick = function () { if (window.logout) window.logout(); };
    var cart = el("afMarketCart"); if (cart) cart.onclick = function(){if(publicMode()&&mobileStoreMedia.matches&&mobileStoreView!=="cart")openMobileStore("cart");else openCart();};
    var currency = el("afCurrency"); if (currency) currency.onchange = function () { try { localStorage.setItem("afriflow_market_currency", currency.value); } catch (error) {} state.currency.code = currency.value; state.currency.rates = {}; render(); loadCurrencyRates(); };
    var partner = el("afPartnerCatalog"); if (partner) partner.onclick = function () { state.context.market = { access_mode: "client" }; render(); loadCatalog(); };
    var shareholder = el("afShareholderCatalog"); if (shareholder) shareholder.onclick = function () { state.context.market = { access_mode: "client" }; render(); loadCatalog(); };
    var refreshPartner = el("afPartnerRefresh"); if (refreshPartner) refreshPartner.onclick = loadPartnerPortal;
    var orderForm=el("afPartnerOrder");
    if(orderForm)orderForm.onsubmit=async function(event){
      event.preventDefault();
      var button=orderForm.querySelector('button[type="submit"]'),status=el("afPartnerOrderStatus"),form=new FormData(orderForm);
      if(!orderForm.reportValidity())return;
      button.disabled=true;
      if(status)status.textContent="Envoi de votre demande…";
      try{
        var result=await partnerCall("request_order",{productId:form.get("productId"),quantity:form.get("quantity"),note:form.get("note")});
        if(status)status.textContent=result.message||"Demande envoyée.";
        notice(result.message||"Demande envoyée.");
        await loadPartnerPortal();
      }catch(error){button.disabled=false;if(status)status.textContent=error.message||"Demande impossible";notice(error.message||"Demande impossible");}
    };
    var simulator=el("afPartnerSimulator");
    if(simulator){
      simulator.querySelector('[name="productId"]').onchange=runPartnerSaleSimulation;
      simulator.querySelector('[name="quantity"]').oninput=runPartnerSaleSimulation;
      simulator.onsubmit=function(event){event.preventDefault();runPartnerSaleSimulation()};
      runPartnerSaleSimulation();
    }
    var saleForm=el("afPartnerSale");
    if(saleForm){
      saleForm.querySelector('[name="quantity"]').oninput=updatePartnerCalculation;
      saleForm.querySelector('[name="orderId"]').onchange=updatePartnerCalculation;
      saleForm.onsubmit=async function(event){
        event.preventDefault();
        var button=saleForm.querySelector('button[type="submit"]'),status=el("afPartnerSaleStatus"),form=new FormData(saleForm);
        if(!saleForm.reportValidity())return;
        var order=(state.partner&&state.partner.orders||[]).find(function(o){return o.id===form.get("orderId")&&["approved","supplied"].includes(o.status)});
        if(!order||!Number.isFinite(Number(order.unit_price))){notice("Choisissez une allocation validée avec un prix unitaire défini.");return}
        button.disabled=true;
        if(status)status.textContent="Enregistrement de la vente…";
        try{
          var result=await partnerCall("report_sale",{orderId:form.get("orderId"),quantity:form.get("quantity"),note:form.get("note")});
          if(status)status.textContent=result.message||"Vente enregistrée.";
          notice(result.message+" Net partenaire : "+partnerFormatEarnings(result.calculation.partnerNet,result.calculation.currency));
          loadPartnerPortal();
        }catch(error){button.disabled=false;if(status)status.textContent=error.message||"Déclaration impossible";notice(error.message||"Déclaration impossible");}
      };
      updatePartnerCalculation();
    }
    var disputeForm=el("afPartnerDisputeForm");
    if(disputeForm)disputeForm.onsubmit=async function(ev){
      ev.preventDefault();
      var fields=new FormData(disputeForm),button=disputeForm.querySelector('button[type="submit"]'),status=el("afPartnerDisputeStatus");
      var orderId=String(fields.get("orderId")||""),description=String(fields.get("description")||"").trim();
      var files=Array.from(disputeForm.querySelector('[name="evidence"]').files||[]);
      var types=["image/jpeg","image/png","image/webp","video/mp4","video/webm"];
      var allowed=state.partner&&state.partner.orders&&state.partner.orders.some(function(o){return o.id===orderId});
      if(!allowed||description.length<15){notice("Sélectionnez votre allocation et décrivez le défaut (15 caractères minimum).");return}
      if(files.length>3||files.some(function(file){return file.size>26214400||file.size===0||types.indexOf(file.type)<0;})){
        if(status)status.textContent="Jusqu’à 3 photos ou vidéos JPEG, PNG, WebP, MP4 ou WebM, de 25 Mo maximum par fichier.";
        return;
      }
      var auth=await sb().auth.getUser(),userId=auth.data&&auth.data.user&&auth.data.user.id;
      if(!userId){notice("Connexion requise.");return}
      button.disabled=true;
      if(status)status.textContent="Enregistrement du signalement…";
      try{
        var result=await sb().from("afriflow_partner_disputes").insert({
          partner_user_id:userId,order_id:orderId,category:String(fields.get("category")),
          description:description,batch_reference:String(fields.get("batch")||"").trim()||null
        }).select("id").single();
        if(result.error)throw result.error;
        var failures=[],archived=false;
        try{await partnerDropboxCall({action:"archive",disputeId:result.data.id});archived=true;}
        catch(error){failures.push("Dossier AfriFlow : "+error.message);}
        if(archived)for(var i=0;i<files.length;i++){
          var file=files[i];
          try{
            if(status)status.textContent="Transfert AfriFlow : "+(i+1)+"/"+files.length+"…";
            await partnerDropboxUpload(result.data.id,file,function(sent,total){
              if(status)status.textContent="Transfert AfriFlow "+(i+1)+"/"+files.length+" : "+Math.round(sent/total*100)+" %";
            });
          }catch(error){failures.push(file.name+" : "+error.message);}
        }
        var summary=failures.length?"Signalement enregistré, mais certaines pièces ou informations n’ont pas pu être archivées : "+failures.join("; "):"Signalement enregistré auprès d’AfriFlow"+(files.length?" avec "+files.length+" pièce(s) jointe(s).":".");
        if(status)status.textContent=summary;
        notice(summary);
        await loadPartnerDisputes();
      }catch(error){
        if(status)status.textContent="Envoi impossible : "+error.message;
        notice("Envoi impossible : "+error.message);
        button.disabled=false;
      }
    };
    [["afCatalogCategory","category"],["afCatalogOrigin","catalogOrigin"],["afCatalogSort","catalogSort"],["afCatalogStock","catalogStock"]].forEach(function(pair){var input=el(pair[0]);if(input)input.onchange=function(){state[pair[1]]=input.type==="checkbox"?input.checked:input.value;render();var next=el(pair[0]);if(next)next.focus({preventScroll:true});scrollMarketTo("afProductsTop");};});
    var buying=el("afBuyFilters");
    if(buying)buying.onsubmit=function(event){
      event.preventDefault();
      state.maxUnitPrice=buying.elements.budget.value;
      state.wantedUnits=buying.elements.units.value;
      state.buyingMode=buying.elements.mode.value;
      render();scrollMarketTo("afProductsTop");
      var summary=document.querySelector(".af-buy-filters summary");if(summary)summary.focus({preventScroll:true});
    };
    var reset=el("afCatalogReset");if(reset)reset.onclick=function(){state.category="";state.term="";state.favoriteOnly=false;clearCatalogFilters();render();scrollMarketTo("afProductsTop");};
    var search = el("afMarketSearch"); if (search) search.onsubmit = function (event) { event.preventDefault(); state.favoriteOnly=false; state.term = el("afMarketSearchInput").value; render(); scrollMarketTo("afProductsTop"); };
    document.querySelectorAll("[data-market-category]").forEach(function (button) { button.onclick = function () { state.favoriteOnly=false; state.category = button.dataset.marketCategory || ""; render(); scrollMarketTo("afProductsTop"); }; });
    document.querySelectorAll("[data-market-favorites]").forEach(function(button){button.onclick=function(){state.favoriteOnly=!state.favoriteOnly;state.term="";state.category="";clearCatalogFilters();render();scrollMarketTo("afProductsTop");};});
    document.querySelectorAll("[data-market-detail]").forEach(function (button) {
      var open = function (event) { if (button.matches("article[role=button]") && event && event.target.closest("button")) return; var p = productById(button.dataset.marketDetail); if (p) openDetail(p); };
      button.onclick = open;
      if (button.matches("article[role=button]")) button.onkeydown = function (event) { if (event.target===button&&(event.key === "Enter" || event.key === " ")) { event.preventDefault(); open(event); } };
    });
    document.querySelectorAll("[data-market-quote]").forEach(function (button) { button.onclick = function () { var p = productById(button.dataset.marketQuote); if (p) openQuote(p); }; });
    document.querySelectorAll("[data-add-cart]").forEach(function (button) { button.onclick = function (event) { event.stopPropagation(); addToCart(productById(button.dataset.addCart)); }; });
    document.querySelectorAll("[data-favorite]").forEach(function (button) { button.onclick = function (event) { event.stopPropagation(); toggleFavorite(productById(button.dataset.favorite)); }; });
    document.querySelectorAll("[data-act]").forEach(function (button) {
      button.onclick = function () {
        var a = button.dataset.act;
        if (a === "products") { scrollMarketTo("afProductsTop"); }
        else if (a === "quote") { var f = filteredProducts()[0] || state.products[0]; if (f) openQuote(f); else notice("Le catalogue est en préparation."); }
        else if (a === "hero-edit") heroEditor();
      };
    });
    if (isAdmin()) bindAdmin();
  }
  /* Inclinaison 3D douce sur la carte vedette et les cartes produits */
  if (!window.__afTilt) {
    window.__afTilt = 1;
    document.addEventListener("pointermove", function (e) {
      if (e.pointerType !== "mouse") return;
      var c = e.target.closest && e.target.closest(".af-feature,.af-product"); if (!c) return;
      var r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      c.style.setProperty("--ry", (x * 8).toFixed(1) + "deg"); c.style.setProperty("--rx", (-y * 8).toFixed(1) + "deg");
    }, { passive: true });
    document.addEventListener("pointerout", function (e) {
      var c = e.target.closest && e.target.closest(".af-feature,.af-product");
      if (c && !c.contains(e.relatedTarget)) { c.style.setProperty("--rx", "0deg"); c.style.setProperty("--ry", "0deg"); }
    }, { passive: true });
  }

  var catalogRequest=0;
  // Bound only public, read-only catalogue operations. Keep write/payment flows unchanged.
  async function readPublicCatalog(query) {
    var controller=typeof AbortController==="function"?new AbortController():null, timer;
    try {
      if(controller&&typeof query.abortSignal==="function")query=query.abortSignal(controller.signal);
      var deadline=new Promise(function(resolve){
        timer=setTimeout(function(){
          resolve({data:null,error:new Error("Délai de chargement du catalogue dépassé.")});
          if(controller)controller.abort();
        },15000);
      });
      return await Promise.race([Promise.resolve(query),deadline]);
    } finally { clearTimeout(timer); }
  }
  async function loadCatalog(refresh) {
    var request=++catalogRequest, context=state.context;
    if (!sb()) { showCatalogError("Le catalogue sera disponible dès que le service est connecté."); return; }
    if(publicMode()&&publicCatalogStatus==="error"){publicCatalogStatus="loading";render();}
    var grid = el("afMarketGrid"); if (!publicMode()&&refresh !== false && grid) grid.innerHTML = '<div class="af-market-empty">Chargement de la Marketplace…</div>';
    try {
      var fields = "id,name,description,category,listing_type,price,compare_at_price,currency,minimum_order_quantity,origin_country,delivery_info,promotion_label,is_in_stock,original_path,news_sources,news_relevance,created_at,is_active,afriflow_badge";
      var publicCatalog = sb().from("afriflow_market_products").select(fields,{count:"exact"}).eq("is_active", true).order("created_at", { ascending: false }).limit(100);
      var allCatalog = isAdmin() && !publicMode() ? sb().from("afriflow_market_products").select(fields).order("created_at", { ascending: false }).limit(100) : null;
      function newsCatalog(){
        return sb().from("afriflow_market_products").select(fields).eq("is_active",true).eq("listing_type","announcement").order("created_at",{ascending:false}).limit(6);
      }
      // Only skip the duplicate lookup when the exact, RLS-filtered total
      // proves the initial response contains the whole active catalogue.
      function needsNewsFallback(catalog){
        var rows=catalog.data||[];
        return rows.length>=100||!Number.isSafeInteger(catalog.count)||catalog.count!==rows.length;
      }
      if(publicMode()){
        var available=await readPublicCatalog(publicCatalog);
        if(request!==catalogRequest||context!==state.context)return;
        if(available.error)throw available.error;
        state.products=available.data||[];publicCatalogStatus="ready";
        if(!el("afModal"))render();scheduleImages();
        if(request!==catalogRequest||context!==state.context||!needsNewsFallback(available))return;
        var news=await readPublicCatalog(newsCatalog());
        if(request!==catalogRequest||context!==state.context||news.error)return;
        var seen=new Set(state.products.map(function(p){return p.id;})),extra=(news.data||[]).filter(function(p){return isAnnouncement(p)&&!seen.has(p.id);});
        if(extra.length){state.products=state.products.concat(extra);if(!el("afModal"))render();scheduleImages();}
        return;
      }
      var result=await Promise.all([publicCatalog,allCatalog]);
      if(request!==catalogRequest||context!==state.context)return;
      if (result[0].error) throw result[0].error;
      if (result[1] && result[1].error) throw result[1].error;
      var supplement=needsNewsFallback(result[0])?await newsCatalog():null;
      if(request!==catalogRequest||context!==state.context)return;
      state.products = result[0].data || [];
      var ids=new Set(state.products.map(function(item){return item.id}));
      var extraNews=(supplement&&!supplement.error?supplement.data||[]:[]).filter(function(item){return isAnnouncement(item)&&!ids.has(item.id)});
      state.products=state.products.concat(extraNews);
      state.adminProducts = result[1] ? result[1].data || [] : [];
      render(); scheduleImages(); if (isAdmin()) loadAdminList();
    } catch (error) { if(request===catalogRequest&&context===state.context)showCatalogError("Le catalogue est momentanément indisponible."); }
  }
  function showCatalogError(message) {
    if(publicMode()){publicCatalogStatus="error";if(!el("afModal"))render();return;}
    var grid=el("afMarketGrid");
    if(!grid)return;
    grid.innerHTML='<div class="af-market-error"><p role="status">'+esc(message)+'</p><button type="button" class="af-market-secondary">Réessayer</button></div>';
    grid.querySelector("button").onclick=function(){loadCatalog()};
  }

  /* ---------- Administration (inchangée) ---------- */
  function toBase64(file) { return new Promise(function (resolve, reject) { var reader = new FileReader(); reader.onload = function () { resolve(String(reader.result).split(",")[1]); }; reader.onerror = reject; reader.readAsDataURL(file); }); }
  async function adminCall(action, body) {
    var result = await sb().functions.invoke("afriflow-market-admin", { body: Object.assign({ action: action }, body || {}) });
    if (result.error) { var message = result.error.message || "Service Marketplace indisponible"; try { var details = await result.error.context.json(); message = details.error || message; } catch (error) {} throw new Error(message); }
    if (result.data && result.data.error) throw new Error(result.data.error); return result.data;
  }
  function bindAdmin() {
    var announcement = el("afPublishAnnouncement"); if (announcement) announcement.onclick = function () { var type = document.querySelector('#afProductUpload select[name="listingType"]'), form = el("afProductUpload"); if (type) type.value = "announcement"; if (form) { form.scrollIntoView({ behavior: "smooth", block: "start" }); var title = form.querySelector('[name="name"]'); if (title) title.focus(); } };
    var original = el("afProductUpload"); if (original) original.onsubmit = async function (event) { event.preventDefault(); var form = new FormData(original), file = form.get("image"); if (!(file instanceof File) || !file.size) return notice("Choisissez une photo originale."); try { var data = await toBase64(file); var result = await adminCall("upload_original", { product: { listingType: form.get("listingType"), name: form.get("name"), category: form.get("category"), price: form.get("price"), compareAtPrice: form.get("compareAtPrice"), currency: form.get("currency"), minimumOrderQuantity: form.get("minimumOrderQuantity"), originCountry: form.get("originCountry"), deliveryInfo: form.get("deliveryInfo"), promotionLabel: form.get("promotionLabel"), description: form.get("description") }, data: data, mime: file.type }); notice(result.message); original.reset(); loadCatalog(); if (result.autoJob && result.autoJob.id) pollAiJob(result.autoJob.id); } catch (error) { notice(error.message || "Envoi impossible"); } };
    var variant = el("afVariantUpload"); if (variant) variant.onsubmit = async function (event) { event.preventDefault(); var form = new FormData(variant), file = form.get("image"); if (!(file instanceof File) || !file.size) return notice("Choisissez une image de variante."); try { var result = await adminCall("upload_variant", { productId: form.get("productId"), data: await toBase64(file), mime: file.type, source: form.get("source"), prompt: form.get("prompt") }); notice(result.message); variant.reset(); loadAdminList(); } catch (error) { notice(error.message || "Envoi impossible"); } };
    var ai = el("afAiRequest"); if (ai) ai.onsubmit = async function (event) { event.preventDefault(); var form = new FormData(ai); try { var result = await adminCall("request_ai_variant", { productId: form.get("productId"), prompt: form.get("prompt") }); notice(result.message); loadAdminList(); if (result.job && result.job.id) pollAiJob(result.job.id); } catch (error) { notice(error.message || "Aucune génération n'a été lancée."); loadAdminList(); } };
    var reconnect = el("afDropboxReconnect"); if (reconnect) reconnect.onclick = async function () { try { var result = await adminCall("dropbox_authorize"); var nonce = crypto.randomUUID(); sessionStorage.setItem("afriflow_dropbox_oauth_state", nonce); window.location.assign(result.url + "&state=" + encodeURIComponent(nonce)); } catch (error) { notice(error.message || "Connexion Dropbox indisponible."); } };
    var query = new URLSearchParams(window.location.search), code = query.get("code"), oauthState = query.get("state"); if (code && oauthState && oauthState === sessionStorage.getItem("afriflow_dropbox_oauth_state")) { sessionStorage.removeItem("afriflow_dropbox_oauth_state"); history.replaceState({}, "", window.location.pathname + window.location.hash); adminCall("dropbox_complete", { code: code }).then(function (result) { notice(result.message); render(); }).catch(function (error) { notice(error.message || "Connexion Dropbox impossible."); }); }
    adminCall("status").then(function (result) { var status = el("afAiStatus"), imageAI = result.imageAI || {}; if (status) status.textContent = imageAI.message || (result.aiConfigured ? "IA d’images configurée côté serveur. Chaque résultat reste à votre approbation." : "L’IA d’images n’est pas configurée."); var dropbox = el("afDropboxStatus"); if (dropbox) dropbox.textContent = result.dropboxConnected ? "Dropbox est connecté." : "Dropbox doit être reconnecté avant tout envoi."; }).catch(function () { var status = el("afAiStatus"); if (status) status.textContent = "État du connecteur IA indisponible."; });
  }
  function jobLabel(job) { return job.status === "ready" ? "Variante prête à examiner" : job.status === "failed" ? "Génération refusée : " + (job.error_message || "erreur inconnue") : "Génération automatique en cours"; }
  function editorField(value) { return esc(value == null ? "" : value); }
  function openProductEditor(product) {
    if (!product) return;
    var currencies = ["XOF", "XAF", "EUR", "USD", "GBP", "CHF", "CAD", "CNY", "JPY", "ZAR"].map(function (currency) { return '<option' + ((product.currency || "XOF") === currency ? " selected" : "") + '>' + currency + "</option>"; }).join("");
    var m = modal('<button type="button" class="af-modal-x" aria-label="Fermer">×</button><form class="af-product-edit" id="afProductEdit"><h3>Modifier la fiche</h3><label>Type<select name="listingType"><option value="product"' + (!isAnnouncement(product) ? ' selected' : '') + '>Produit commercial</option><option value="announcement"' + (isAnnouncement(product) ? ' selected' : '') + '>Annonce / actualité</option></select></label><label>Nom du produit ou titre de l’annonce<input required name="name" maxlength="160" value="' + editorField(product.name) + '"></label><label>Catégorie<input required name="category" maxlength="80" value="' + editorField(product.category) + '"></label><div class="af-edit-grid"><label>Prix<input name="price" type="number" min="0" step="0.01" value="' + editorField(product.price) + '"></label><label>Ancien prix<input name="compareAtPrice" type="number" min="0" step="0.01" value="' + editorField(product.compare_at_price) + '"></label><label>Devise<select name="currency">' + currencies + '</select></label><label>Quantité minimale<input name="minimumOrderQuantity" type="number" min="1" step="1" value="' + editorField(product.minimum_order_quantity) + '"></label></div><label>Pays / origine<input name="originCountry" maxlength="80" value="' + editorField(product.origin_country) + '"></label><label>Délai ou livraison<input name="deliveryInfo" maxlength="160" value="' + editorField(product.delivery_info) + '"></label><label>Badge promotion<input name="promotionLabel" maxlength="40" value="' + editorField(product.promotion_label) + '"></label><label>Description<textarea name="description" maxlength="4000">' + editorField(product.description) + '</textarea></label><label>Remplacer la photo (facultatif)<input name="image" type="file" accept="image/jpeg,image/png,image/webp"></label><small>Une annonce ne sera pas proposée au panier.</small><div class="af-actions"><button type="submit" class="af-market-primary">Enregistrer les modifications</button><button type="button" class="af-market-secondary" data-cancel>Annuler</button></div></form>');
    m.querySelector(".af-modal-x").onclick = closeModal; m.querySelector("[data-cancel]").onclick = closeModal;
    m.querySelector("#afProductEdit").onsubmit = async function (event) { event.preventDefault(); var form = new FormData(this), button = this.querySelector("button[type=submit]"), file = form.get("image"); button.disabled = true; try { var payload = { productId: product.id, product: { listingType: form.get("listingType"), name: form.get("name"), category: form.get("category"), price: form.get("price"), compareAtPrice: form.get("compareAtPrice"), currency: form.get("currency"), minimumOrderQuantity: form.get("minimumOrderQuantity"), originCountry: form.get("originCountry"), deliveryInfo: form.get("deliveryInfo"), promotionLabel: form.get("promotionLabel"), description: form.get("description") } }; if (file instanceof File && file.size) { payload.data = await toBase64(file); payload.mime = file.type; } var result = await adminCall("update_product", payload); closeModal(); notice(result.message); loadCatalog(); } catch (error) { button.disabled = false; notice(error.message || "Modification impossible"); } };
  }
  function pollAiJob(id, attempt) {
    if (!id || state.aiPolling[id]) return;
    state.aiPolling[id] = true;
    (async function () {
      try {
        var result = await adminCall("poll_ai_variant", { jobId: id });
        if (result.status === "ready") { delete state.aiPolling[id]; notice("Variante IA prête : visualisez-la puis approuvez-la ou refusez-la."); loadAdminList(); loadCatalog(false); return; }
        if (result.status === "failed") { delete state.aiPolling[id]; notice("La génération IA n’a pas abouti : " + (result.message || "réessayez plus tard.")); loadAdminList(); return; }
        if ((attempt || 0) >= 39) { delete state.aiPolling[id]; loadAdminList(); return; }
        var timer = setTimeout(function () { delete state.aiPolling[id]; pollAiJob(id, (attempt || 0) + 1); }, 15000); state.timers.push(timer);
      } catch (error) { delete state.aiPolling[id]; loadAdminList(); }
    })();
  }
  function statusTag(status) { return '<span class="af-market-tag ' + esc(status) + '">' + esc(status === "approved" ? "Approuvée" : status === "rejected" ? "Refusée" : "En attente") + "</span>"; }
  async function loadQuotes() {
    var box = el("afMarketQuotes"); if (!box || !sb()) return;
    try {
      var r = await sb().from("afriflow_state").select("key,value,updated_at").like("key", "quote:%").order("updated_at", { ascending: false }).limit(50);
      if (r.error) throw r.error; var rows = r.data || [];
      box.innerHTML = "<h3>Demandes de devis (" + rows.length + ")</h3>" + (rows.length ? rows.map(function (x) { var v = x.value || {}; return '<div class="af-market-admin-row"><div><b>' + esc(v.product) + "</b><small>" + esc(v.name || "") + " · " + esc(v.email) + " · " + new Date(v.ts || x.updated_at).toLocaleString("fr-FR") + "</small><small>" + esc(v.qty ? "Quantité : " + v.qty : "") + "</small><small>" + esc(v.message || "") + "</small></div></div>"; }).join("") : "<small>Aucune demande pour le moment.</small>");
    } catch (error) { box.innerHTML = ""; }
  }
  var ADMIN_LIST_PAGE_SIZE=20, adminListPage=0, adminListRequest=0, adminListContext=null, adminListOwner="";
  function adminProductPageQuery(client,page){
    var offset=page*ADMIN_LIST_PAGE_SIZE;
    return client.from("afriflow_market_products").select("id,name,description,category,listing_type,price,compare_at_price,currency,minimum_order_quantity,origin_country,delivery_info,promotion_label,is_in_stock,is_active,created_at",{count:"exact"})
      .order("created_at",{ascending:false}).order("id",{ascending:false}).range(offset,offset+ADMIN_LIST_PAGE_SIZE-1);
  }
  function adminListPager(page,total){
    var pages=Math.max(1,Math.ceil(total/ADMIN_LIST_PAGE_SIZE));
    if(pages===1)return "";
    return '<nav class="af-market-admin-actions" aria-label="Pages du catalogue administrateur">'
      +'<button type="button" class="af-market-secondary" data-admin-list-page="'+(page-1)+'"'+(page===0?' disabled':'')+'>Précédent</button>'
      +'<span role="status">Page '+(page+1)+' / '+pages+' · '+total+' entrées</span>'
      +'<button type="button" class="af-market-secondary" data-admin-list-page="'+(page+1)+'"'+(page+1>=pages?' disabled':'')+'>Suivant</button></nav>';
  }
  async function loadAdminList(page) {
    var list=el("afMarketAdminList"),client=sb(),context=state.context,owner=String(window.loggedUserEmail||"").toLowerCase();
    if(!list||!client||!isAdmin()||publicMode()||!owner)return;
    var navigation=Number.isSafeInteger(page)&&page>=0;
    if(adminListContext!==context||adminListOwner!==owner){adminListPage=0;adminListContext=context;adminListOwner=owner;}
    var requested=navigation?page:adminListPage,request=++adminListRequest;
    adminListPage=requested; // Refreshes during navigation retain the requested page.
    function stillHere(){return request===adminListRequest&&context===state.context&&list===el("afMarketAdminList")&&client===sb()&&isAdmin()&&!publicMode()&&owner===String(window.loggedUserEmail||"").toLowerCase();}
    if(!navigation){loadQuotes(); loadPartnerAdmin(); loadAccessAdmin();}
    list.setAttribute("aria-busy","true");
    try {
      var both = await Promise.all([
        adminProductPageQuery(client,requested),
        sb().from("afriflow_market_variants").select("id,product_id,approval_status,source,created_at").order("created_at", { ascending: false }).limit(200),
        sb().from("afriflow_market_variant_jobs").select("id,product_id,status,error_message,created_at").order("created_at", { ascending: false }).limit(100)
      ]);
      if(!stillHere())return;
      if(both[0].error){
        if(requested>0&&both[0].error.code==="PGRST103")return loadAdminList(requested-1);
        throw both[0].error;
      }
      if(both[1].error)throw both[1].error;if(both[2].error)throw both[2].error;
      var products=both[0].data||[],variants=both[1].data||[],jobs=both[2].data||[];
      if(!Number.isSafeInteger(both[0].count)||both[0].count<0)throw new Error("Nombre de fiches indisponible.");
      var total=both[0].count,last=Math.max(0,Math.ceil(total/ADMIN_LIST_PAGE_SIZE)-1);
      if(requested>last)return loadAdminList(last);
      adminListPage=requested;
      list.innerHTML = products.length ? products.map(function (product) {
        var sub = variants.filter(function (variant) { return variant.product_id === product.id; }), pending = jobs.filter(function (job) { return job.product_id === product.id; });
        return '<div class="af-market-admin-row"><div><b>' + esc(product.name) + "</b><small>" + (isAnnouncement(product) ? "Annonce" : "Produit") + " " + (product.is_active ? "visible" : "brouillon") + " · " + (isAnnouncement(product) ? "hors panier" : (inStock(product) ? "en stock" : "rupture")) + " · " + sub.length + " variante" + (sub.length > 1 ? "s" : "") + "</small>"
          + sub.map(function (variant) { return "<small>Variante " + esc(variant.source) + " · " + statusTag(variant.approval_status) + ' <button type="button" class="af-market-secondary" data-variant="' + esc(variant.id) + '" data-status="approved">Approuver</button> <button type="button" class="af-market-secondary" data-variant="' + esc(variant.id) + '" data-status="rejected">Refuser</button></small>'; }).join("")
          + pending.map(function (job) { return '<small class="af-market-job">' + esc(jobLabel(job)) + ((job.status === "queued" || job.status === "processing") ? ' <button type="button" class="af-market-secondary" data-job="' + esc(job.id) + '">Actualiser</button>' : "") + "</small>"; }).join("") + "</div>"
          + '<div class="af-market-admin-actions"><button type="button" class="af-market-secondary" data-edit="' + esc(product.id) + '">Modifier</button><button type="button" class="af-market-secondary" data-stock="' + esc(product.id) + '" data-in-stock="' + (inStock(product) ? "false" : "true") + '">' + (inStock(product) ? "Rupture" : "Remettre en stock") + '</button><button type="button" class="af-market-secondary" data-product="' + esc(product.id) + '" data-active="' + (product.is_active ? "false" : "true") + '">' + (product.is_active ? "Retirer" : "Publier") + '</button><button type="button" class="af-market-danger" data-delete="' + esc(product.id) + '">Supprimer</button></div></div>';
      }).join("") : '<div class="af-market-empty"><b>Aucun brouillon à publier.</b><br><small>Le bouton « Publier » apparaît ici dès qu’un original a été enregistré avec succès dans Dropbox.</small></div>';
      list.insertAdjacentHTML("beforeend",adminListPager(requested,total));
      list.querySelectorAll("[data-admin-list-page]").forEach(function(button){
        button.onclick=function(){
          if(!stillHere()||button.disabled)return;
          var next=Number(button.dataset.adminListPage);
          if(!Number.isSafeInteger(next)||next<0||next>last)return;
          list.querySelectorAll("[data-admin-list-page]").forEach(function(b){b.disabled=true;});
          loadAdminList(next);
        };
      });
      list.querySelectorAll("[data-product]").forEach(function (button) { button.onclick = async function () { var response = await sb().from("afriflow_market_products").update({ is_active: button.dataset.active === "true" }).eq("id", button.dataset.product); if (response.error) notice(response.error.message); else { notice("Visibilité mise à jour."); loadCatalog(); } }; });
      list.querySelectorAll("[data-edit]").forEach(function (button) { button.onclick = function () { openProductEditor(products.filter(function (product) { return product.id === button.dataset.edit; })[0]); }; });
      list.querySelectorAll("[data-stock]").forEach(function (button) { button.onclick = async function () { button.disabled = true; try { var result = await adminCall("set_stock", { productId: button.dataset.stock, inStock: button.dataset.inStock === "true" }); notice(result.message); loadCatalog(); } catch (error) { button.disabled = false; notice(error.message || "Mise à jour du stock impossible"); } }; });
      list.querySelectorAll("[data-delete]").forEach(function (button) { button.onclick = async function () { var product = products.filter(function (item) { return item.id === button.dataset.delete; })[0]; if (!product || !confirm('Supprimer définitivement « ' + product.name + ' » et ses images ? Cette action est irréversible.')) return; button.disabled = true; try { var result = await adminCall("delete_product", { productId: product.id }); notice(result.message); loadCatalog(); } catch (error) { button.disabled = false; notice(error.message || "Suppression impossible"); } }; });
      list.querySelectorAll("[data-variant]").forEach(function (button) { button.onclick = async function () { var update = { approval_status: button.dataset.status, approved_at: button.dataset.status === "approved" ? new Date().toISOString() : null }; var response = await sb().from("afriflow_market_variants").update(update).eq("id", button.dataset.variant); if (response.error) notice(response.error.message); else { notice(button.dataset.status === "approved" ? "Variante approuvée : elle participera à la rotation horaire." : "Variante refusée."); loadAdminList(); } }; });
      list.querySelectorAll("[data-job]").forEach(function (button) { button.onclick = function () { pollAiJob(button.dataset.job); }; });
      jobs.filter(function (job) { return job.status === "queued" || job.status === "processing"; }).slice(0, 3).forEach(function (job) { pollAiJob(job.id); });
    } catch(error) {
      if(stillHere()){
        list.innerHTML='<p class="af-market-error">Gestion du catalogue indisponible : '+esc(error.message||error)+'</p><button type="button" class="af-market-secondary" data-admin-list-retry>Réessayer</button>';
        list.querySelector("[data-admin-list-retry]").onclick=function(){if(stillHere())loadAdminList(requested);};
      }
    } finally {if(stillHere())list.removeAttribute("aria-busy");}
  }

  window.AfriMarket = { open: open, openPublic: openPublic, openCustomerPreview: openCustomerPreview, closeToWorkspace: closeToWorkspace, openAuth: openAuth, closeAuth: closeAuth, shouldUseMarket: shouldUseMarket, renderAccessAdmin: loadAccessAdmin, renderPartnerTermsAdmin: loadPartnerTermsAdmin, renderDisputesAdmin: loadAdminDisputes, renderPartnerManagement: loadPartnerManagement, renderMarketAssignmentsAdmin: loadPartnerAssignmentsAdmin, renderCertificatesAdmin: loadCertificateAdmin };
  window.afriMarketInitial = function () {
    var initial = window.afriMarketInitial;
    if (initial.done) return;
    if (window.AfriStartup) {
      // Absence of a profile while session restoration is pending does not mean guest.
      if (window.AfriStartup.state() !== "guest") return;
      window.AfriStartup.whenDomReady(function () {
        if (initial.done || window.AfriStartup.state() !== "guest") return;
        initial.done = true;
        openPublic();
      }).catch(function (error) { window.AfriStartup.fail(error.message); });
      return;
    }
    initial.done = true;
    if (window.afriMarketSession) {
      if (!isAdmin() && shouldUseMarket(window.afriMarketSession)) open({ kind: "authenticated", market: window.afriMarketSession });
      return;
    }
    openPublic();
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", window.afriMarketInitial); else window.afriMarketInitial();
  window.addEventListener("afriflow:auth-ready", window.afriMarketInitial);
})();
