<?php
/**
 * POST /api/admin/events/update.php
 * Body: { id, nom, date_event, prix, places_total, image_data?: dataURL }
 *
 * places_total peut être augmenté ou diminué :
 *   - si on l'augmente   → places_restantes augmente du même delta
 *   - si on le diminue   → places_restantes diminue, mais ne descend
 *                          jamais en dessous de 0 (les réservations déjà
 *                          confirmées sont préservées).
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

if ($id === '') json_err('ID requis.', 422);

$errors = [];
if ($nom === '' || strlen($nom) > 120)              $errors['nom']          = 'Nom requis (1–120 caractères).';
if ($dateEvent === '' || strlen($dateEvent) > 120)  $errors['date_event']   = 'Date requise.';
if ($prix < 0 || $prix > 9999)                      $errors['prix']         = 'Prix invalide.';
if ($placesTotal < 1 || $placesTotal > 10000)       $errors['places_total'] = 'Nombre de places invalide.';
if ($errors) json_err('Données invalides.', 422, ['fields' => $errors]);

// --- Event existe ?
$stmt = db()->prepare('SELECT places_total, places_restantes, image FROM events WHERE id = ? LIMIT 1');
$stmt->execute([$id]);
$existing = $stmt->fetch();
if (!$existing) json_err('Événement introuvable.', 404);

$ancienTotal     = (int) $existing['places_total'];
$ancienRestantes = (int) $existing['places_restantes'];
$reservees       = $ancienTotal - $ancienRestantes;

// Nouvelle valeur de places_restantes
$nouvellesRestantes = max(0, $placesTotal - $reservees);

$imgFilename = $existing['image'];

// --- Nouvelle image ?
if ($dataUrl) {
    $targetDir = realpath(__DIR__ . '/../../../..') . '/events';
    $newFile = save_data_url_image($dataUrl, $targetDir, $id);
    if (!$newFile) {
        json_err('Image invalide (format ou taille).', 422, ['fields' => ['image' => 'Image invalide.']]);
    }
    // Supprime l'ancienne seulement si elle a été uploadée par l'admin
    if ($imgFilename && preg_match('/-\d{10,}\.(jpg|png|webp|gif)$/i', $imgFilename)) {
        delete_image_file($targetDir, $imgFilename);
    }
    $imgFilename = $newFile;
}

try {
    $stmt = db()->prepare('
        UPDATE events
        SET nom = ?, date_event = ?, prix = ?, places_total = ?, places_restantes = ?, image = ?
        WHERE id = ?
    ');
    $stmt->execute([$nom, $dateEvent, $prix, $placesTotal, $nouvellesRestantes, $imgFilename, $id]);
} catch (PDOException $e) {
    json_err('Erreur mise à jour : ' . $e->getMessage(), 500);
}

json_ok([
    'message' => 'Événement mis à jour.',
    'event' => [
        'id'               => $id,
        'nom'              => $nom,
        'date_event'       => $dateEvent,
        'prix'             => $prix,
        'places_total'     => $placesTotal,
        'places_restantes' => $nouvellesRestantes,
        'image'            => $imgFilename,
        'nb_reservations'  => $reservees,
    ]
]);
