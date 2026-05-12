<?php
/**
 * POST /api/admin/events/delete.php
 * Body: { id }
 *
 * Supprime l'événement. Avec ON DELETE CASCADE sur event_reservations,
 * toutes les réservations liées sont aussi supprimées.
 */
require_once __DIR__ . '/../../_bootstrap.php';
require_once __DIR__ . '/../../_uploads.php';
require_admin();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_err('Méthode non autorisée.', 405);
}

$in = get_input();
$id = trim($in['id'] ?? '');
if ($id === '') json_err('ID requis.', 422);

// --- Récupère l'image
$stmt = db()->prepare('SELECT image FROM events WHERE id = ? LIMIT 1');
$stmt->execute([$id]);
$event = $stmt->fetch();
if (!$event) json_err('Événement introuvable.', 404);

try {
    db()->prepare('DELETE FROM events WHERE id = ?')->execute([$id]);
} catch (PDOException $e) {
    json_err('Erreur suppression : ' . $e->getMessage(), 500);
}

// Supprime le fichier image s'il a été uploadé par l'admin
if (!empty($event['image']) && preg_match('/-\d{10,}\.(jpg|png|webp|gif)$/i', $event['image'])) {
    $targetDir = realpath(__DIR__ . '/../../../..') . '/events';
    delete_image_file($targetDir, $event['image']);
}

json_ok(['message' => 'Événement supprimé.']);
