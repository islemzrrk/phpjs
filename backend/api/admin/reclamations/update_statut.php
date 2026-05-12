<?php
/**
 * POST /api/admin/reclamations/update_statut.php
 * Body: { id, statut }
 */
require_once __DIR__ . '/../../_bootstrap.php';
require_admin();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_err('Méthode non autorisée.', 405);
}

$in     = get_input();
$id     = (int)($in['id']     ?? 0);
$statut = trim($in['statut']  ?? '');

if ($id <= 0) json_err('ID invalide.', 422);
$valides = ['En cours de traitement', 'Résolu', 'Fermé'];
if (!in_array($statut, $valides, true)) {
    json_err('Statut invalide.', 422);
}

$stmt = db()->prepare('UPDATE reclamations SET statut = ? WHERE id = ?');
$stmt->execute([$statut, $id]);

if ($stmt->rowCount() === 0) {
    json_err('Réclamation introuvable.', 404);
}

json_ok(['message' => 'Statut mis à jour.', 'statut' => $statut]);
