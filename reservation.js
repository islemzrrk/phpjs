/* =====================================================================
   RESERVATION.JS — Friends and Fries
   Flux : 4 étapes
     1) Infos (nom, email, téléphone)
     2) Date / heure / durée / personnes
     3) PLAN DE SALLE : grille des 15 tables avec statut live, choix par clic
     4) Confirmation
   ===================================================================== */
(function () {
  "use strict";

  // --- État global de la réservation en cours
  const state = {
    nom: "", email: "", tel: "",
    date: "", heure: "", duree: 90, personnes: 2,
    note: "",
    tableId: null,        // table sélectionnée dans le plan
    tableData: null,      // {id, capacite, emplacement}
    statusData: null,     // dernière réponse de tables_status
  };

  // ===================================================================
  // INITIALISATION
  // ===================================================================
  document.addEventListener("DOMContentLoaded", init);

  async function init() {
    // Date minimale = aujourd'hui
    const dateInput = document.getElementById("resDate");
    if (dateInput) {
      const today = new Date().toISOString().split("T")[0];
      dateInput.min = today;
      dateInput.value = today;
    }

    // Pré-remplir si l'utilisateur est connecté
    try {
      const me = await ApiAuth.me();
      if (me.loggedIn && me.client) {
        _set("resNom",   me.client.nom || "");
        _set("resEmail", me.client.email || "");
        _set("resTel",   me.client.telephone || "");
      }
    } catch (e) { /* pas connecté, on continue */ }

    // Boutons
    document.getElementById("btnStep1")?.addEventListener("click", onStep1Next);
    document.getElementById("btnBack1")?.addEventListener("click", () => goStep(1));
    document.getElementById("btnStep2")?.addEventListener("click", onStep2Next);
    document.getElementById("btnBack2")?.addEventListener("click", () => goStep(2));
    document.getElementById("btnConfirmReservation")?.addEventListener("click", onConfirm);
    document.getElementById("btnNewReservation")?.addEventListener("click", onNewReservation);

    loadHistory();
  }

  // ===================================================================
  // ÉTAPE 1 → 2
  // ===================================================================
  function onStep1Next() {
    const nom   = document.getElementById("resNom").value.trim();
    const email = document.getElementById("resEmail").value.trim();
    const tel   = document.getElementById("resTel").value.trim();

    ["resNom","resEmail","resTel"].forEach(id =>
      document.getElementById(id).classList.remove("error"));

    if (nom.length < 2) {
      document.getElementById("resNom").classList.add("error");
      return alert("Veuillez entrer votre nom complet.");
    }
    if (!email && !tel) {
      document.getElementById("resEmail").classList.add("error");
      return alert("Veuillez renseigner un email OU un téléphone.");
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      document.getElementById("resEmail").classList.add("error");
      return alert("Email invalide.");
    }
    if (tel && !/^(\+216|00216)?[\s\-]?[2-9]\d{7}$/.test(tel.replace(/\s/g,""))) {
      document.getElementById("resTel").classList.add("error");
      return alert("Téléphone tunisien invalide. Ex : +216 22 123 456");
    }

    state.nom = nom; state.email = email; state.tel = tel;
    goStep(2);
  }

  // ===================================================================
  // ÉTAPE 2 → 3  (charger le plan de salle)
  // ===================================================================
  async function onStep2Next() {
    const date      = document.getElementById("resDate").value;
    const heure     = document.getElementById("resHeure").value;
    const duree     = parseInt(document.getElementById("resDuree").value, 10);
    const personnes = parseInt(document.getElementById("resPersonnes").value, 10);
    const note      = document.getElementById("resNote").value.trim();

    ["resDate","resHeure"].forEach(id =>
      document.getElementById(id).classList.remove("error"));

    if (!date) {
      document.getElementById("resDate").classList.add("error");
      return alert("Choisissez une date.");
    }
    if (!heure) {
      document.getElementById("resHeure").classList.add("error");
      return alert("Choisissez une heure.");
    }
    const dt = new Date(`${date}T${heure}`);
    if (dt <= new Date()) {
      document.getElementById("resDate").classList.add("error");
      return alert("La date/heure choisie est déjà passée.");
    }

    state.date = date;
    state.heure = heure;
    state.duree = duree;
    state.personnes = personnes;
    state.note = note;
    state.tableId = null;
    state.tableData = null;

    goStep(3);
    await loadSalle();
  }

  // ===================================================================
  // PLAN DE SALLE
  // ===================================================================
  async function loadSalle() {
    const plan      = document.getElementById("sallePlan");
    const stats     = document.getElementById("salleStats");
    const subtitle  = document.getElementById("salleSubtitle");
    const infoCard  = document.getElementById("tableInfoCard");
    const unavail   = document.getElementById("unavailWrap");

    infoCard.style.display = "none";
    unavail.innerHTML = "";
    stats.innerHTML = "";
    plan.innerHTML = '<div class="salle-loading">Chargement du plan de salle</div>';

    try {
      const data = await ApiReservation.tablesStatus({
        date: state.date,
        heure: state.heure,
        duree: state.duree,
        personnes: state.personnes,
      });
      state.statusData = data;

      subtitle.innerHTML =
        `Le <strong>${formatDateFR(data.date)}</strong> de <strong>${data.heure}</strong> ` +
        `à <strong>${data.fin}</strong> · ${data.personnes} pers. · ` +
        `<strong>${data.stats.libres}</strong> table(s) libre(s) sur ${data.stats.total}`;

      // Grouper par emplacement
      const groupes = {};
      data.tables.forEach(t => {
        if (!groupes[t.emplacement]) groupes[t.emplacement] = [];
        groupes[t.emplacement].push(t);
      });

      let html = "";
      const ordreZones = ["Salle principale", "Terrasse", "Salle VIP"];
      const zonesAll = ordreZones.concat(
        Object.keys(groupes).filter(z => !ordreZones.includes(z))
      );

      zonesAll.forEach(zone => {
        if (!groupes[zone]) return;
        html += `<div class="salle-zone">`;
        html += `<div class="salle-zone-titre">${zone}</div>`;
        html += `<div class="salle-grille">`;
        groupes[zone].forEach(t => html += tableHTML(t));
        html += `</div></div>`;
      });

      html += `<div class="salle-entree">— Entrée —</div>`;
      plan.innerHTML = html;

      stats.innerHTML =
        `<div>✅ <span class="ss-val">${data.stats.libres}</span> libre(s)</div>` +
        `<div>🔴 <span class="ss-val">${data.stats.occupees}</span> occupée(s)</div>` +
        (data.stats.trop_petites > 0
          ? `<div>⚪ <span class="ss-val">${data.stats.trop_petites}</span> trop petite(s)</div>`
          : "");

      // Si aucune table libre, afficher des suggestions
      if (data.stats.libres === 0) {
        await showNoTableAvailable();
      }

      // Listener sur les tables libres
      plan.querySelectorAll(".table-btn.libre").forEach(btn => {
        btn.addEventListener("click", () => selectTable(parseInt(btn.dataset.id, 10)));
      });

    } catch (err) {
      const msg = (err && err.error) || err.message || "Impossible de charger le plan.";
      const extra = (err && err.rawResponse) ? `<pre style="font-size:11px;margin-top:8px;opacity:.7;white-space:pre-wrap;word-break:break-all">${escapeHtml(err.rawResponse)}</pre>` : "";
      const hint = (err && err.network)
        ? `<p style="margin-top:8px;opacity:.8;font-size:13px">💡 Vérifiez que XAMPP est démarré (Apache + MySQL) et que la base <strong>friends_and_fries</strong> est importée.</p>`
        : (err && err.httpStatus >= 500)
          ? `<p style="margin-top:8px;opacity:.8;font-size:13px">💡 Erreur PHP côté serveur — ouvrez <strong>F12 → Console</strong> pour voir les détails.</p>`
          : `<p style="margin-top:8px;opacity:.8;font-size:13px">💡 ${escapeHtml(msg)}</p>`;
      plan.innerHTML =
        `<div class="unavail-box"><h4>Erreur</h4><p>${escapeHtml(msg)}</p>${hint}${extra}</div>`;
    }
  }

  function tableHTML(t) {
    const cls = t.statut; // libre | occupee | trop_petite
    let tooltip = "";
    let icone = "🪑";

    if (t.statut === "occupee" && t.conflit) {
      tooltip = `Occupée de ${t.conflit.heure} à ${t.conflit.fin}`;
    } else if (t.statut === "trop_petite") {
      tooltip = `Capacité ${t.capacite} pers. — trop petite pour ${state.personnes}`;
    } else {
      tooltip = `Table libre — ${t.capacite} places — ${t.emplacement}`;
    }
    if (t.capacite >= 8) icone = "👑";

    return `
      <button type="button" class="table-btn ${cls}"
              data-id="${t.id}"
              data-tooltip="${escapeHtml(tooltip)}"
              ${t.statut !== "libre" ? "disabled" : ""}>
        <span class="tb-icone">${icone}</span>
        <span class="tb-num">T${t.id}</span>
        <span class="tb-cap">${t.capacite} pers.</span>
      </button>`;
  }

  function selectTable(id) {
    state.tableId = id;
    const t = state.statusData.tables.find(x => x.id === id);
    state.tableData = t;

    // Visuel
    document.querySelectorAll(".table-btn").forEach(b =>
      b.classList.toggle("selected", parseInt(b.dataset.id,10) === id));

    // Encart info
    const card = document.getElementById("tableInfoCard");
    document.getElementById("ticTitre").textContent =
      `Table ${t.id} — ${t.capacite} places (${t.emplacement})`;
    document.getElementById("ticDetail").textContent =
      `${formatDateFR(state.date)} de ${state.heure} à ${state.statusData.fin}` +
      `   ·   ${state.personnes} pers.   ·   ${dureeLabel(state.duree)}`;
    card.style.display = "flex";
    card.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  async function showNoTableAvailable() {
    const wrap = document.getElementById("unavailWrap");
    let html = `
      <div class="unavail-box">
        <h4>Aucune table libre à cet horaire</h4>
        <p>Voici les prochains créneaux pour lesquels au moins une table accueillant
           ${state.personnes} personne(s) est disponible :</p>
        <div class="unavail-slots" id="suggSlots">
          <span style="color:var(--text-muted);font-size:0.85rem">Recherche en cours…</span>
        </div>
      </div>`;
    wrap.innerHTML = html;

    // On utilise check.php en attribution auto pour récupérer des suggestions
    try {
      const r = await ApiReservation.check({
        table: 0,
        date: state.date,
        heure: state.heure,
        duree: state.duree,
        personnes: state.personnes,
      });
      const slotsContainer = document.getElementById("suggSlots");
      const slots = (r && r.suggestions) || [];
      if (!slots.length) {
        slotsContainer.innerHTML =
          `<span style="color:var(--text-muted);font-size:0.85rem">
           Aucun créneau libre dans les 7 prochains jours.</span>`;
      } else {
        slotsContainer.innerHTML = slots.map(s =>
          `<button type="button" class="unavail-slot"
                   data-date="${s.date}" data-heure="${s.heure}">
             ${labelSlot(s)}
           </button>`).join("");
        slotsContainer.querySelectorAll(".unavail-slot").forEach(btn => {
          btn.addEventListener("click", () => {
            document.getElementById("resDate").value  = btn.dataset.date;
            document.getElementById("resHeure").value = btn.dataset.heure;
            state.date  = btn.dataset.date;
            state.heure = btn.dataset.heure;
            loadSalle();
          });
        });
      }
    } catch (e) { /* silent */ }
  }

  // ===================================================================
  // ÉTAPE 3 → 4 : créer la réservation
  // ===================================================================
  async function onConfirm() {
    if (!state.tableId) return alert("Choisissez d'abord une table dans le plan.");

    const btn = document.getElementById("btnConfirmReservation");
    btn.disabled = true;
    btn.textContent = "Enregistrement…";

    try {
      // Vérifier la connexion
      const me = await ApiAuth.me();
      if (!me.loggedIn) {
        alert("Vous devez être connecté pour confirmer la réservation.");
        window.location.href = "login.html";
        return;
      }

      const res = await ApiReservation.create({
        nom:       state.nom,
        email:     state.email,
        telephone: state.tel,
        date:      state.date,
        heure:     state.heure,
        duree:     state.duree,
        personnes: state.personnes,
        table:     state.tableId,
        note:      state.note,
      });

      showConfirmation(res.reservation);
      goStep(4);
      loadHistory();

    } catch (err) {
      // Si la table vient d'être prise entre-temps
      if (err && err.suggestions) {
        alert((err.error || "Conflit détecté.") + "\nLe plan va être rafraîchi.");
        await loadSalle();
      } else if (err && err.fields) {
        const msgs = Object.values(err.fields).join("\n");
        alert((err.error || "Données invalides.") + "\n" + msgs);
      } else {
        alert((err && err.error) || (err && err.message) || "Erreur lors de la réservation.");
      }
    } finally {
      btn.disabled = false;
      btn.textContent = "Confirmer la réservation ✓";
    }
  }

  function showConfirmation(r) {
    document.getElementById("resConfirmMsg").innerHTML =
      `Merci <strong>${escapeHtml(r.nom)}</strong> ! Votre réservation est confirmée.
       <br/>Numéro : <strong style="color:var(--gold)">${r.num_reservation}</strong>`;

    const dt = document.getElementById("resConfirmDetails");
    const finStr = computeFin(r.heure_resa, parseInt(r.duree_minutes,10));
    dt.innerHTML = `
      <div class="res-detail-row"><span>Date</span><span>${formatDateFR(r.date_resa)}</span></div>
      <div class="res-detail-row"><span>Horaires</span><span>${r.heure_resa} → ${finStr}</span></div>
      <div class="res-detail-row"><span>Durée</span><span>${dureeLabel(r.duree_minutes)}</span></div>
      <div class="res-detail-row"><span>Table</span><span>T${r.table_id} (${r.capacite} pers.) — ${escapeHtml(r.emplacement||"")}</span></div>
      <div class="res-detail-row"><span>Personnes</span><span>${r.nb_personnes}</span></div>
      ${r.remarque ? `<div class="res-detail-row"><span>Remarque</span><span>${escapeHtml(r.remarque)}</span></div>` : ""}
    `;
  }

  function onNewReservation() {
    state.tableId = null;
    state.tableData = null;
    _set("resNote", "");
    goStep(1);
  }

  // ===================================================================
  // HISTORIQUE
  // ===================================================================
  async function loadHistory() {
    const wrap = document.getElementById("resHistory");
    if (!wrap) return;

    try {
      const me = await ApiAuth.me();
      if (!me.loggedIn) {
        wrap.innerHTML = `<p class="res-no-history">Connectez-vous pour voir vos réservations.</p>`;
        return;
      }
      const list = await ApiReservation.list();
      if (!list.reservations || !list.reservations.length) {
        wrap.innerHTML = `<p class="res-no-history">Aucune réservation pour le moment.</p>`;
        return;
      }
      wrap.innerHTML = list.reservations.slice(0, 5).map(r => `
        <div class="res-history-item">
          <div class="rh-num">${r.num_reservation}</div>
          <div class="rh-detail">
            ${formatDateFR(r.date_resa)} · ${r.heure_resa.substring(0,5)} ·
            T${r.table_id} · ${r.nb_personnes} pers.
          </div>
        </div>`).join("");
    } catch (e) {
      wrap.innerHTML = `<p class="res-no-history">Historique indisponible.</p>`;
    }
  }

  // ===================================================================
  // UTILITAIRES
  // ===================================================================
  function goStep(n) {
    for (let i = 1; i <= 4; i++) {
      document.getElementById("formStep" + i)?.classList.toggle("hidden", i !== n);
      const ind = document.getElementById("step" + i + "Ind");
      if (ind) {
        ind.classList.toggle("active", i === n);
        ind.classList.toggle("done", i < n);
      }
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function _set(id, val) { const el = document.getElementById(id); if (el) el.value = val; }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, c => ({
      "&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"
    }[c]));
  }

  function dureeLabel(minutes) {
    minutes = parseInt(minutes, 10);
    const h = Math.floor(minutes / 60), m = minutes % 60;
    if (h === 0) return `${m} min`;
    if (m === 0) return `${h} h`;
    return `${h} h ${m}`;
  }

  function formatDateFR(d) {
    try {
      const dt = new Date(d + "T00:00:00");
      return dt.toLocaleDateString("fr-FR", {
        weekday: "long", day: "numeric", month: "long", year: "numeric"
      });
    } catch { return d; }
  }

  function computeFin(heureDeb, dureeMin) {
    const [h, m] = heureDeb.split(":").map(Number);
    const total = h * 60 + m + parseInt(dureeMin,10);
    const fh = Math.floor(total / 60) % 24;
    const fm = total % 60;
    return `${String(fh).padStart(2,"0")}:${String(fm).padStart(2,"0")}`;
  }

  function labelSlot(s) {
    const dt = new Date(s.date + "T00:00:00");
    const today = new Date(); today.setHours(0,0,0,0);
    const diff = Math.round((dt - today) / 86400000);
    let prefix;
    if (diff === 0) prefix = "aujourd'hui";
    else if (diff === 1) prefix = "demain";
    else prefix = dt.toLocaleDateString("fr-FR", {weekday:"long", day:"numeric", month:"long"});
    return `${prefix} à ${s.heure}`;
  }

})();
