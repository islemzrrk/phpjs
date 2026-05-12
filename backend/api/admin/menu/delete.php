<?php
/**
 * POST /api/admin/menu/delete.php
 * Body: { id }
 *
 * Si le plat est référencé dans des commandes passées, on ne peut pas
 * le supprimer (FK RESTRICT). Dans ce cas on bascule simplement actif=0.
 */
require_once __DIR__ . '/../../_bootstrap.php';
require_once __DIR__ . '/../../_uploads.php';
require_admin();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_err('Méthode non autorisée.', 405);
}

$in = get_input();
$id = (int)($in['id'] ?? 0);
if ($id <= 0) json_err('ID invalide.', 422);

// --- Récupère l'image pour pouvoir la supprimer après
$stmt = db()->prepare('SELECT img FROM plats WHERE id = ? LIMIT 1');
$stmt->execute([$id]);
$plat = $stmt->fetch();
if (!$plat) json_err('Plat introuvable.', 404);

// --- Le plat est-il référencé dans des commandes ?
$ref = db()->prepare('SELECT 1 FROM commande_items WHERE plat_id = ? LIMIT 1');
$ref->execute([$id]);
$used = (bool) $ref->fetch();

if ($used) {
    // On désactive plutôt que supprimer (préserve l'historique)
    db()->prepare('UPDATE plats SET actif = 0 WHERE id = ?')->execute([$id]);
    json_ok([
        'message' => 'Plat désactivé (présent dans des commandes existantes, suppression impossible).',
        'soft'    => true,
    ]);
}

try {
    db()->prepare('DELETE FROM plats WHERE id = ?')->execute([$id]);
} catch (PDOException $e) {
    json_err('Erreur suppression : ' . $e->getMessage(), 500);
}

// Supprime le fichier image s'il a été uploadé par l'admin
if (!empty($plat['img']) && preg_match('/-\d{10,}\.(jpg|png|webp|gif)$/i', $plat['img'])) {
    $targetDir = realpath(__DIR__ . '/../../../..') . '/img menu';
    delete_image_file($targetDir, $plat['img']);
}

json_ok(['message' => 'Plat supprimé.']);
