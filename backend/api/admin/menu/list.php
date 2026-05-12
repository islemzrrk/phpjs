<?php
/**
 * GET /api/admin/menu/list.php
 * Admin uniquement — renvoie TOUS les plats (actifs et inactifs).
 */
require_once __DIR__ . '/../../_bootstrap.php';
require_admin();

$rows = db()->query('
    SELECT id, nom, categorie, prix, img, actif
    FROM plats
    ORDER BY categorie, id
')->fetchAll();

foreach ($rows as &$r) {
    $r['prix']  = (float) $r['prix'];
    $r['actif'] = (int)   $r['actif'];
}

json_ok(['plats' => $rows]);
