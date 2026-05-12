/* ============================================================================
   menu.js — affiche le menu (chargé depuis l'API) + ajout panier
   ============================================================================ */

document.addEventListener("DOMContentLoaded", async () => {
  await Menu.load();             // remplit PLATS

  const grid   = document.getElementById("menuGrid");
  const empty  = document.getElementById("menuEmpty");
  const search = document.getElementById("menuSearch");

  let currentCat = "all";
  let query      = "";

  function render() {
    let list = [...PLATS];
    if (currentCat !== "all") list = list.filter(p => p.categorie === currentCat);
    if (query) {
      const q = query.toLowerCase();
      list = list.filter(p =>
        p.nom.toLowerCase().includes(q) || p.categorie.toLowerCase().includes(q));
    }
    if (!grid) return;
    if (list.length === 0) { grid.innerHTML = ""; if (empty) empty.style.display = "block"; return; }
    if (empty) empty.style.display = "none";

    grid.innerHTML = list.map((p, i) => `
      <div class="menu-card" data-cat="${p.categorie}" style="animation-delay:${i * 0.04}s">
        <div class="menu-card-img">
          <img src="${imgMenu(p.img)}" alt="${p.nom}" loading="lazy"
               onerror="this.style.display='none'">
        </div>
        <div class="menu-card-body">
          <div class="menu-card-cat">${p.categorie}</div>
          <div class="menu-card-name">${p.nom}</div>
          <div class="menu-card-footer">
            <span class="menu-card-price">${prixFmt(p.prix)}</span>
            <button class="btn-add-panier" data-id="${p.id}" title="Ajouter au panier">
              🛒 Ajouter
            </button>
          </div>
        </div>
      </div>`).join("");

    grid.querySelectorAll(".btn-add-panier").forEach(btn => {
      btn.addEventListener("click", e => {
        e.stopPropagation();
        if (!Auth.isLogged()) {
          showToast("🔐 Connectez-vous pour ajouter au panier.", "error");
          setTimeout(() => { window.location.href = "login.html"; }, 1500);
          return;
        }
        const id = parseInt(btn.dataset.id);
        if (Panier.ajouter(id)) {
          const plat = PLATS.find(p => p.id === id);
          showToast(`✅ ${plat.nom} ajouté ! (${prixFmt(plat.prix)})`, "success");
          btn.textContent = "✓ Ajouté"; btn.style.background = "var(--success)"; btn.style.color = "#fff";
          setTimeout(() => { btn.textContent = "🛒 Ajouter"; btn.style.background = ""; btn.style.color = ""; }, 1200);
        }
      });
    });
  }

  document.querySelectorAll(".filter-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".filter-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      currentCat = btn.dataset.cat;
      render();
    });
  });

  if (search) {
    search.addEventListener("input", e => { query = e.target.value.trim(); render(); });
    search.addEventListener("keydown", e => {
      if (e.key === "Escape") { search.value = ""; query = ""; render(); }
    });
  }

  render();
});
