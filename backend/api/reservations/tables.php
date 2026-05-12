<?php
/**
 * GET /api/reservations/tables.php
 * Liste les tables du restaurant.
 */
require_once __DIR__ . '/../_bootstrap.php';

$rows = db()->query('SELECT id, capacite, emplacement FROM tables_resto ORDER BY id')->fetchAll();

json_ok(['tables' => $rows]);
