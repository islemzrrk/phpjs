/* ============================================================================
   events.js — réservations d'évènements via /api/events/reserve.php
   ============================================================================ */

let eventsData      = {};   // chargé depuis l'API
let evenementActuel = null;

document.addEventListener("DOMContentLoaded", async () => {
  try {
    const { events } = await ApiEvents.list();
    events.forEach(ev => {
      eventsData[ev.id] = {
        nom:    ev.nom,
        date:   ev.date_event,
        prix:   Number(ev.prix),
        places: Number(ev.places_restantes),
      };
    });
    // Met à jour le nombre de places dans le DOM (badges sur les cartes)
    events.forEach(ev => {
      const el = document.querySelector(`[data-event="${ev.id}"] .event-places`);
      if (el) el.textContent = `${ev.places_restantes} places restantes`;
    });
  } catch (e) {
    console.error("Events:", e);
  }

  initFiltres();

  document.getElementById("modalOverlay")?.addEventListener("click", e => {
    if (e.target.id === "modalOverlay") closeModal();
  });
});

document.addEventListener("keydown", e => { if (e.key === "Escape") closeModal(); });

function initFiltres() {
  const boutons = document.querySelectorAll(".filter-btn");
  const cartes  = document.querySelectorAll(".event-card");
  boutons.forEach(btn => {
    btn.addEventListener("click", () => {
      boutons.forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      const filtre = btn.dataset.filter;
      cartes.forEach(c => {
        const ok = filtre === "all" || (c.dataset.cat || "").includes(filtre);
        c.classList.toggle("hidden", !ok);
      });
    });
  });
}

function openModal(eventId) {
  const event = eventsData[eventId];
  if (!event) return;
  evenementActuel = { id: eventId, ...event };

  if (!Auth.requireLogin()) { evenementActuel = null; return; }

  document.getElementById("modalTitle").textContent = event.nom;
  document.getElementById("modalInfo").innerHTML =
      `📅 ${event.date}<br>` +
      `🪑 ${event.places} places restantes<br>` +
      `💰 ${event.prix > 0 ? event.prix + " TND / personne" : "Entrée libre"}`;

  const client = Auth.get();
  _setVal("fNom", client?.nom       || "");
  _setVal("fTel", client?.telephone || "");
  document.getElementById("fPlaces").value = "1";

  _cacherErreurs();
  _updateTotal();
  document.getElementById("modalOverlay")?.classList.add("open");
}

function closeModal() {
  document.getElementById("modalOverlay")?.classList.remove("open");
  evenementActuel = null;
}

function _updateTotal() {
  if (!evenementActuel) return;
  const places   = parseInt(document.getElementById("fPlaces")?.value) || 1;
  const totalBox = document.getElementById("totalBox");
  if (!totalBox) return;
  if (evenementActuel.prix > 0) {
    totalBox.style.display = "flex";
    const ta = document.getElementById("totalAmount");
    if (ta) ta.textContent = (evenementActuel.prix * places) + " TND";
  } else {
    totalBox.style.display = "none";
  }
}
function updateTotal() { _updateTotal(); }

function _cacherErreurs() {
  ["errNom","errTel"].forEach(id => {
    const el = document.getElementById(id);
    if (el) { el.style.display = "none"; el.textContent = ""; }
  });
}

async function confirmerReservation() {
  if (!Auth.requireLogin()) return;
  _cacherErreurs();

  const nom    = document.getElementById("fNom")?.value.trim() || "";
  const tel    = document.getElementById("fTel")?.value.trim() || "";
  const places = parseInt(document.getElementById("fPlaces")?.value) || 1;

  let ok = true;
  if (!Validation.nom(nom)) {
    const el = document.getElementById("errNom");
    if (el) { el.textContent = "Nom invalide (2–50 lettres)."; el.style.display = "block"; }
    ok = false;
  }
  if (!Validation.tel(tel)) {
    const el = document.getElementById("errTel");
    if (el) { el.textContent = "Format : +216XXXXXXXX"; el.style.display = "block"; }
    ok = false;
  }
  if (!ok) return;

  try {
    await ApiEvents.reserve({
      event_id:  evenementActuel.id,
      nom, telephone: tel, places,
    });
    const total = evenementActuel.prix * places;
    const message = total > 0
      ? `🎉 Réservation confirmée pour ${nom} · Total : ${total} TND`
      : `🎉 Inscription confirmée pour ${nom} · Entrée libre`;
    closeModal();
    showToast(message, "success", 5000);

    // recharge les places dispo
    try {
      const { events } = await ApiEvents.list();
      events.forEach(ev => {
        if (eventsData[ev.id]) eventsData[ev.id].places = Number(ev.places_restantes);
        const el = document.querySelector(`[data-event="${ev.id}"] .event-places`);
        if (el) el.textContent = `${ev.places_restantes} places restantes`;
      });
    } catch {}
  } catch (err) {
    showToast("❌ " + (err.error || "Erreur lors de la réservation."), "error");
  }
}

function _setVal(id, val) { const el = document.getElementById(id); if (el) el.value = val; }
