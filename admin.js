/* ============================================================================
   admin.js — Panneau d'administration Friends And Fries
   ============================================================================
   Sections :
     1. Bootstrap & garde d'accès (admin only)
     2. Gestion des onglets
     3. Modaux (open/close/confirm)
     4. Helpers uploader d'image (data-URL)
     5. Onglet Menu (plats)         : list / create / update / delete
     6. Onglet Événements           : list / create / update / delete
     7. Onglet Réclamations         : list / detail / repondre / statut / delete
   ============================================================================ */

/* =====================  1. Garde d'accès admin  ========================== */

(async function bootAdmin() {
  // Vérifie la session côté serveur (la navbar appelle déjà Auth.refresh,
  // mais on veut être sûr avant d'afficher la page).
  await Auth.refresh();
  if (!Auth.requireAdmin()) {
    // requireAdmin redirige déjà — on stoppe ici.
    document.body.innerHTML = '<div style="padding:40px;text-align:center;font-family:sans-serif">Redirection…</div>';
    return;
  }

  // Une fois la garde validée, on charge les 3 sections.
  Admin.init();
})();

/* =====================  Helpers UI génériques  =========================== */

function $(sel, root = document) { return root.querySelector(sel); }
function $$(sel, root = document) { return [...root.querySelectorAll(sel)]; }

function escapeHtml(str) {
  if (str === null || str === undefined) return "";
  return String(str)
    .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#039;");
}

function fmtPrix(n) {
  const v = Number(n) || 0;
  return v.toFixed(3).replace(".", ",") + " TND";
}

function fmtDate(iso) {
  if (!iso) return "—";
  const d = new Date(iso.replace(" ", "T"));
  if (isNaN(d)) return iso;
  return d.toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" })
       + " · "
       + d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}

/* =====================  Modaux  ========================================== */

const Modal = {
  open(id)  { $("#" + id)?.classList.add("open"); },
  close(id) { $("#" + id)?.classList.remove("open"); },
  closeAll(){ $$(".modal-backdrop").forEach(m => m.classList.remove("open")); }
};

// Fermeture sur clic backdrop ou bouton close
document.addEventListener("click", e => {
  if (e.target.classList.contains("modal-backdrop")) {
    e.target.classList.remove("open");
  }
  const closeBtn = e.target.closest("[data-close]");
  if (closeBtn) {
    Modal.close(closeBtn.dataset.close);
  }
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape") Modal.closeAll();
});

/**
 * Confirmation modale.
 * @returns {Promise<boolean>}
 */
function confirmAction({ title = "Confirmer", message = "Êtes-vous sûr ?", danger = true } = {}) {
  return new Promise(resolve => {
    $("#confirmTitle").textContent = title;
    $("#confirmMsg").textContent   = message;
    const yes = $("#btnConfirmYes");
    yes.className = "btn-admin " + (danger ? "btn-red" : "btn-gold");

    const onYes = () => {
      cleanup();
      Modal.close("confirmModal");
      resolve(true);
    };
    const onClose = () => {
      cleanup();
      resolve(false);
    };
    const cleanup = () => {
      yes.removeEventListener("click", onYes);
      $("#confirmModal").removeEventListener("transitionend", noop);
      $$("#confirmModal [data-close], #confirmModal .modal-close").forEach(b =>
        b.removeEventListener("click", onClose));
    };
    function noop(){}
    yes.addEventListener("click", onYes);
    $$("#confirmModal [data-close], #confirmModal .modal-close").forEach(b =>
      b.addEventListener("click", onClose, { once: true }));

    Modal.open("confirmModal");
  });
}

/* =====================  Uploader d'image  ================================ */
/**
 * Convertit le contenu d'un <input type=file> en data-URL.
 * Retourne null si pas de fichier.
 */
function fileToDataURL(file) {
  return new Promise((resolve, reject) => {
    if (!file) return resolve(null);
    if (file.size > 5 * 1024 * 1024) {
      return reject(new Error("Image trop lourde (max 5 Mo)."));
    }
    const reader = new FileReader();
    reader.onload  = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Lecture impossible."));
    reader.readAsDataURL(file);
  });
}

