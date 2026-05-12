<?php
/**
 * POST /api/admin/menu/create.php
 * Body: { nom, categorie, prix, image_data?: dataURL }
 */
require_once __DIR__ . '/../../_bootstrap.php';
require_once __DIR__ . '/../../_uploads.php';
require_admin();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_err('Méthode non autorisée.', 405);
}

$in        = get_input();
$nom       = trim($in['nom']       ?? '');
$categorie = trim($in['categorie'] ?? '');
$prix      = (float)($in['prix']   ?? 0);
$dataUrl   = $in['image_data']     ?? null;

$errors = [];
if ($nom === '' || strlen($nom) > 80)             $errors['nom']       = 'Nom requis (1–80 caractères).';
if ($categorie === '' || strlen($categorie) > 30) $errors['categorie'] = 'Catégorie requise.';
if ($prix <= 0 || $prix > 9999)                   $errors['prix']      = 'Prix invalide.';
if ($errors) json_err('Données invalides.', 422, ['fields' => $errors]);

// --- Image (optionnelle)
$imgFilename = null;
if ($dataUrl) {
    $targetDir = realpath(__DIR__ . '/../../../..') . '/img menu';
    $imgFilename = save_data_url_image($dataUrl, $targetDir, $nom);
    if (!$imgFilename) {
        json_err('Image invalide (format ou taille).', 422, ['fields' => ['image' => 'Image invalide.']]);
    }
}

try {
    $stmt = db()->prepare('
        INSERT INTO plats (nom, categorie, prix, img, actif)
        VALUES (?, ?, ?, ?, 1)
    ');
    $stmt->execute([$nom, $categorie, $prix, $imgFilename]);
} catch (PDOException $e) {
    json_err('Erreur création plat : ' . $e->getMessage(), 500);
}

$id = (int) db()->lastInsertId();

json_ok([
    'message' => 'Plat créé.',
    'plat' => [
        'id'        => $id,
        'nom'       => $nom,
        'categorie' => $categorie,
        'prix'      => $prix,
        'img'       => $imgFilename,
        'actif'     => 1,
    ]
], 201);
