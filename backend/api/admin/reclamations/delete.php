<?php
/**
 * POST /api/admin/reclamations/delete.php
 * Body: { id }
 */
require_once __DIR__ . '/../../_bootstrap.php';
require_admin();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_err('Méthode non autorisée.', 405);
}

$in = get_input();
$id = (int)($in['id'] ?? 0);
if ($id <= 0) json_err('ID invalide.', 422);

$stmt = db()->prepare('DELETE FROM reclamations WHERE id = ?');
$stmt->execute([$id]);

if ($stmt->rowCount() === 0) {
    json_err('Réclamation introuvable.', 404);
}

json_ok(['message' => 'Réclamation supprimée.']);