/**
 * Initialise un uploader (input file + placeholder + preview).
 * @param {object} opts {uploaderEl, inputEl, actionsEl, changeBtn, removeBtn}
 * @returns une API { setExisting(url), getDataUrl(), reset(), markRemoved() }
 */
function makeUploader({ uploaderEl, inputEl, actionsEl, changeBtn, removeBtn }) {
  let dataUrl = null;    // null = inchangé, "" = retiré, "data:..." = nouvelle image
  let isRemoved = false;

  function showPreview(src) {
    uploaderEl.classList.add("has-image");
    uploaderEl.innerHTML = "";
    uploaderEl.appendChild(inputEl);  // garder l'input
    const img = document.createElement("img");
    img.src = src;
    img.className = "img-preview";
    img.alt = "Aperçu";
    uploaderEl.appendChild(img);
    actionsEl.style.display = "flex";
  }
  function showPlaceholder(text = "Cliquez pour choisir une image") {
    uploaderEl.classList.remove("has-image");
    uploaderEl.innerHTML = "";
    uploaderEl.appendChild(inputEl);
    const ph = document.createElement("div");
    ph.className = "upload-placeholder";
    ph.innerHTML = `
      <span class="upload-icon">📷</span>
      <div><strong>${escapeHtml(text)}</strong></div>
      <div style="font-size:0.78rem;margin-top:4px">JPG, PNG ou WEBP — max 5 Mo</div>
    `;
    uploaderEl.appendChild(ph);
    actionsEl.style.display = "none";
  }

  inputEl.addEventListener("change", async () => {
    const f = inputEl.files?.[0];
    if (!f) return;
    try {
      const url = await fileToDataURL(f);
      dataUrl = url;
      isRemoved = false;
      showPreview(url);
    } catch (e) {
      showToast(e.message || "Image invalide.", "error");
      inputEl.value = "";
    }
  });

  changeBtn?.addEventListener("click", e => { e.preventDefault(); inputEl.click(); });
  removeBtn?.addEventListener("click", e => {
    e.preventDefault();
    inputEl.value = "";
    dataUrl = null;
    isRemoved = true;
    showPlaceholder();
  });

  return {
    setExisting(imgUrl) {
      dataUrl = null;
      isRemoved = false;
      inputEl.value = "";
      if (imgUrl) showPreview(imgUrl);
      else showPlaceholder();
    },
    getDataUrl() { return dataUrl; },        // null si pas de changement
    isRemoved()  { return isRemoved; },
    reset() {
      dataUrl = null;
      isRemoved = false;
      inputEl.value = "";
      showPlaceholder();
    }
  };
}

/* =====================  ADMIN — Orchestration  =========================== */

const Admin = {
  init() {
    // Onglets
    $$(".admin-tab").forEach(tab => {
      tab.addEventListener("click", () => {
        $$(".admin-tab").forEach(t => t.classList.remove("active"));
        $$(".admin-panel").forEach(p => p.classList.remove("active"));
        tab.classList.add("active");
        $("#panel-" + tab.dataset.panel).classList.add("active");
      });
    });

    AdminMenu.init();
    AdminEvents.init();
    AdminReclamations.init();

    // Charge en parallèle
    AdminMenu.load();
    AdminEvents.load();
    AdminReclamations.load();
  }
};

/* ========================================================================== */
/*                            MENU (PLATS)                                    */
/* ========================================================================== */

