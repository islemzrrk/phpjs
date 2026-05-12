/* ============================================================================
   shared.js — version connectée au backend PHP
   ============================================================================
   - Auth   : utilise les sessions PHP (cookies). Garde une copie locale du
              client connecté pour pouvoir afficher le nom dans la navbar sans
              appel réseau systématique.
   - PLATS  : chargé dynamiquement depuis l'API (`Menu.load()`), avec un cache
              local en mémoire pour rester compatible avec les pages existantes.
   - Panier : reste côté client (localStorage) — il n'est envoyé au serveur
              qu'au moment où l'utilisateur clique sur "Commander".
   ============================================================================ */

/* ====================  PLATS (chargés depuis l'API)  ===================== */

let PLATS = [];   // remplie par Menu.load()

const Menu = {
  loaded: false,
  async load() {
    if (this.loaded) return PLATS;
    try {
      const { plats } = await ApiMenu.list();
      PLATS = plats;
      this.loaded = true;
    } catch (e) {
      console.error("Impossible de charger le menu :", e);
      showToast("⚠️ Impossible de charger le menu.", "error");
    }
    return PLATS;
  }
};

/* ============================  Helpers UI  ============================== */

function prixFmt(n) {
  const v = Number(n) || 0;
  return v.toFixed(3).replace('.', ',') + " TND";
}

function imgMenu(filename) {
  return "img menu/" + filename;
}

function showToast(msg, type = "info", duration = 3500) {
  const toast = document.getElementById("toast");
  if (!toast) return;
  toast.textContent = msg;
  toast.className = `toast ${type} show`;
  clearTimeout(toast._tid);
  toast._tid = setTimeout(() => { toast.className = "toast"; }, duration);
}

function setTodayMin(id) {
  const el = document.getElementById(id);
  if (el) el.min = new Date().toISOString().split("T")[0];
}
const setDateMin = setTodayMin;

/* ===========================  Validation  ================================ */

const Validation = {
  nom  : (v) => v && /^[a-zA-ZÀ-ÿ\s'\-]{2,50}$/.test(v.trim()),
  email: (v) => v && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()),
  tel  : (v) => v && /^(\+216|00216)?[\s\-]?[2-9]\d{7}$/.test(v.replace(/\s/g, '')),

  date(v) {
    if (!v) return false;
    const [y, m, d] = v.split("-").map(Number);
    const chosen   = new Date(y, m - 1, d, 0, 0, 0, 0);
    const todayMid = new Date(); todayMid.setHours(0, 0, 0, 0);
    return chosen >= todayMid;
  },
  dateHeure(dateVal, heureVal) {
    if (!dateVal || !heureVal) return false;
    const [y, m, d] = dateVal.split("-").map(Number);
    const [hh, mm]  = heureVal.split(":").map(Number);
    return new Date(y, m - 1, d, hh, mm) > new Date();
  }
};

/* ==============================  Auth  ================================== */

