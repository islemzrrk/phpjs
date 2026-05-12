/* ============================================================================
   commande.js — affichage du menu + panier + envoi de la commande à l'API
   ============================================================================ */

document.addEventListener("DOMContentLoaded", async () => {
  await Menu.load();              // remplit PLATS
  if (!Auth.isLogged()) requireAuth();

  const grid = document.getElementById("cmdGrid");
  if (!grid) return;

  let currentCat = "all";

  function renderGrid() {
    const filtered = currentCat === "all"
      ? PLATS
      : PLATS.filter(p => p.categorie === currentCat);

    grid.innerHTML = filtered.map((p, i) => `
      <div class="cmd-card" style="animation-delay:${i * 0.04}s">
        <div class="cmd-card-img" style="position:relative;height:120px;overflow:hidden;background:var(--bg3);">
          <img src="${imgMenu(p.img)}" alt="${p.nom}" loading="lazy"
            style="width:100%;height:100%;object-fit:cover;display:block;"
            onerror="this.style.display='none'">
        </div>
        <div class="cmd-card-body">
          <div class="cmd-card-cat">${p.categorie}</div>
          <div class="cmd-card-name">${p.nom}</div>
          <div class="cmd-card-footer">
            <span class="cmd-card-price">${prixFmt(p.prix)}</span>
            <button class="btn-add-cmd btn-action" data-id="${p.id}" title="Ajouter au panier">+</button>
          </div>
        </div>
      </div>
    `).join("");
  }
  renderGrid();

  document.querySelectorAll(".cmd-filter").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".cmd-filter").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      currentCat = btn.dataset.cat;
      renderGrid();
    });
  });

  grid.addEventListener("click", (e) => {
    const btn = e.target.closest(".btn-add-cmd");
    if (!btn) return;
    if (!Auth.requireLogin()) return;
    const id = parseInt(btn.dataset.id);
    if (Panier.ajouter(id)) {
      renderPanier();
      const p = PLATS.find(pl => pl.id === id);
      showToast(`✅ ${p.nom} ajouté au panier`, "success");
      btn.textContent = "✓"; btn.style.background = "var(--success)";
      setTimeout(() => { btn.textContent = "+"; btn.style.background = ""; }, 900);
    }
  });

  function renderPanier() {
    const items       = Panier.get();
    const panierItems = document.getElementById("panierItems");
    const footer      = document.getElementById("panierFooter");
    if (!panierItems) return;

    if (items.length === 0) {
      panierItems.innerHTML = `
        <div class="panier-vide">
          <span>🛒</span><p>Votre panier est vide</p>
          <small>Ajoutez des plats depuis le menu</small>
        </div>`;
      if (footer) footer.style.display = "none";
      return;
    }

    panierItems.innerHTML = items.map(item => {
      const p = PLATS.find(pl => pl.id === item.id);
      if (!p) return "";
      return `
        <div class="panier-row">
          <span class="panier-row-emoji">🍽️</span>
          <div class="panier-row-info">
            <div class="panier-row-name">${p.nom}</div>
            <div class="panier-row-unit">${prixFmt(p.prix)} / unité</div>
          </div>
          <div class="panier-row-qty">
            <button class="qty-btn btn-action" data-id="${p.id}" data-delta="-1">−</button>
            <span class="qty-num">${item.qty}</span>
            <button class="qty-btn btn-action" data-id="${p.id}" data-delta="1">+</button>
          </div>
          <span class="panier-row-total">${prixFmt(Number(p.prix) * item.qty)}</span>
        </div>`;
    }).join("");

    const subtotal  = Panier.total();
    const livraison = subtotal >= 80 ? 0 : 5;
    const total     = subtotal + livraison;

    setText("panierSubtotal", prixFmt(subtotal));
    const liv = document.getElementById("panierLivraison");
    if (liv) {
      liv.textContent = livraison === 0 ? "Gratuite 🎉" : prixFmt(livraison);
      liv.style.color = livraison === 0 ? "var(--success)" : "var(--text-muted)";
    }
    setText("panierTotal", prixFmt(total));

    const seuilMsg = document.getElementById("seuilMsg");
    if (seuilMsg) {
      if (livraison > 0) {
        seuilMsg.textContent = `Ajoutez ${prixFmt(80 - subtotal)} pour la livraison gratuite !`;
        seuilMsg.style.display = "block";
      } else seuilMsg.style.display = "none";
    }

    if (footer) footer.style.display = "flex";

    panierItems.querySelectorAll(".qty-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        Panier.modifier(parseInt(btn.dataset.id), parseInt(btn.dataset.delta));
        renderPanier();
      });
    });
  }
  renderPanier();

  document.getElementById("btnViderPanier")?.addEventListener("click", () => {
    if (!Auth.requireLogin()) return;
    if (Panier.count() === 0) { showToast("🛒 Le panier est déjà vide.", "info"); return; }
    Panier.vider(); renderPanier();
    showToast("🗑️ Panier vidé.", "info");
  });

  // Bascule carte / espèces
  window.toggleCarteForm = function() {
    const mode = document.querySelector('input[name="paiement"]:checked')?.value;
    const carteForm = document.getElementById("carteForm");
    if (carteForm) carteForm.style.display = mode === "carte" ? "flex" : "none";
  };

  // Format des champs carte
  document.getElementById("carteNum")?.addEventListener("input", e => {
    e.target.value = e.target.value.replace(/\D/g, "").substring(0, 16).replace(/(.{4})/g, "$1 ").trim();
  });
  document.getElementById("carteExp")?.addEventListener("input", e => {
    let v = e.target.value.replace(/\D/g, "").substring(0, 4);
    if (v.length >= 3) v = v.substring(0, 2) + "/" + v.substring(2);
    e.target.value = v;
  });
  document.getElementById("carteCvv")?.addEventListener("input", e => {
    e.target.value = e.target.value.replace(/\D/g, "").substring(0, 3);
  });

  document.getElementById("btnCommander")?.addEventListener("click", async () => {
    if (!Auth.requireLogin()) return;

    const items = Panier.get();
    if (items.length === 0) { showToast("⚠️ Votre panier est vide.", "error"); return; }

    const modePaiement = document.querySelector('input[name="paiement"]:checked');
    if (!modePaiement) { showToast("⚠️ Choisissez un mode de paiement.", "error"); return; }
    const mode = modePaiement.value;   // "carte" ou "especes"

    const payload = { items, mode_paiement: mode };

    if (mode === "carte") {
      const num = document.getElementById("carteNum")?.value.replace(/\s/g, "") || "";
      const exp = document.getElementById("carteExp")?.value || "";
      const cvv = document.getElementById("carteCvv")?.value || "";
      const nom = document.getElementById("carteNom")?.value.trim() || "";
      if (num.length !== 16)            { showToast("⚠️ Numéro de carte invalide.", "error"); return; }
      if (!/^\d{2}\/\d{2}$/.test(exp))  { showToast("⚠️ Date d'expiration invalide (MM/AA).", "error"); return; }
      if (cvv.length !== 3)             { showToast("⚠️ CVV invalide.", "error"); return; }
      if (nom.length < 2)               { showToast("⚠️ Nom sur la carte requis.", "error"); return; }
      payload.carte = { num, exp, cvv, nom };
    }

    try {
      const resp = await ApiCommande.create(payload);
      const c = resp.commande;

      setText("modalMsg",
        `Commande enregistrée avec succès ! Paiement : ${c.mode_paiement}.`);

      const modalDetails = document.getElementById("modalDetails");
      if (modalDetails) {
        const articles = c.lignes.map(l => `${l.nom} ×${l.qty}`).join(", ");
        modalDetails.innerHTML = `
          <div class="modal-detail-row"><span>N° commande</span><span>${c.num_commande}</span></div>
          <div class="modal-detail-row"><span>Date</span><span>${c.date}</span></div>
          <div class="modal-detail-row"><span>Articles</span><span style="text-align:right;max-width:200px">${articles}</span></div>
          <div class="modal-detail-row"><span>Sous-total</span><span>${prixFmt(c.sous_total)}</span></div>
          <div class="modal-detail-row"><span>Livraison</span><span style="color:${c.livraison===0?'var(--success)':'var(--text-muted)'}">${c.livraison===0?"Gratuite 🎉":prixFmt(c.livraison)}</span></div>
          <div class="modal-detail-row"><span>Total</span><span style="color:var(--gold);font-weight:700">${prixFmt(c.total)}</span></div>
          <div class="modal-detail-row"><span>Paiement</span><span>${c.mode_paiement}</span></div>
          <div class="modal-detail-row"><span>Statut</span><span style="color:var(--warning)">${c.statut} ⏳</span></div>
        `;
      }
      document.getElementById("modalConfirm")?.classList.add("open");

      Panier.vider(); renderPanier();
      renderHistory();
    } catch (err) {
      showToast("❌ " + (err.error || "Erreur lors de la commande."), "error");
    }
  });

  document.getElementById("btnModalClose")?.addEventListener("click", () => {
    document.getElementById("modalConfirm")?.classList.remove("open");
  });
  document.getElementById("modalConfirm")?.addEventListener("click", e => {
    if (e.target.id === "modalConfirm") document.getElementById("modalConfirm").classList.remove("open");
  });

  async function renderHistory() {
    const box = document.getElementById("cmdHistory");
    if (!box) return;
    if (!Auth.isLogged()) { box.innerHTML = '<p class="cmd-no-history">Connectez-vous pour voir vos commandes.</p>'; return; }
    try {
      const { commandes } = await ApiCommande.list();
      if (!commandes.length) { box.innerHTML = '<p class="cmd-no-history">Aucune commande passée.</p>'; return; }
      box.innerHTML = commandes.slice(0, 5).map(c => `
        <div class="cmd-history-item">
          <div class="ch-num">${c.num_commande}</div>
          <div class="ch-detail">${new Date(c.created_at).toLocaleDateString("fr-FR")} · ${prixFmt(c.total)} · ${c.mode_paiement}</div>
          <div class="ch-detail" style="color:var(--warning);margin-top:3px">${c.statut} ⏳</div>
        </div>`).join("");
    } catch (e) {
      box.innerHTML = '<p class="cmd-no-history">Impossible de charger l\'historique.</p>';
    }
  }
  renderHistory();
});

function setText(id, txt) { const el = document.getElementById(id); if (el) el.textContent = txt; }