const AdminMenu = {
  data: [],
  uploader: null,

  init() {
    $("#btnAddPlat").addEventListener("click", () => this.openModal(null));
    $("#btnSavePlat").addEventListener("click", () => this.save());
    $("#menuSearch").addEventListener("input", () => this.render());
    $("#menuCategoryFilter").addEventListener("change", () => this.render());

    this.uploader = makeUploader({
      uploaderEl: $("#platImgUploader"),
      inputEl:    $("#platImgInput"),
      actionsEl:  $("#platImgActions"),
      changeBtn:  $("#platImgChange"),
      removeBtn:  $("#platImgRemove"),
    });
  },

  async load() {
    try {
      const { plats } = await ApiAdmin.menu.list();
      this.data = plats;
      $("#countMenu").textContent = plats.length;
      this.render();
    } catch (e) {
      $("#menuGrid").innerHTML = `<div class="admin-empty">Erreur : ${escapeHtml(e.error || "Chargement impossible.")}</div>`;
    }
  },

  render() {
    const grid = $("#menuGrid");
    const q    = ($("#menuSearch").value || "").toLowerCase().trim();
    const cat  = $("#menuCategoryFilter").value;

    let items = this.data;
    if (q)   items = items.filter(p => p.nom.toLowerCase().includes(q));
    if (cat) items = items.filter(p => p.categorie === cat);

    if (items.length === 0) {
      grid.innerHTML = `
        <div class="admin-empty" style="grid-column:1/-1">
          <span class="empty-icon">🍽️</span>
          <div>Aucun plat ne correspond à votre recherche.</div>
        </div>`;
      return;
    }

    grid.innerHTML = items.map(p => {
      const imgSrc = p.img ? `img menu/${encodeURIComponent(p.img)}` : "";
      const inactiveCls = p.actif ? "" : "inactive";
      const statusChip = p.actif
        ? `<span class="chip green">Actif</span>`
        : `<span class="chip red">Désactivé</span>`;
      return `
        <div class="admin-card ${inactiveCls}" data-id="${p.id}">
          ${imgSrc
            ? `<img class="card-img" src="${imgSrc}" alt="${escapeHtml(p.nom)}" onerror="this.outerHTML='<div class=\\'card-img-fallback\\'>🍽️</div>'"/>`
            : `<div class="card-img-fallback">🍽️</div>`}
          <div class="card-body">
            <h3 class="card-title">${escapeHtml(p.nom)}</h3>
            <div class="card-sub">${escapeHtml(p.categorie)}</div>
            <div class="card-meta">${statusChip}</div>
            <div class="card-price">${fmtPrix(p.prix)}</div>
            <div class="card-actions">
              <button class="btn-icon js-edit" data-id="${p.id}">✏️ Modifier</button>
              <button class="btn-icon danger js-del" data-id="${p.id}">🗑️</button>
            </div>
          </div>
        </div>`;
    }).join("");

    grid.querySelectorAll(".js-edit").forEach(b =>
      b.addEventListener("click", e => this.openModal(this.find(+e.currentTarget.dataset.id))));
    grid.querySelectorAll(".js-del").forEach(b =>
      b.addEventListener("click", e => this.delete(+e.currentTarget.dataset.id)));
  },

  find(id) { return this.data.find(p => p.id === id); },

  openModal(plat) {
    this.editing = plat;
    $("#platModalTitle").textContent = plat ? "Modifier le plat" : "Nouveau plat";
    $("#platId").value         = plat?.id || "";
    $("#platNom").value        = plat?.nom || "";
    $("#platCategorie").value  = plat?.categorie || "Plat principal";
    $("#platPrix").value       = plat?.prix ?? "";
    $("#platActif").value      = String(plat?.actif ?? 1);

    // Reset erreurs
    $$("#platModal .form-row").forEach(r => r.classList.remove("has-error"));

    // Image
    if (plat?.img) {
      this.uploader.setExisting(`img menu/${encodeURIComponent(plat.img)}`);
    } else {
      this.uploader.reset();
    }

    Modal.open("platModal");
  },

  async save() {
    const id        = +$("#platId").value || 0;
    const nom       = $("#platNom").value.trim();
    const categorie = $("#platCategorie").value;
    const prix      = parseFloat($("#platPrix").value);
    const actif     = +$("#platActif").value;
    const imageData = this.uploader.getDataUrl();

    // Validation client
    $$("#platModal .form-row").forEach(r => r.classList.remove("has-error"));
    let ok = true;
    if (!nom)          { $$("#platModal .form-row")[0].classList.add("has-error"); $("#platModal [data-error-for=platNom]").textContent  = "Nom requis."; ok = false; }
    if (isNaN(prix) || prix <= 0) {
      const r = $("#platPrix").closest(".form-row");
      r.classList.add("has-error");
      $("#platModal [data-error-for=platPrix]").textContent = "Prix invalide.";
      ok = false;
    }
    if (!ok) return;

    const payload = { nom, categorie, prix, actif };
    if (imageData) payload.image_data = imageData;

    try {
      const btn = $("#btnSavePlat");
      btn.disabled = true; btn.textContent = "Enregistrement…";

      if (id) {
        payload.id = id;
        await ApiAdmin.menu.update(payload);
        showToast("✓ Plat mis à jour.", "success");
      } else {
        await ApiAdmin.menu.create(payload);
        showToast("✓ Plat créé.", "success");
      }
      Modal.close("platModal");
      await this.load();
    } catch (e) {
      showToast("❌ " + (e.error || "Enregistrement impossible."), "error");
      // Affiche les erreurs de champ si présentes
      if (e.fields) {
        Object.entries(e.fields).forEach(([field, msg]) => {
          const elId = "plat" + field.charAt(0).toUpperCase() + field.slice(1);
          const input = document.getElementById(elId);
          input?.closest(".form-row")?.classList.add("has-error");
          const errEl = $(`#platModal [data-error-for="${elId}"]`);
          if (errEl) errEl.textContent = msg;
        });
      }
    } finally {
      const btn = $("#btnSavePlat");
      btn.disabled = false; btn.textContent = "Enregistrer";
    }
  },

  async delete(id) {
    const plat = this.find(id);
    if (!plat) return;
    const ok = await confirmAction({
      title: "Supprimer ce plat ?",
      message: `Voulez-vous vraiment supprimer "${plat.nom}" ?\nSi ce plat est présent dans des commandes existantes, il sera simplement désactivé (l'historique est préservé).`,
    });
    if (!ok) return;
    try {
      const res = await ApiAdmin.menu.delete(id);
      showToast(res.soft ? "⚠️ Plat désactivé (utilisé dans des commandes)." : "✓ Plat supprimé.", "success");
      await this.load();
    } catch (e) {
      showToast("❌ " + (e.error || "Suppression impossible."), "error");
    }
  }
};

