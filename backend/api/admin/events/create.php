<?php
/**
 * POST /api/admin/events/create.php
 * Body: { id, nom, date_event, prix, places_total, image_data?: dataURL }
 *
 * `id` est un slug court (gultrah, karaoke, ...) — fourni par l'admin
 * pour rester cohérent avec le schéma existant.
 */
require_once __DIR__ . '/../../_bootstrap.php';
require_once __DIR__ . '/../../_uploads.php';
require_admin();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_err('Méthode non autorisée.', 405);
}

$in           = get_input();
$id           = trim($in['id']           ?? '');
$nom          = trim($in['nom']          ?? '');
$dateEvent    = trim($in['date_event']   ?? '');
$prix         = (float)($in['prix']      ?? 0);
$placesTotal  = (int)($in['places_total']?? 0);
$dataUrl      = $in['image_data']        ?? null;

$errors = [];
if (!preg_match('/^[a-z0-9_-]{2,40}$/i', $id))      $errors['id']           = 'Identifiant invalide (2–40 caractères, lettres/chiffres/_/-).';
if ($nom === '' || strlen($nom) > 120)              $errors['nom']          = 'Nom requis (1–120 caractères).';
if ($dateEvent === '' || strlen($dateEvent) > 120)  $errors['date_event']   = 'Date requise.';
if ($prix < 0 || $prix > 9999)                      $errors['prix']         = 'Prix invalide.';
if ($placesTotal < 1 || $placesTotal > 10000)       $errors['places_total'] = 'Nombre de places invalide.';
if ($errors) json_err('Données invalides.', 422, ['fields' => $errors]);

// --- ID déjà pris ?
$stmt = db()->prepare('SELECT 1 FROM events WHERE id = ? LIMIT 1');
$stmt->execute([$id]);
if ($stmt->fetch()) json_err('Cet identifiant existe déjà.', 409, ['fields' => ['id' => 'Déjà utilisé.']]);

// --- Image (optionnelle)
$imgFilename = null;
if ($dataUrl) {
    $targetDir = realpath(__DIR__ . '/../../../..') . '/events';
    $imgFilename = save_data_url_image($dataUrl, $targetDir, $id);
    if (!$imgFilename) {
        json_err('Image invalide (format ou taille).', 422, ['fields' => ['image' => 'Image invalide.']]);
    }
}

try {
    $stmt = db()->prepare('
        INSERT INTO events (id, nom, date_event, prix, places_total, places_restantes, image)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    ');
    $stmt->execute([$id, $nom, $dateEvent, $prix, $placesTotal, $placesTotal, $imgFilename]);
} catch (PDOException $e) {
    json_err('Erreur création événement : ' . $e->getMessage(), 500);
}

json_ok([
    'message' => 'Événement créé.',
    'event' => [
        'id'               => $id,
        'nom'              => $nom,
        'date_event'       => $dateEvent,
        'prix'             => $prix,
        'places_total'     => $placesTotal,
        'places_restantes' => $placesTotal,
        'image'            => $imgFilename,
        'nb_reservations'  => 0,
    ]
], 201);