const Auth = {
  CACHE_KEY: "friends_session_cache",

  /** Cache local — uniquement pour affichage rapide. La vérité = le serveur. */
  saveCache(client) {
    if (client) localStorage.setItem(this.CACHE_KEY, JSON.stringify(client));
    else        localStorage.removeItem(this.CACHE_KEY);
  },

  get() {
    try { return JSON.parse(localStorage.getItem(this.CACHE_KEY)); }
    catch { return null; }
  },

  isLogged() { return !!this.get(); },
  isAdmin()  { const c = this.get(); return !!(c && c.role === "admin"); },

  /** Récupère l'utilisateur courant depuis le serveur et met à jour le cache. */
  async refresh() {
    try {
      const r = await ApiAuth.me();
      if (r.loggedIn) this.saveCache(r.client);
      else            this.saveCache(null);
      return r.client;
    } catch (e) {
      this.saveCache(null);
      return null;
    }
  },

  async logout() {
    try { await ApiAuth.logout(); } catch (_) {}
    this.saveCache(null);
    Panier.vider();
  },

  /** Si non connecté → redirige vers login. */
  requireLogin() {
    if (!this.isLogged()) {
      sessionStorage.setItem("loginRedirect", window.location.href);
      showToast("Veuillez vous connecter pour continuer.", "error");
      setTimeout(() => { window.location.href = "login.html"; }, 1400);
      return false;
    }
    return true;
  },

  /** Bloque l'accès aux non-admins. */
  requireAdmin() {
    if (!this.isLogged()) {
      sessionStorage.setItem("loginRedirect", window.location.href);
      showToast("Connexion administrateur requise.", "error");
      setTimeout(() => { window.location.href = "login.html"; }, 1400);
      return false;
    }
    if (!this.isAdmin()) {
      showToast("Accès réservé à l'administrateur.", "error");
      setTimeout(() => { window.location.href = "accueil.html"; }, 1400);
      return false;
    }
    return true;
  }
};

function checkAuth()   { return Auth.requireLogin(); }
function requireAuth() {
  if (!Auth.isLogged()) {
    document.querySelectorAll(
      ".btn-action, #btnCommander, #btnStep1, #btnStep2, [type='submit']"
    ).forEach(btn => {
      btn.disabled = true;
      btn.title = "Connexion requise";
      btn.style.opacity = "0.5";
      btn.style.cursor  = "not-allowed";
    });
    showAuthBanner();
  }
}

function showAuthBanner() {
  if (document.getElementById("authBanner")) return;
  const banner = document.createElement("div");
  banner.id = "authBanner";
  banner.style.cssText = `
    position:fixed; top:var(--nav-h); left:0; right:0;
    background:rgba(192,57,43,0.93); color:#fff;
    text-align:center; padding:12px 20px; z-index:800;
    font-size:0.9rem; backdrop-filter:blur(8px);
    display:flex; align-items:center; justify-content:center; gap:14px;
  `;
  banner.innerHTML = `
    Vous devez être connecté pour utiliser cette fonctionnalité.
    <a href="login.html"       style="background:#fff;color:#c0392b;padding:6px 16px;border-radius:50px;font-weight:600;font-size:0.85rem;text-decoration:none">Se connecter</a>
    <a href="inscription.html" style="border:1px solid rgba(255,255,255,0.6);color:#fff;padding:6px 16px;border-radius:50px;font-size:0.85rem;text-decoration:none">S'inscrire</a>
  `;
  document.body.appendChild(banner);
}

/* ==============================  Panier  ================================= */

const Panier = {
  KEY: "friends_panier",

  get()        { try { return JSON.parse(localStorage.getItem(this.KEY)) || []; } catch { return []; } },
  save(items)  { localStorage.setItem(this.KEY, JSON.stringify(items)); },

  ajouter(id) {
    if (!Auth.isLogged()) {
      sessionStorage.setItem("loginRedirect", window.location.href);
      showToast("🔐 Connectez-vous pour ajouter au panier.", "error");
      setTimeout(() => { window.location.href = "login.html"; }, 1600);
      return false;
    }
    const items = this.get();
    const idx   = items.findIndex(i => i.id === id);
    if (idx >= 0) items[idx].qty++;
    else          items.push({ id, qty: 1 });
    this.save(items);
    this.updateBadge();
    return true;
  },

  modifier(id, delta) {
    const items = this.get();
    const idx   = items.findIndex(i => i.id === id);
    if (idx < 0) return;
    items[idx].qty += delta;
    if (items[idx].qty <= 0) items.splice(idx, 1);
    this.save(items);
    this.updateBadge();
  },

  vider()  { this.save([]); this.updateBadge(); },

  total() {
    return this.get().reduce((s, item) => {
      const p = PLATS.find(pl => pl.id === item.id);
      return s + (p ? Number(p.prix) * item.qty : 0);
    }, 0);
  },

  count()      { return this.get().reduce((s, i) => s + i.qty, 0); },
  updateBadge(){ const b = document.getElementById("panierBadge"); if (b) b.textContent = this.count(); }
};

