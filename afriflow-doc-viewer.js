/* Aperçu intégré des documents — administrateurs d'abord (2026-12-19).
   « Voir » ouvre l'aperçu dans l'application, sans téléchargement forcé.
   « Télécharger » reste un bouton séparé et explicite. Aucun document
   n'est exposé publiquement : les blobs restent en mémoire, droits inchangés. */
(function () {
  "use strict";
  function isAdmin() { return window.USER_ROLE === "admin"; }
  var currentUrl = null;

  function close() {
    var box = document.getElementById("afDocViewer");
    if (box) box.remove();
    if (currentUrl) { URL.revokeObjectURL(currentUrl); currentUrl = null; }
    document.removeEventListener("keydown", onKey, true);
  }
  function onKey(e) { if (e.key === "Escape") { e.stopPropagation(); close(); } }

  function open(opts) {
    close();
    var box = document.createElement("div");
    box.id = "afDocViewer";
    box.className = "afdv-backdrop";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-label", opts.title || "Aperçu du document");
    var head = document.createElement("div"); head.className = "afdv-head";
    var title = document.createElement("b"); title.textContent = opts.title || "Document";
    var actions = document.createElement("div"); actions.className = "afdv-actions";
    if (opts.onDownload) {
      var dl = document.createElement("button");
      dl.type = "button"; dl.className = "afdv-btn afdv-dl"; dl.textContent = "Télécharger";
      dl.onclick = function () { opts.onDownload(); };
      actions.appendChild(dl);
    }
    var x = document.createElement("button");
    x.type = "button"; x.className = "afdv-btn afdv-close"; x.textContent = "Fermer ✕";
    x.onclick = close;
    actions.appendChild(x);
    head.appendChild(title); head.appendChild(actions);
    var body = document.createElement("div"); body.className = "afdv-body";
    if (opts.blob) {
      currentUrl = URL.createObjectURL(opts.blob);
      if (/^image\//.test(opts.blob.type)) {
        var img = document.createElement("img");
        img.src = currentUrl; img.alt = opts.title || "Document"; img.className = "afdv-img";
        body.appendChild(img);
      } else {
        var frame = document.createElement("iframe");
        frame.src = currentUrl; frame.className = "afdv-frame";
        frame.title = opts.title || "Aperçu du document";
        body.appendChild(frame);
      }
    } else if (opts.htmlNode) {
      var page = document.createElement("div"); page.className = "afdv-page";
      page.appendChild(opts.htmlNode); body.appendChild(page);
    } else {
      body.textContent = opts.text || "Aperçu indisponible pour ce format. Utilisez Télécharger.";
      body.classList.add("afdv-note");
    }
    box.appendChild(head); box.appendChild(body);
    box.addEventListener("click", function (e) { if (e.target === box) close(); });
    document.body.appendChild(box);
    document.addEventListener("keydown", onKey, true);
    x.focus();
  }

  function downloadBlob(blob, name) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
  }

  /* Attestation du profil : Voir = aperçu intégré, Télécharger = fichier. */
  document.addEventListener("click", function (e) {
    if (!isAdmin()) return;
    var btn = e.target.closest && e.target.closest("#pfProfileView");
    if (!btn) return;
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    if (btn.disabled) return;
    btn.disabled = true;
    var sb = window.__sb;
    if (!sb) { btn.disabled = false; return; }
    sb.functions.invoke("afriflow-certificates", { body: { action: "profile_pdf", disposition: "inline" } })
      .then(function (r) {
        if (r.error || !(r.data instanceof Blob)) throw new Error("Réponse PDF indisponible");
        var blob = r.data.type === "application/pdf" ? r.data : new Blob([r.data], { type: "application/pdf" });
        open({
          title: "Mon attestation AfriFlow",
          blob: blob,
          onDownload: function () { downloadBlob(blob, "AfriFlow-attestation-de-profil.pdf"); }
        });
      })
      .catch(function (err) {
        if (window.toast) toast("Aperçu impossible : " + (err.message || err));
      })
      .finally(function () { btn.disabled = false; });
  }, true);

  /* Documents de l'espace connecté (Word / Excel / Design, synchronisés
     Dropbox) : un bouton « Voir » explicite à côté de « Télécharger ».
     L'aperçu clone le contenu de l'éditeur en lecture seule. */
  function previewWorkspaceDoc(card) {
    var nameEl = card.querySelector("b");
    var title = nameEl ? nameEl.textContent : "Document";
    card.click(); /* ouvre l'éditeur existant, droits inchangés */
    var tries = 0;
    (function poll() {
      var doc = document.getElementById("wDoc");
      var grid = document.querySelector("#viewHost .xlw");
      var design = document.querySelector("#viewHost canvas");
      var node = null;
      if (doc) { node = doc.cloneNode(true); node.removeAttribute("contenteditable"); node.id = ""; }
      else if (grid) {
        node = document.createElement("div");
        var table = document.createElement("table"); table.className = "afdv-table";
        grid.querySelectorAll("tbody tr").forEach(function (tr) {
          var row = document.createElement("tr"), has = false;
          tr.querySelectorAll("td input").forEach(function (input) {
            var td = document.createElement("td"); td.textContent = input.value; row.appendChild(td);
            if (input.value) has = true;
          });
          if (has) table.appendChild(row);
        });
        node.appendChild(table);
      } else if (design) {
        var img = document.createElement("img");
        try { img.src = design.toDataURL("image/png"); } catch (err) { img.alt = "Aperçu indisponible"; }
        img.className = "afdv-img"; node = img;
      }
      if (node) {
        open({
          title: title, htmlNode: node,
          onDownload: function () { var d = document.getElementById("wDl"); if (d) d.click(); }
        });
      } else if (++tries < 20) setTimeout(poll, 150);
      else open({ title: title, text: "Aperçu indisponible pour ce format. Le document reste ouvert derrière, ou utilisez Télécharger.",
        onDownload: function () { var d = document.getElementById("wDl"); if (d) d.click(); } });
    })();
  }

  function decorate() {
    if (!isAdmin()) return;
    document.querySelectorAll("[data-doc-open] .dact").forEach(function (act) {
      if (act.querySelector("[data-afdv-view]")) return;
      var dl = act.querySelector("[data-dl]");
      var view = document.createElement("button");
      view.type = "button"; view.textContent = "Voir"; view.setAttribute("data-afdv-view", "1");
      view.onclick = function (e) {
        e.preventDefault(); e.stopPropagation();
        var card = act.closest("[data-doc-open]");
        if (card) previewWorkspaceDoc(card);
      };
      act.insertBefore(view, dl || act.firstChild);
    });
  }
  new MutationObserver(decorate).observe(document.body, { childList: true, subtree: true });
  setInterval(decorate, 1500);
  window.AfriDocViewer = { open: open, close: close };
})();
