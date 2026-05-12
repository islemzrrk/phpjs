<?php
/**
 * GET /api/menu/list.php
 * Retourne la liste des plats actifs.
 */
require_once __DIR__ . '/../_bootstrap.php';

$rows = db()->query('
    SELECT id, nom, categorie, prix, img
    FROM plats
    WHERE actif = 1
    ORDER BY categorie, id
')->fetchAll();

// PHP renvoie DECIMAL en string → on convertit en float
foreach ($rows as &$r) {
    $r['prix'] = (float) $r['prix'];
}

json_ok(['plats' => $rows]);
