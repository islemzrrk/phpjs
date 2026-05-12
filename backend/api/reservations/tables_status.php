<?php
/**
 * GET /api/reservations/tables_status.php?date=2026-05-12&heure=20:00&duree=90&personnes=4
 *
 * Retourne l'état des 15 tables au moment demandé :
 *   {
 *     ok: true,
 *     date, heure, duree, personnes,
 *     fin: "21:30",
 *     tables: [
 *       { id, capacite, emplacement,
 *         statut: "libre" | "occupee" | "trop_petite",
 *         conflit: { num, heure, fin, duree, nb_personnes } | null
 *       },
 *       ...
 *     ]
 *   }
 *
 * "trop_petite" = la table existe mais sa capacité < personnes
 * (libre techniquement mais non sélectionnable pour cette demande)
 */
require_once __DIR__ . '/../_bootstrap.php';
require_once __DIR__ . '/_helpers.php';

$in        = get_input();
$date      = trim ($in['date']      ?? '');
$heure     = trim ($in['heure']     ?? '');
$duree     = (int)($in['duree']     ?? RES_DURATION_MIN);
$personnes = (int)($in['personnes'] ?? 1);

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

$dt = new DateTime($date . ' ' . $heure);
if ($dt <= new DateTime()) {
    json_err('La date/heure choisie est déjà passée.', 422);
}

// --- Charger toutes les tables
$tables = db()->query('
    SELECT id, capacite, emplacement
    FROM tables_resto
    ORDER BY id ASC
')->fetchAll();

[$start, $end] = res_window($date, $heure, $duree);
$finStr = $end->format('H:i');

$result = [];
foreach ($tables as $t) {
    $tid = (int)$t['id'];
    $entry = [
        'id'          => $tid,
        'capacite'    => (int)$t['capacite'],
        'emplacement' => $t['emplacement'],
        'statut'      => 'libre',
        'conflit'     => null,
    ];

    // Capacité suffisante ?
    if ((int)$t['capacite'] < $personnes) {
        $entry['statut'] = 'trop_petite';
        // on quand même reporter un conflit s'il existe, pour l'info
    }

    // Conflit horaire ?
    $c = find_conflict($tid, $start, $end);
    if ($c) {
        $cStart = new DateTime($c['date_resa'] . ' ' . $c['heure_resa']);
        $cEnd   = (clone $cStart)->modify('+' . (int)$c['duree_minutes'] . ' minutes');
        $entry['conflit'] = [
            'num'          => $c['num_reservation'],
            'heure'        => $cStart->format('H:i'),
            'fin'          => $cEnd->format('H:i'),
            'duree'        => (int)$c['duree_minutes'],
            'nb_personnes' => (int)$c['nb_personnes'],
        ];
        // occupé prime sur "trop petite" pour ne pas masquer l'info de conflit
        $entry['statut'] = 'occupee';
    }

    $result[] = $entry;
}

// Statistiques rapides
$nbLibres   = 0;
$nbOccupees = 0;
$nbPetites  = 0;
foreach ($result as $r) {
    if      ($r['statut'] === 'libre')       $nbLibres++;
    else if ($r['statut'] === 'occupee')     $nbOccupees++;
    else if ($r['statut'] === 'trop_petite') $nbPetites++;
}

json_ok([
    'date'      => $date,
    'heure'     => $heure,
    'duree'     => $duree,
    'fin'       => $finStr,
    'personnes' => $personnes,
    'tables'    => $result,
    'stats'     => [
        'total'      => count($result),
        'libres'     => $nbLibres,
        'occupees'   => $nbOccupees,
        'trop_petites' => $nbPetites,
    ],
]);
