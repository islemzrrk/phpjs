<?php
/**
 * GET /api/reservations/next.php?table=3&date=2026-05-12&heure=20:00
 * Retourne les prochains créneaux libres pour cette table.
 */
require_once __DIR__ . '/../_bootstrap.php';
require_once __DIR__ . '/_helpers.php';

$in       = get_input();
$tableId  = (int)  ($in['table'] ?? 0);
$date     = trim  ($in['date']  ?? '');
$heure    = trim  ($in['heure'] ?? '09:00');
$duree    = (int)  ($in['duree'] ?? RES_DURATION_MIN);

if ($tableId <= 0) {
    json_err('Paramètre "table" requis.', 422);
}
if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $date)) {
    $date = (new DateTime())->format('Y-m-d');
}
if (!preg_match('/^\d{2}:\d{2}$/', $heure)) {
    $heure = '09:00';
}
if ($duree < 30 || $duree > 360) {
    $duree = RES_DURATION_MIN;
}

$stmt = db()->prepare('SELECT id, capacite, emplacement FROM tables_resto WHERE id = ?');
$stmt->execute([$tableId]);
$table = $stmt->fetch();
if (!$table) {
    json_err("La table #{$tableId} n'existe pas.", 404);
}

$slots = next_free_slots($tableId, $date, $heure, $duree, 6);

json_ok([
    'table'       => $table,
    'suggestions' => $slots,
]);
