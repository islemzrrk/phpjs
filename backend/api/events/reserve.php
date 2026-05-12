<?php
/**
 * POST /api/events/reserve.php
 * Body: { event_id, nom, telephone, places }
 */
require_once __DIR__ . '/../_bootstrap.php';

$clientId = require_login();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_err('Méthode non autorisée.', 405);
}

$in       = get_input();
$eventId  = trim($in['event_id']  ?? '');
$nom      = trim($in['nom']       ?? '');
$tel      = trim($in['telephone'] ?? '');
$places   = (int)($in['places']   ?? 1);

$errors = [];
if ($eventId === '')         $errors['event_id'] = 'Évènement requis.';
if (!valid_nom($nom))        $errors['nom']      = 'Nom invalide.';
if (!valid_tel($tel))        $errors['tel']      = 'Téléphone invalide.';
if ($places < 1 || $places > 20) $errors['places'] = 'Nombre de places invalide.';
if ($errors) json_err('Données invalides.', 422, ['fields' => $errors]);

$pdo = db();
$pdo->beginTransaction();
try {
    $stmt = $pdo->prepare('SELECT id, nom, prix, places_restantes FROM events WHERE id = ? FOR UPDATE');
    $stmt->execute([$eventId]);
    $event = $stmt->fetch();
    if (!$event) {
        $pdo->rollBack();
        json_err("Évènement inconnu.", 404);
    }
    if ((int)$event['places_restantes'] < $places) {
        $pdo->rollBack();
        json_err("Plus assez de places disponibles ({$event['places_restantes']} restantes).", 409);
    }

    $total = (float)$event['prix'] * $places;

    $stmt = $pdo->prepare('
        INSERT INTO event_reservations (event_id, client_id, nom, telephone, places, total)
        VALUES (?, ?, ?, ?, ?, ?)
    ');
    $stmt->execute([$eventId, $clientId, $nom, $tel, $places, $total]);
    $id = (int) $pdo->lastInsertId();

    $stmt = $pdo->prepare('UPDATE events SET places_restantes = places_restantes - ? WHERE id = ?');
    $stmt->execute([$places, $eventId]);

    $pdo->commit();
} catch (Throwable $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    json_err('Erreur serveur : ' . $e->getMessage(), 500);
}

json_ok([
    'message'     => 'Réservation confirmée.',
    'reservation' => [
        'id'    => $id,
        'event' => $event['nom'],
        'nom'   => $nom,
        'tel'   => $tel,
        'places'=> $places,
        'total' => $total,
    ],
], 201);
