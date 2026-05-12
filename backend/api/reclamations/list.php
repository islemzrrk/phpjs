<?php
/**
 * GET /api/reclamations/list.php
 * Renvoie les réclamations du client connecté.
 */
require_once __DIR__ . '/../_bootstrap.php';

$clientId = require_login();

$stmt = db()->prepare('
    SELECT id, num_reclamation, type, nom, email, sujet, reference,
           message, date_probleme, priorite, statut, created_at
    FROM reclamations
    WHERE client_id = ?
    ORDER BY created_at DESC
    LIMIT 30
');
$stmt->execute([$clientId]);

json_ok(['reclamations' => $stmt->fetchAll()]);
