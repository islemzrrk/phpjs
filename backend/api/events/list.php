<?php
/**
 * GET /api/events/list.php
 */
require_once __DIR__ . '/../_bootstrap.php';

$rows = db()->query('
    SELECT id, nom, date_event, prix, places_total, places_restantes
    FROM events
    ORDER BY id
')->fetchAll();

foreach ($rows as &$r) {
    $r['prix'] = (float) $r['prix'];
}

json_ok(['events' => $rows]);
