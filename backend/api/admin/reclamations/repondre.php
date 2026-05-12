<?php
/**
 * POST /api/admin/reclamations/repondre.php
 * Body: { id, message }
 *
 * Enregistre une réponse admin liée à la réclamation.
 * Au passage : si la réclamation était "En cours de traitement",
 * elle passe automatiquement à "Résolu" (peut être changée ensuite).
 */
require_once __DIR__ . '/../../_bootstrap.php';
$adminId = require_admin();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_err('Méthode non autorisée.', 405);
}

$in      = get_input();
$id      = (int)($in['id']      ?? 0);
$message = trim($in['message']  ?? '');

if ($id <= 0)              json_err('ID invalide.', 422);
if (strlen($message) < 2)  json_err('Message trop court.', 422, ['fields' => ['message' => 'Message requis.']]);
if (strlen($message) > 1000) json_err('Message trop long (max 1000).', 422, ['fields' => ['message' => 'Max 1000 caractères.']]);

// --- La réclamation existe ?
$stmt = db()->prepare('SELECT id, statut FROM reclamations WHERE id = ? LIMIT 1');
$stmt->execute([$id]);
$rec = $stmt->fetch();
if (!$rec) json_err('Réclamation introuvable.', 404);

// --- Insère la réponse
$stmt = db()->prepare('
    INSERT INTO reclamation_reponses (reclamation_id, admin_id, message)
    VALUES (?, ?, ?)
');
$stmt->execute([$id, $adminId, $message]);
$repId = (int) db()->lastInsertId();

// --- Si encore "En cours", on passe à "Résolu"
if ($rec['statut'] === 'En cours de traitement') {
    db()->prepare('UPDATE reclamations SET statut = "Résolu" WHERE id = ?')->execute([$id]);
}

json_ok([
    'message' => 'Réponse envoyée.',
    'reponse' => [
        'id'         => $repId,
        'message'    => $message,
        'created_at' => date('Y-m-d H:i:s'),
    ]
], 201);
