<?php
/**
 * GET /api/admin/reclamations/detail.php?id=123
 * Renvoie la réclamation + ses réponses admin.
 */
require_once __DIR__ . '/../../_bootstrap.php';
require_admin();

$id = (int)($_GET['id'] ?? 0);
if ($id <= 0) json_err('ID invalide.', 422);

$stmt = db()->prepare('SELECT * FROM reclamations WHERE id = ? LIMIT 1');
$stmt->execute([$id]);
$rec = $stmt->fetch();
if (!$rec) json_err('Réclamation introuvable.', 404);

$rep = db()->prepare('
    SELECT rr.id, rr.message, rr.created_at, c.nom AS admin_nom
    FROM reclamation_reponses rr
    JOIN clients c ON c.id = rr.admin_id
    WHERE rr.reclamation_id = ?
    ORDER BY rr.created_at ASC
');
$rep->execute([$id]);

json_ok([
    'reclamation' => $rec,
    'reponses'    => $rep->fetchAll(),
]);
