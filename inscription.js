/* ============================================================================
   inscription.js — création de compte via /api/auth/register.php
   ============================================================================ */

document.addEventListener("DOMContentLoaded", async () => {
  await Auth.refresh();
  if (Auth.isLogged()) { window.location.href = "accueil.html"; return; }

  document.getElementById("inscriptionForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();

    const nom     = document.getElementById("insNom").value.trim();
    const email   = document.getElementById("insEmail").value.trim();
    const tel     = document.getElementById("insTel").value.trim();
    const adresse = document.getElementById("insAdresse")?.value.trim() || "";
    const mdp     = document.getElementById("insPass")?.value || "";
    const mdp2    = document.getElementById("insPass2")?.value || "";
    const cgu     = document.getElementById("cgu")?.checked;

    ["errNom","errEmail","errTel","errPass","errPass2"].forEach(id => {
      const el = document.getElementById(id); if (el) el.textContent = "";
    });
    ["insNom","insEmail","insTel","insPass","insPass2"].forEach(id =>
      document.getElementById(id)?.classList.remove("error"));

    let ok = true;
    if (!Validation.nom(nom))   { setErr("errNom",   "insNom",   "Nom invalide (2–50 lettres)."); ok = false; }
    if (!Validation.email(email)){ setErr("errEmail", "insEmail", "Email invalide."); ok = false; }
    if (!Validation.tel(tel))   { setErr("errTel",   "insTel",   "Téléphone invalide (ex: +21612345678)."); ok = false; }
    if (mdp.length < 6)         { setErr("errPass",  "insPass",  "6 caractères minimum."); ok = false; }
    if (mdp !== mdp2)           { setErr("errPass2", "insPass2", "Les mots de passe ne correspondent pas."); ok = false; }
    if (!cgu)                   { showToast("⚠️ Acceptez les conditions générales.", "error"); ok = false; }
    if (!ok) return;

    try {
      const resp = await ApiAuth.register({
        nom, email, telephone: tel, adresse, mot_de_passe: mdp,
      });
      Auth.saveCache(resp.client);
      showToast("Compte créé avec succès ! Bienvenue " + nom, "success");

      const redirect = sessionStorage.getItem("loginRedirect");
      sessionStorage.removeItem("loginRedirect");
      setTimeout(() => { window.location.href = redirect || "accueil.html"; }, 1300);
    } catch (err) {
      if (err.fields) {
        Object.entries(err.fields).forEach(([k, msg]) => {
          const map = { nom: "errNom", email: "errEmail", telephone: "errTel", mot_de_passe: "errPass" };
          const m   = { nom: "insNom", email: "insEmail", telephone: "insTel", mot_de_passe: "insPass" };
          if (map[k] && document.getElementById(map[k])) document.getElementById(map[k]).textContent = msg;
          if (m[k])   document.getElementById(m[k])?.classList.add("error");
        });
      }
      showToast("❌ " + (err.error || "Inscription impossible."), "error");
    }
  });

  function setErr(errId, inputId, msg) {
    const e = document.getElementById(errId);  if (e) e.textContent = msg;
    document.getElementById(inputId)?.classList.add("error");
  }
});