/* ==============================  Navbar  ================================= */

async function initNavbar() {
  // Vérifie la session côté serveur au chargement de la page
  await Auth.refresh();

  const client    = Auth.get();
  const navUser   = document.getElementById("navUser");
  const btnLogin  = document.getElementById("navBtnLogin");
  const btnLogout = document.getElementById("navBtnLogout");

  if (client) {
    if (navUser)   navUser.textContent     = ` ${client.nom || client.email}`;
    if (btnLogin)  btnLogin.style.display  = "none";
    if (btnLogout) btnLogout.style.display = "";
  } else {
    if (navUser)   navUser.textContent     = "";
    if (btnLogin)  btnLogin.style.display  = "";
    if (btnLogout) btnLogout.style.display = "none";
  }

  // --- Si admin : on injecte un lien "Admin" dans la navbar (desktop + mobile)
  const isAdmin = !!(client && client.role === "admin");
  injectAdminLinks(isAdmin);

  if (btnLogout) {
    const fresh = btnLogout.cloneNode(true);
    btnLogout.parentNode.replaceChild(fresh, btnLogout);
    fresh.addEventListener("click", async () => {
      await Auth.logout();
      showToast("Déconnexion réussie.", "info");
      setTimeout(() => { window.location.href = "accueil.html"; }, 900);
    });
  }

  Panier.updateBadge();

  // Menu hamburger
  const hamburger = document.getElementById("hamburger");
  const drawer    = document.getElementById("mobileDrawer");
  if (hamburger && drawer) {
    hamburger.addEventListener("click", e => {
      e.stopPropagation();
      drawer.classList.toggle("open");
      hamburger.classList.toggle("open");
    });
    document.addEventListener("click", e => {
      if (!drawer.contains(e.target) && !hamburger.contains(e.target)) {
        drawer.classList.remove("open");
        hamburger.classList.remove("open");
      }
    });
  }

  const navbar = document.getElementById("navbar") || document.querySelector(".navbar");
  if (navbar) {
    window.addEventListener("scroll", () => {
      navbar.classList.toggle("scrolled", window.scrollY > 20);
    }, { passive: true });
  }
}

document.addEventListener("DOMContentLoaded", initNavbar);

/* =========================  Lien Admin (navbar)  ========================= */
/**
 * Injecte un lien "Admin" dans la navbar desktop et le drawer mobile
 * si l'utilisateur connecté a role === "admin".
 * Idempotent : si on le rappelle, il ne duplique pas.
 */
function injectAdminLinks(isAdmin) {
  // Desktop : <ul class="nav-links">
  const navLinks = document.querySelector(".nav-links");
  let adminDesktop = document.getElementById("navAdminLink");

  if (isAdmin) {
    if (navLinks && !adminDesktop) {
      const li = document.createElement("li");
      li.id = "navAdminLink";
      li.innerHTML = '<a href="admin.html" class="nav-link" style="color:#d4a373;font-weight:700">⚙ Admin</a>';
      navLinks.appendChild(li);
    }
  } else if (adminDesktop) {
    adminDesktop.remove();
  }

  // Mobile : drawer
  const drawer = document.getElementById("mobileDrawer");
  let adminMobile = document.getElementById("drawerAdminLink");

  if (isAdmin) {
    if (drawer && !adminMobile) {
      const a = document.createElement("a");
      a.id = "drawerAdminLink";
      a.href = "admin.html";
      a.textContent = "⚙ Admin";
      a.style.color = "#d4a373";
      a.style.fontWeight = "700";
      drawer.appendChild(a);
    }
  } else if (adminMobile) {
    adminMobile.remove();
  }
}