/* ========================================================================== */
/*                              ÉVÉNEMENTS                                    */
/* ========================================================================== */

const AdminEvents = {
  data: [],
  uploader: null,

  init() {
    $("#btnAddEvent").addEventListener("click", () => this.openModal(null));
    $("#btnSaveEvent").addEventListener("click", () => this.save());
    $("#eventSearch").addEventListener("input", () => this.render());

    this.uploader = makeUploader({
      uploaderEl: $("#eventImgUploader"),
      inputEl:    $("#eventImgInput"),
      actionsEl:  $("#eventImgActions"),
      changeBtn:  $("#eventImgChange"),
      removeBtn:  $("#eventImgRemove"),
    });
  },

  async load() {
    try {
      const { events } = await ApiAdmin.events.list();
      this.data = events;
      $("#countEvents").textContent = events.length;
      this.render();
    } catch (e) {
      $("#eventGrid").innerHTML = `<div class="admin-empty">Erreur : ${escapeHtml(e.error || "Chargement impossible.")}</div>`;
    }
  },

  render() {
    const grid = $("#eventGrid");
    const q    = ($("#eventSearch").value || "").toLowerCase().trim();

    let items = this.data;
    if (q) items = items.filter(ev =>
      ev.nom.toLowerCase().includes(q) || ev.id.toLowerCase().includes(q));

    if (items.length === 0) {
      grid.innerHTML = `
        <div class="admin-empty" style="grid-column:1/-1">
          <span class="empty-icon">🎉</span>
          <div>Aucun événement.</div>
        </div>`;
      return;
    }

    grid.innerHTML = items.map(ev => {
      const imgSrc = ev.image ? `events/${encodeURIComponent(ev.image)}` : "";
      const fillRatio = ev.places_total
        ? Math.round((ev.places_total - ev.places_restantes) / ev.places_total * 100)
        : 0;
      const fillChip = fillRatio === 0
        ? `<span class="chip gray">0 réservation</span>`
        : fillRatio >= 100
          ? `<span class="chip red">Complet</span>`
          : `<span class="chip ${fillRatio > 70 ? 'orange' : 'blue'}">${ev.nb_reservations} réservations · ${fillRatio}%</span>`;
      const prixChip = ev.prix > 0
        ? `<span class="chip">${fmtPrix(ev.prix)}</span>`
        : `<span class="chip green">Gratuit</span>`;

      return `
        <div class="admin-card" data-id="${escapeHtml(ev.id)}">
          ${imgSrc
            ? `<img class="card-img" src="${imgSrc}" alt="${escapeHtml(ev.nom)}" onerror="this.outerHTML='<div class=\\'card-img-fallback\\'>🎉</div>'"/>`
            : `<div class="card-img-fallback">🎉</div>`}
          <div class="card-body">
            <h3 class="card-title">${escapeHtml(ev.nom)}</h3>
            <div class="card-sub">${escapeHtml(ev.date_event)}</div>
            <div class="card-meta">
              ${prixChip}
              ${fillChip}
              <span class="chip gray">${ev.places_restantes}/${ev.places_total} places</span>
            </div>
            <div class="card-actions">
              <button class="btn-icon js-edit-ev" data-id="${escapeHtml(ev.id)}">✏️ Modifier</button>
              <button class="btn-icon danger js-del-ev" data-id="${escapeHtml(ev.id)}">🗑️</button>
            </div>
          </div>
        </div>`;
    }).join("");

    grid.querySelectorAll(".js-edit-ev").forEach(b =>
      b.addEventListener("click", e => this.openModal(this.find(e.currentTarget.dataset.id))));
    grid.querySelectorAll(".js-del-ev").forEach(b =>
      b.addEventListener("click", e => this.delete(e.currentTarget.dataset.id)));
  },

  find(id) { return this.data.find(e => e.id === id); },

  openModal(ev) {
    this.editing = ev;
    $("#eventModalTitle").textContent = ev ? "Modifier l'événement" : "Nouvel événement";
    $("#eventEditingId").value = ev?.id || "";
    $("#eventId").value     = ev?.id || "";
    $("#eventId").disabled  = !!ev;        // non modifiable en édition
    $("#eventNom").value    = ev?.nom || "";
    $("#eventDate").value   = ev?.date_event || "";
    $("#eventPrix").value   = ev?.prix ?? 0;
    $("#eventPlaces").value = ev?.places_total ?? 50;

    $$("#eventModal .form-row").forEach(r => r.classList.remove("has-error"));

    if (ev?.image) {
      this.uploader.setExisting(`events/${encodeURIComponent(ev.image)}`);
    } else {
      this.uploader.reset();
    }

    Modal.open("eventModal");
  },

  async save() {
    const editing      = $("#eventEditingId").value;
    const id           = $("#eventId").value.trim();
    const nom          = $("#eventNom").value.trim();
    const date_event   = $("#eventDate").value.trim();
    const prix         = parseFloat($("#eventPrix").value) || 0;
    const places_total = parseInt($("#eventPlaces").value, 10) || 0;
    const imageData    = this.uploader.getDataUrl();

    // Validation
    $$("#eventModal .form-row").forEach(r => r.classList.remove("has-error"));
    let ok = true;
    const setErr = (inputId, msg) => {
      const el = document.getElementById(inputId);
      el?.closest(".form-row")?.classList.add("has-error");
      const errEl = $(`#eventModal [data-error-for="${inputId}"]`);
      if (errEl) errEl.textContent = msg;
      ok = false;
    };
    if (!editing && !/^[a-z0-9_-]{2,40}$/i.test(id)) setErr("eventId", "Identifiant invalide.");
    if (!nom)                                         setErr("eventNom", "Nom requis.");
    if (!date_event)                                  setErr("eventDate", "Date requise.");
    if (prix < 0)                                     setErr("eventPrix", "Prix invalide.");
    if (places_total < 1)                             setErr("eventPlaces", "Au moins 1 place.");
    if (!ok) return;

    const payload = { id, nom, date_event, prix, places_total };
    if (imageData) payload.image_data = imageData;

    try {
      const btn = $("#btnSaveEvent");
      btn.disabled = true; btn.textContent = "Enregistrement…";

      if (editing) {
        await ApiAdmin.events.update(payload);
        showToast("✓ Événement mis à jour.", "success");
      } else {
        await ApiAdmin.events.create(payload);
        showToast("✓ Événement créé.", "success");
      }
      Modal.close("eventModal");
      await this.load();
    } catch (e) {
      showToast("❌ " + (e.error || "Enregistrement impossible."), "error");
      if (e.fields) {
        Object.entries(e.fields).forEach(([field, msg]) => {
          const fieldMap = { id: "eventId", nom: "eventNom", date_event: "eventDate", prix: "eventPrix", places_total: "eventPlaces" };
          const elId = fieldMap[field] || field;
          setErr && document.getElementById(elId)?.closest(".form-row")?.classList.add("has-error");
          const errEl = $(`#eventModal [data-error-for="${elId}"]`);
          if (errEl) errEl.textContent = msg;
        });
      }
    } finally {
      const btn = $("#btnSaveEvent");
      btn.disabled = false; btn.textContent = "Enregistrer";
    }
  },

  async delete(id) {
    const ev = this.find(id);
    if (!ev) return;
    const ok = await confirmAction({
      title: "Supprimer cet événement ?",
      message: `"${ev.nom}" sera supprimé ainsi que toutes les réservations associées (${ev.nb_reservations}). Cette action est irréversible.`,
    });
    if (!ok) return;
    try {
      await ApiAdmin.events.delete(id);
      showToast("✓ Événement supprimé.", "success");
      await this.load();
    } catch (e) {
      showToast("❌ " + (e.error || "Suppression impossible."), "error");
    }
  }
};

