/* ============================================================================
   reclamation.js — envoi via /api/reclamations/create.php
   ============================================================================ */

document.addEventListener("DOMContentLoaded", async () => {
  if (!Auth.isLogged()) requireAuth();

  const client = Auth.get();
  if (client) {
    _setVal("recNom",   client.nom   || "");
    _setVal("recEmail", client.email || "");
  }
  _setVal("recDate", new Date().toISOString().split("T")[0]);
  const dateInput = document.getElementById("recDate");
  if (dateInput) dateInput.max = new Date().toISOString().split("T")[0];

  const PLACEHOLDERS = {
    reclamation: "Décrivez votre problème en détail (que s'est-il passé, quand, où)...",
    suggestion:  "Partagez votre suggestion pour nous aider à nous améliorer...",
    question:    "Posez votre question clairement, nous vous répondrons sous 24h..."
  };
  const SUBMIT_LABELS = {
    reclamation: "Envoyer la réclamation",
    suggestion:  "Envoyer la suggestion",
    question:    "Envoyer la question"
  };

  document.querySelectorAll(".rec-tab").forEach(tab => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".rec-tab").forEach(t => t.classList.remove("active"));
      tab.classList.add("active");
      _setVal("recType", tab.dataset.type);
      const type = tab.dataset.type;
      const ta   = document.getElementById("recMessage");
      if (ta) ta.placeholder = PLACEHOLDERS[type] || "";
      const btn  = document.querySelector("#recForm [type='submit']");
      if (btn) btn.textContent = SUBMIT_LABELS[type] || "Envoyer";
    });
  });

  const MAX_CHARS = 500;
  const textarea  = document.getElementById("recMessage");
  const counter   = document.getElementById("charCounter");
  if (textarea && counter) {
    textarea.addEventListener("input", () => {
      const len = textarea.value.length;
      counter.textContent = `${len} / ${MAX_CHARS}`;
      counter.className = "char-counter"
        + (len > MAX_CHARS * 0.85 ? " warn" : "")
        + (len > MAX_CHARS        ? " over" : "");
    });
  }

  await renderHistory();

  document.getElementById("recForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!Auth.requireLogin()) return;

    const nom      = document.getElementById("recNom").value.trim();
    const email    = document.getElementById("recEmail").value.trim();
    const sujet    = document.getElementById("recSujet").value;
    const message  = document.getElementById("recMessage").value.trim();
    const type     = document.getElementById("recType").value;
    const ref      = document.getElementById("recRef")?.value.trim() || "";
    const date     = document.getElementById("recDate").value;
    const priorite = document.querySelector('input[name="priorite"]:checked')?.value || "normale";

    let ok = true;
    if (!Validation.nom(nom))   { fieldErr("recNom",   "Nom invalide."); ok = false; }
    if (!Validation.email(email)){ fieldErr("recEmail", "Email invalide."); ok = false; }
    if (!sujet)                 { fieldErr("recSujet", "Sujet requis."); ok = false; }
    if (!message || message.length < 10) { fieldErr("recMessage", "Message trop court (10 min)."); ok = false; }
    if (message.length > MAX_CHARS)      { fieldErr("recMessage", "Message trop long."); ok = false; }
    if (!ok) return;

    try {
      const { reclamation: r } = await ApiReclamation.create({
        type, nom, email, sujet, ref, message, date, priorite,
      });

      _setText("msMsg",
        `Votre ${r.type.toLowerCase()} a bien été reçue. Nous vous répondrons dans les 24 heures à ${email}.`);
      const msRef = document.getElementById("msRef");
      if (msRef) msRef.innerHTML = `
        <span style="color:var(--gold);font-weight:700">${r.num_reclamation}</span>
        <span>Type : ${r.type}</span>
        <span>Sujet : ${r.sujet}</span>
        <span>Priorité : ${r.priorite}</span>
        <span>Statut : <span style="color:var(--warning)">${r.statut}</span></span>
      `;
      document.getElementById("modalSuccess")?.classList.add("open");

      document.getElementById("recForm").reset();
      _setVal("recDate", new Date().toISOString().split("T")[0]);
      if (counter) counter.textContent = `0 / ${MAX_CHARS}`;
      if (client) { _setVal("recNom", client.nom || ""); _setVal("recEmail", client.email || ""); }

      await renderHistory();
    } catch (err) {
      showToast("❌ " + (err.error || "Erreur lors de l'envoi."), "error");
    }
  });

  document.getElementById("btnMsClose")?.addEventListener("click", () => {
    document.getElementById("modalSuccess")?.classList.remove("open");
  });
  document.getElementById("modalSuccess")?.addEventListener("click", e => {
    if (e.target.id === "modalSuccess") e.target.classList.remove("open");
  });

  async function renderHistory() {
    const box = document.getElementById("recHistory");
    if (!box) return;
    if (!Auth.isLogged()) { box.innerHTML = '<p class="rec-no-history">Connectez-vous pour voir vos réclamations.</p>'; return; }
    try {
      const { reclamations } = await ApiReclamation.list();
      if (!reclamations.length) { box.innerHTML = '<p class="rec-no-history">Aucune réclamation envoyée.</p>'; return; }
      box.innerHTML = reclamations.slice(0, 5).map(r => `
        <div class="rec-history-item">
          <div class="rh-id">${r.num_reclamation} · ${r.type}</div>
          <div class="rh-sujet">${r.sujet}</div>
          <div class="rh-date">${r.date_probleme || ""} · ${r.priorite}</div>
        </div>`).join("");
    } catch (e) {
      box.innerHTML = '<p class="rec-no-history">Impossible de charger l\'historique.</p>';
    }
  }
});

function _setVal(id, v) { const e = document.getElementById(id); if (e) e.value = v; }
function _setText(id, t) { const e = document.getElementById(id); if (e) e.textContent = t; }
function fieldErr(id, msg) {
  showToast("⚠️ " + msg, "error");
  document.getElementById(id)?.classList.add("error");
}
