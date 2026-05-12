<?php
/**
 * GET /api/reservations/list.php
 * Liste les réservations du client connecté (les 20 plus récentes).
 */
require_once __DIR__ . '/../_bootstrap.php';

$clientId = require_login();

$stmt = db()->prepare('
    SELECT r.id, r.num_reservation, r.table_id, r.date_resa, r.heure_resa,
           r.duree_minutes, r.nb_personnes, r.nom, r.email, r.telephone,
           r.remarque, r.statut, r.created_at,
           t.capacite, t.emplacement
    FROM reservations r
    JOIN tables_resto t ON t.id = r.table_id
    WHERE r.client_id = ?
    ORDER BY r.created_at DESC
    LIMIT 20
');
$stmt->execute([$clientId]);
$rows = $stmt->fetchAll();

foreach ($rows as &$r) {
    $r['heure_resa'] = substr($r['heure_resa'], 0, 5);
}

json_ok(['reservations' => $rows]);