/* ========================================================================== */
/*                            RÉCLAMATIONS                                    */
/* ========================================================================== */

const AdminReclamations = {
  data: [],
  current: null,    // réclamation actuellement ouverte dans le modal

  init() {
    $("#recSearch").addEventListener("input", () => this.refresh());
    $("#recStatutFilter").addEventListener("change", () => this.refresh());
    $("#btnDeleteRec").addEventListener("click", () => this.deleteCurrent());

    // Debounce simple sur la recherche
    let t = null;
    $("#recSearch").addEventListener("input", e => {
      clearTimeout(t);
      t = setTimeout(() => this.refresh(), 250);
    });
  },

  async load() { return this.refresh(); },

  async refresh() {
    const q      = $("#recSearch").value.trim();
    const statut = $("#recStatutFilter").value;
    const params = {};
    if (q)      params.q      = q;
    if (statut) params.statut = statut;

    $("#recTbody").innerHTML = `<tr><td colspan="8" class="admin-loading">Chargement…</td></tr>`;
    try {
      const { reclamations } = await ApiAdmin.reclamations.list(params);
      this.data = reclamations;
      $("#countRec").textContent = reclamations.length;
      this.render();
    } catch (e) {
      $("#recTbody").innerHTML = `<tr><td colspan="8" class="admin-empty">Erreur : ${escapeHtml(e.error || "Chargement impossible.")}</td></tr>`;
    }
  },

  render() {
    const tbody = $("#recTbody");
    if (this.data.length === 0) {
      tbody.innerHTML = `
        <tr><td colspan="8" class="admin-empty">
          <span class="empty-icon">💬</span>
          <div>Aucune réclamation pour ces critères.</div>
        </td></tr>`;
      return;
    }

    const statutChip = s => {
      if (s === "Résolu") return `<span class="chip green">✓ Résolu</span>`;
      if (s === "Fermé")  return `<span class="chip gray">✕ Fermé</span>`;
      return `<span class="chip orange">⏳ En cours</span>`;
    };
    const prioChip = p => {
      if (p === "Critique") return `<span class="chip red">🔥 Critique</span>`;
      if (p === "Urgent")   return `<span class="chip orange">⚠ Urgent</span>`;
      return `<span class="chip gray">Normale</span>`;
    };
    const typeChip = t => {
      if (t === "Suggestion") return `<span class="chip blue">💡 ${escapeHtml(t)}</span>`;
      if (t === "Question")   return `<span class="chip">❓ ${escapeHtml(t)}</span>`;
      return `<span class="chip orange">📢 ${escapeHtml(t)}</span>`;
    };

    tbody.innerHTML = this.data.map(r => `
      <tr data-id="${r.id}">
        <td class="num-resa">${escapeHtml(r.num_reclamation)}</td>
        <td>${typeChip(r.type)}</td>
        <td>
          <div style="font-weight:600">${escapeHtml(r.nom)}</div>
          <div style="font-size:0.78rem;color:#7a7368">${escapeHtml(r.email)}</div>
        </td>
        <td class="col-hide-mobile">${escapeHtml(r.sujet)}</td>
        <td class="col-hide-mobile">${prioChip(r.priorite)}</td>
        <td>${statutChip(r.statut)} ${r.nb_reponses > 0 ? `<span class="chip blue" title="${r.nb_reponses} réponse(s)">💬 ${r.nb_reponses}</span>` : ""}</td>
        <td class="col-hide-mobile" style="font-size:0.85rem;color:#7a7368">${fmtDate(r.created_at)}</td>
        <td><div class="row-actions">
          <button class="btn-icon js-view-rec" data-id="${r.id}">👁 Voir</button>
        </div></td>
      </tr>
    `).join("");

    tbody.querySelectorAll(".js-view-rec").forEach(b =>
      b.addEventListener("click", e => {
        e.stopPropagation();
        this.openDetail(+e.currentTarget.dataset.id);
      })
    );
    tbody.querySelectorAll("tr").forEach(tr =>
      tr.addEventListener("click", () => this.openDetail(+tr.dataset.id))
    );
  },

  async openDetail(id) {
    this.current = null;
    $("#recModalBody").innerHTML = `<div class="admin-loading">Chargement…</div>`;
    Modal.open("recModal");

    try {
      const { reclamation, reponses } = await ApiAdmin.reclamations.detail(id);
      this.current = reclamation;
      this.renderDetail(reclamation, reponses);
    } catch (e) {
      $("#recModalBody").innerHTML = `<div class="admin-empty">❌ ${escapeHtml(e.error || "Erreur.")}</div>`;
    }
  },

  renderDetail(rec, reponses) {
    $("#recModalTitle").textContent = `${rec.num_reclamation} — ${rec.sujet}`;

    const statutColor = rec.statut === "Résolu" ? "green"
                      : rec.statut === "Fermé"  ? "gray" : "orange";
    const prioritColor = rec.priorite === "Critique" ? "red"
                       : rec.priorite === "Urgent"    ? "orange" : "gray";

    const reponsesHtml = reponses && reponses.length
      ? reponses.map(r => `
          <div class="reponse-item">
            <div class="reponse-meta">
              <strong>${escapeHtml(r.admin_nom)}</strong> · ${fmtDate(r.created_at)}
            </div>
            <div class="reponse-msg">${escapeHtml(r.message)}</div>
          </div>`).join("")
      : `<div style="color:#7a7368;font-size:0.9rem">Aucune réponse pour le moment.</div>`;

    $("#recModalBody").innerHTML = `
      <div class="recla-info-row">
        <div class="info-item">
          <span class="info-label">Type</span>
          <span class="info-value">${escapeHtml(rec.type)}</span>
        </div>
        <div class="info-item">
          <span class="info-label">Priorité</span>
          <span class="info-value"><span class="chip ${prioritColor}">${escapeHtml(rec.priorite)}</span></span>
        </div>
        <div class="info-item">
          <span class="info-label">Client</span>
          <span class="info-value">${escapeHtml(rec.nom)}<br><a href="mailto:${escapeHtml(rec.email)}" style="font-size:0.85rem">${escapeHtml(rec.email)}</a></span>
        </div>
        <div class="info-item">
          <span class="info-label">Date de l'incident</span>
          <span class="info-value">${rec.date_probleme ? escapeHtml(rec.date_probleme) : "—"}</span>
        </div>
        ${rec.reference ? `
        <div class="info-item">
          <span class="info-label">Référence</span>
          <span class="info-value" style="font-family:monospace">${escapeHtml(rec.reference)}</span>
        </div>` : ""}
        <div class="info-item">
          <span class="info-label">Reçue le</span>
          <span class="info-value">${fmtDate(rec.created_at)}</span>
        </div>
      </div>

      <div>
        <span class="info-label" style="font-size:0.75rem;color:#7a7368;text-transform:uppercase;letter-spacing:0.5px;font-weight:700;display:block;margin-bottom:6px">Message</span>
        <div class="recla-message">${escapeHtml(rec.message)}</div>
      </div>

      <div class="recla-reponses">
        <h3>Réponses (${reponses ? reponses.length : 0})</h3>
        ${reponsesHtml}
      </div>

      <div class="form-row">
        <label for="recRepMsg">Répondre au client</label>
        <textarea id="recRepMsg" rows="4" placeholder="Tapez votre réponse ici..." maxlength="1000"></textarea>
        <div class="form-help">Envoyer une réponse passera la réclamation à "Résolu" automatiquement (si elle est encore en cours).</div>
      </div>

      <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
        <button class="btn-admin btn-gold" id="btnSendRep">📤 Envoyer la réponse</button>
        <div style="flex:1"></div>
        <label style="font-size:0.85rem;color:#7a7368">Changer le statut :</label>
        <select class="admin-select" id="recChangeStatut" style="min-width:auto;padding:8px 12px;font-size:0.88rem">
          <option value="En cours de traitement" ${rec.statut === "En cours de traitement" ? "selected" : ""}>⏳ En cours</option>
          <option value="Résolu"                 ${rec.statut === "Résolu" ? "selected" : ""}>✓ Résolu</option>
          <option value="Fermé"                  ${rec.statut === "Fermé"  ? "selected" : ""}>✕ Fermé</option>
        </select>
        <button class="btn-admin btn-ghost" id="btnApplyStatut">Appliquer</button>
      </div>
    `;

    $("#btnSendRep").addEventListener("click",   () => this.sendReponse());
    $("#btnApplyStatut").addEventListener("click", () => this.applyStatut());
  },

  async sendReponse() {
    if (!this.current) return;
    const msg = $("#recRepMsg").value.trim();
    if (msg.length < 2) {
      showToast("Tapez un message avant d'envoyer.", "error");
      return;
    }
    try {
      const btn = $("#btnSendRep");
      btn.disabled = true; btn.textContent = "Envoi…";
      await ApiAdmin.reclamations.repondre(this.current.id, msg);
      showToast("✓ Réponse envoyée au client.", "success");
      // Recharge le détail (pour afficher la nouvelle réponse)
      await this.openDetail(this.current.id);
      await this.refresh();    // met aussi à jour la liste (statut, nb_reponses)
    } catch (e) {
      showToast("❌ " + (e.error || "Envoi impossible."), "error");
      const btn = $("#btnSendRep");
      btn.disabled = false; btn.textContent = "📤 Envoyer la réponse";
    }
  },

  async applyStatut() {
    if (!this.current) return;
    const newStatut = $("#recChangeStatut").value;
    if (newStatut === this.current.statut) {
      showToast("Statut déjà à cette valeur.", "info");
      return;
    }
    try {
      await ApiAdmin.reclamations.updateStatut(this.current.id, newStatut);
      this.current.statut = newStatut;
      showToast("✓ Statut mis à jour.", "success");
      await this.refresh();
    } catch (e) {
      showToast("❌ " + (e.error || "Mise à jour impossible."), "error");
    }
  },

  async deleteCurrent() {
    if (!this.current) return;
    const ok = await confirmAction({
      title: "Supprimer cette réclamation ?",
      message: `La réclamation ${this.current.num_reclamation} sera définitivement supprimée, ainsi que toutes ses réponses.`,
    });
    if (!ok) return;
    try {
      await ApiAdmin.reclamations.delete(this.current.id);
      showToast("✓ Réclamation supprimée.", "success");
      Modal.close("recModal");
      this.current = null;
      await this.refresh();
    } catch (e) {
      showToast("❌ " + (e.error || "Suppression impossible."), "error");
    }
  }
};
