/* ============================================================================
   Friends And Fries — Client API
   Centralise tous les appels au backend PHP.
   ============================================================================ */

const API_BASE = "backend/api";   // chemin relatif depuis les pages HTML

/* ------------------------------------------------------------------ utils */

async function apiFetch(path, { method = "GET", body = null, query = null } = {}) {
  let url = `${API_BASE}/${path}`;
  if (query && Object.keys(query).length > 0) {
    const usp = new URLSearchParams(query);
    url += "?" + usp.toString();
  }

  const opts = {
    method,
    credentials: "include",
    headers: { "Accept": "application/json" },
  };
  if (body !== null) {
    opts.headers["Content-Type"] = "application/json";
    opts.body = JSON.stringify(body);
  }

  let res, json;
  try {
    res = await fetch(url, opts);
  } catch (e) {
    // Erreur réseau pure (serveur inaccessible, CORS bloqué, etc.)
    console.error("[API] Erreur réseau sur", url, e);
    throw { ok: false, error: "Impossible de contacter le serveur. Vérifiez que XAMPP est lancé et que vous accédez via localhost.", network: true };
  }

  // Essayer de parser le JSON, même en cas de code HTTP d'erreur
  const rawText = await res.text();
  try {
    json = JSON.parse(rawText);
  } catch (e) {
    // Le PHP a renvoyé du HTML (page d'erreur PHP, 500, etc.)
    console.error("[API] Réponse non-JSON de", url, "- HTTP", res.status, "\n", rawText.substring(0, 500));
    throw {
      ok: false,
      error: `Erreur serveur (HTTP ${res.status}). Consultez la console pour les détails.`,
      httpStatus: res.status,
      rawResponse: rawText.substring(0, 300),
    };
  }

  if (!res.ok || json?.ok === false) {
    console.warn("[API] Erreur logique sur", url, json);
    throw json || { ok: false, error: "Erreur inconnue." };
  }
  return json;
}

/* ------------------------------------------------------------------ Auth */

const ApiAuth = {
  register: (data) => apiFetch("auth/register.php", { method: "POST", body: data }),
  login:    (data) => apiFetch("auth/login.php",    { method: "POST", body: data }),
  logout:   ()     => apiFetch("auth/logout.php",   { method: "POST" }),
  me:       ()     => apiFetch("auth/me.php"),
};

/* ------------------------------------------------------------- Reservations */

const ApiReservation = {
  tables:       ()     => apiFetch("reservations/tables.php"),
  tablesStatus: (q)    => apiFetch("reservations/tables_status.php", { query: q }),
  check:        (q)    => apiFetch("reservations/check.php",  { query: q }),
  nextFree:     (q)    => apiFetch("reservations/next.php",   { query: q }),
  create:       (data) => apiFetch("reservations/create.php", { method: "POST", body: data }),
  list:         ()     => apiFetch("reservations/list.php"),
};

/* --------------------------------------------------------------- Commandes */

const ApiCommande = {
  create: (data) => apiFetch("commandes/create.php", { method: "POST", body: data }),
  list:   ()     => apiFetch("commandes/list.php"),
};

/* -------------------------------------------------------------- Reclamations */

const ApiReclamation = {
  create: (data) => apiFetch("reclamations/create.php", { method: "POST", body: data }),
  list:   ()     => apiFetch("reclamations/list.php"),
};

/* ------------------------------------------------------------------- Menu */

const ApiMenu = {
  list: () => apiFetch("menu/list.php"),
};

/* ----------------------------------------------------------------- Events */

const ApiEvents = {
  list:    ()     => apiFetch("events/list.php"),
  reserve: (data) => apiFetch("events/reserve.php", { method: "POST", body: data }),
};

/* ============================================================ ADMIN ====== */

const ApiAdmin = {
  // Menu (plats)
  menu: {
    list:   ()     => apiFetch("admin/menu/list.php"),
    create: (data) => apiFetch("admin/menu/create.php", { method: "POST", body: data }),
    update: (data) => apiFetch("admin/menu/update.php", { method: "POST", body: data }),
    delete: (id)   => apiFetch("admin/menu/delete.php", { method: "POST", body: { id } }),
  },
  // Événements
  events: {
    list:   ()     => apiFetch("admin/events/list.php"),
    create: (data) => apiFetch("admin/events/create.php", { method: "POST", body: data }),
    update: (data) => apiFetch("admin/events/update.php", { method: "POST", body: data }),
    delete: (id)   => apiFetch("admin/events/delete.php", { method: "POST", body: { id } }),
  },
  // Réclamations
  reclamations: {
    list:         (q)        => apiFetch("admin/reclamations/list.php",          { query: q || {} }),
    detail:       (id)       => apiFetch("admin/reclamations/detail.php",        { query: { id } }),
    updateStatut: (id, st)   => apiFetch("admin/reclamations/update_statut.php", { method: "POST", body: { id, statut: st } }),
    repondre:     (id, msg)  => apiFetch("admin/reclamations/repondre.php",      { method: "POST", body: { id, message: msg } }),
    delete:       (id)       => apiFetch("admin/reclamations/delete.php",        { method: "POST", body: { id } }),
  },
};
