/* ============================================================================
   login.js — connexion via /api/auth/login.php
   ============================================================================ */

document.addEventListener("DOMContentLoaded", async () => {
  await Auth.refresh();
  if (Auth.isLogged()) { window.location.href = "accueil.html"; return; }

  document.getElementById("loginForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = document.getElementById("loginEmail").value.trim();
    const mdp   = document.getElementById("loginPass").value;

    ["errEmail","errPass"].forEach(id => { const el = document.getElementById(id); if (el) el.textContent = ""; });
    ["loginEmail","loginPass"].forEach(id => document.getElementById(id)?.classList.remove("error"));

    let ok = true;
    if (!Validation.email(email)) {
      const e = document.getElementById("errEmail"); if (e) e.textContent = "Email invalide.";
      document.getElementById("loginEmail")?.classList.add("error"); ok = false;
    }
    if (!mdp) {
      const e = document.getElementById("errPass"); if (e) e.textContent = "Mot de passe requis.";
      document.getElementById("loginPass")?.classList.add("error"); ok = false;
    }
    if (!ok) return;

    try {
      const resp = await ApiAuth.login({ email, mot_de_passe: mdp });
      Auth.saveCache(resp.client);
      showToast(`Bienvenue ${resp.client.nom} !`, "success");

      const redirect = sessionStorage.getItem("loginRedirect");
      sessionStorage.removeItem("loginRedirect");

      // Si admin → on l'envoie directement vers le panneau admin
      const dest = redirect
        || (resp.client.role === "admin" ? "admin.html" : "accueil.html");
      setTimeout(() => { window.location.href = dest; }, 1200);
    } catch (err) {
      showToast("❌ " + (err.error || "Connexion impossible."), "error");
      document.getElementById("loginEmail")?.classList.add("error");
      document.getElementById("loginPass")?.classList.add("error");
    }
  });
});
