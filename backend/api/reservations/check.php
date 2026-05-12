<?php
/**
 * GET /api/reservations/check.php?table=3&date=2026-05-12&heure=20:00&duree=90&personnes=4
 *
 * Si la table est libre : { ok:true, available:true }
 * Sinon                 : { ok:true, available:false, conflict:{...}, suggestions:[...] }
 *
 * Si table = "" ou 0 → "Attribution automatique" : on cherche une table libre.
 */
require_once __DIR__ . '/../_bootstrap.php';
require_once __DIR__ . '/_helpers.php';

$in        = get_input();
$tableId   = (int)   ($in['table']     ?? 0);   // 0 = attribution auto
$date      = trim   ($in['date']       ?? '');
$heure     = trim   ($in['heure']      ?? '');
$duree     = (int)   ($in['duree']     ?? RES_DURATION_MIN);
$personnes = (int)   ($in['personnes'] ?? 1);

// --- Validation
if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $date)) {
    json_err('Date invalide (format AAAA-MM-JJ).', 422);
}
if (!preg_match('/^\d{2}:\d{2}$/', $heure)) {
    json_err('Heure invalide (format HH:MM).', 422);
}
if ($duree < 30 || $duree > 360) {
    json_err('Durée invalide (entre 30 min et 6 h).', 422);
}
if ($personnes < 1 || $personnes > 20) {
    json_err('Nombre de personnes invalide.', 422);
}

$datetime = new DateTime($date . ' ' . $heure);
if ($datetime <= new DateTime()) {
    json_err('La date/heure choisie est déjà passée.', 422);
}

// === Cas 1 : Attribution automatique =====================================
if ($tableId === 0) {
    $auto = auto_assign_table($personnes, $date, $heure, $duree);
    if ($auto !== null) {
        $stmt = db()->prepare('SELECT id, capacite, emplacement FROM tables_resto WHERE id = ?');
        $stmt->execute([$auto]);
        $t = $stmt->fetch();
        json_ok([
            'available' => true,
            'auto'      => true,
            'table'     => $t,
            'message'   => "Table {$auto} libre pour {$personnes} personne(s) à {$heure}."
        ]);
    }

    $stmt = db()->prepare('SELECT id FROM tables_resto WHERE capacite >= ? ORDER BY capacite ASC LIMIT 1');
    $stmt->execute([$personnes]);
    $firstFit = $stmt->fetch();
    $suggestions = $firstFit
        ? next_free_slots((int)$firstFit['id'], $date, $heure, $duree)
        : [];

    json_ok([
        'available'   => false,
        'auto'        => true,
        'message'     => "Aucune table de capacité suffisante n'est libre à cet horaire.",
        'suggestions' => $suggestions,
    ]);
}

// === Cas 2 : Table imposée ===============================================
$stmt = db()->prepare('SELECT id, capacite, emplacement FROM tables_resto WHERE id = ?');
$stmt->execute([$tableId]);
$table = $stmt->fetch();
if (!$table) {
    json_err("La table #{$tableId} n'existe pas.", 404);
}

if ((int)$table['capacite'] < $personnes) {
    $auto = auto_assign_table($personnes, $date, $heure, $duree);
    $autoTable = null;
    if ($auto) {
        $st = db()->prepare('SELECT id, capacite, emplacement FROM tables_resto WHERE id = ?');
        $st->execute([$auto]); $autoTable = $st->fetch();
    }
    json_ok([
        'available'    => false,
        'reason'       => 'capacite',
        'message'      => "La table {$tableId} a une capacité de {$table['capacite']}, insuffisante pour {$personnes} personne(s).",
        'table'        => $table,
        'alternative'  => $autoTable,
    ]);
}

[$start, $end] = res_window($date, $heure, $duree);
$conflict = find_conflict($tableId, $start, $end);

if (!$conflict) {
    json_ok([
        'available' => true,
        'auto'      => false,
        'table'     => $table,
        'duree'     => $duree,
        'fin'       => $end->format('H:i'),
        'message'   => "La table {$tableId} est libre le {$date} de {$heure} à " . $end->format('H:i') . ".",
    ]);
}

$suggestions = next_free_slots($tableId, $date, $heure, $duree);

$autoAlt    = auto_assign_table($personnes, $date, $heure, $duree);
$altTable   = null;
if ($autoAlt) {
    $st = db()->prepare('SELECT id, capacite, emplacement FROM tables_resto WHERE id = ?');
    $st->execute([$autoAlt]);
    $altTable = $st->fetch();
}

$cStart = new DateTime($conflict['date_resa'] . ' ' . $conflict['heure_resa']);
$cEnd   = (clone $cStart)->modify('+' . (int)$conflict['duree_minutes'] . ' minutes');

json_ok([
    'available'   => false,
    'reason'      => 'occupee',
    'message'     => "La table {$tableId} est déjà réservée de " . $cStart->format('H:i') . " à " . $cEnd->format('H:i') . ".",
    'table'       => $table,
    'conflict'    => [
        'num'    => $conflict['num_reservation'],
        'date'   => $conflict['date_resa'],
        'heure'  => $cStart->format('H:i'),
        'fin'    => $cEnd->format('H:i'),
        'duree'  => (int)$conflict['duree_minutes'],
    ],
    'suggestions' => $suggestions,
    'alternative' => $altTable,
]);
