<?php
/**
 * GET /api/admin/events/list.php
 * Admin uniquement — renvoie tous les events avec compteur de réservations.
 */
require_once __DIR__ . '/../../_bootstrap.php';
require_admin();

$rows = db()->query("
    SELECT
        e.id, e.nom, e.date_event, e.prix, e.places_total, e.places_restantes, e.image,
        (SELECT COUNT(*) FROM event_reservations er
            WHERE er.event_id = e.id AND er.statut = 'confirmée') AS nb_reservations
    FROM events e
    ORDER BY e.id
")->fetchAll();

foreach ($rows as &$r) {
    $r['prix']             = (float) $r['prix'];
    $r['places_total']     = (int) $r['places_total'];
    $r['places_restantes'] = (int) $r['places_restantes'];
    $r['nb_reservations']  = (int) $r['nb_reservations'];
}

json_ok(['events' => $rows]);
