<?php
/**
 * POST /api/admin/menu/update.php
 * Body: { id, nom, categorie, prix, actif?, image_data?: dataURL }
 */
require_once __DIR__ . '/../../_bootstrap.php';
require_once __DIR__ . '/../../_uploads.php';
require_admin();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_err('Méthode non autorisée.', 405);
}

$in        = get_input();
$id        = (int)($in['id']       ?? 0);
$nom       = trim($in['nom']       ?? '');
$categorie = trim($in['categorie'] ?? '');
$prix      = (float)($in['prix']   ?? 0);
$actif     = isset($in['actif']) ? (int)(!!$in['actif']) : 1;
$dataUrl   = $in['image_data']     ?? null;

if ($id <= 0) json_err('ID invalide.', 422);

$errors = [];
if ($nom === '' || strlen($nom) > 80)             $errors['nom']       = 'Nom requis (1–80 caractères).';
if ($categorie === '' || strlen($categorie) > 30) $errors['categorie'] = 'Catégorie requise.';
if ($prix <= 0 || $prix > 9999)                   $errors['prix']      = 'Prix invalide.';
if ($errors) json_err('Données invalides.', 422, ['fields' => $errors]);

// --- Plat existe ?
$stmt = db()->prepare('SELECT img FROM plats WHERE id = ? LIMIT 1');
$stmt->execute([$id]);
$existing = $stmt->fetch();
if (!$existing) json_err('Plat introuvable.', 404);

$imgFilename = $existing['img'];

// --- Nouvelle image ?
if ($dataUrl) {
    $targetDir = realpath(__DIR__ . '/../../../..') . '/img menu';
    $newFile   = save_data_url_image($dataUrl, $targetDir, $nom);
    if (!$newFile) {
        json_err('Image invalide (format ou taille).', 422, ['fields' => ['image' => 'Image invalide.']]);
    }
    // Supprimer l'ancienne (seulement si on l'a créée nous-mêmes — celles
    // d'origine sont conservées pour ne pas casser le seed initial)
    if ($imgFilename && preg_match('/-\d{10,}\.(jpg|png|webp|gif)$/i', $imgFilename)) {
        delete_image_file($targetDir, $imgFilename);
    }
    $imgFilename = $newFile;
}

try {
    $stmt = db()->prepare('
        UPDATE plats
        SET nom = ?, categorie = ?, prix = ?, img = ?, actif = ?
        WHERE id = ?
    ');
    $stmt->execute([$nom, $categorie, $prix, $imgFilename, $actif, $id]);
} catch (PDOException $e) {
    json_err('Erreur mise à jour : ' . $e->getMessage(), 500);
}

json_ok([
    'message' => 'Plat mis à jour.',
    'plat' => [
        'id'        => $id,
        'nom'       => $nom,
        'categorie' => $categorie,
        'prix'      => $prix,
        'img'       => $imgFilename,
        'actif'     => $actif,
    ]
]);
