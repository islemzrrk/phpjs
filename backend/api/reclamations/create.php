<?php
/**
 * POST /api/reclamations/create.php
 * Body: { type, nom, email, sujet, ref?, message, date_probleme?, priorite }
 */
require_once __DIR__ . '/../_bootstrap.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_err('Méthode non autorisée.', 405);
}

$clientId = current_user_id();   // facultatif (peut être null)

$in       = get_input();
$typeIn   = strtolower(trim($in['type'] ?? 'reclamation'));
$nom      = trim($in['nom']     ?? '');
$email    = trim($in['email']   ?? '');
$sujet    = trim($in['sujet']   ?? '');
$ref      = trim($in['ref']     ?? '');
$message  = trim($in['message'] ?? '');
$dateProb = trim($in['date']    ?? '');
$prioIn   = strtolower(trim($in['priorite'] ?? 'normale'));

$TYPES = ['reclamation' => 'Réclamation', 'suggestion' => 'Suggestion', 'question' => 'Question'];
$PRIO  = ['normale' => 'Normale', 'urgent' => 'Urgent', 'critique' => 'Critique'];

$errors = [];
if (!valid_nom($nom))                 $errors['nom']     = 'Nom invalide.';
if (!valid_email($email))             $errors['email']   = 'Email invalide.';
if ($sujet === '' || strlen($sujet) > 120) $errors['sujet'] = 'Sujet requis (1-120 caractères).';
if (strlen($message) < 10)            $errors['message'] = 'Message trop court (10 min).';
if (strlen($message) > 500)           $errors['message'] = 'Message trop long (500 max).';
if (!isset($TYPES[$typeIn]))          $errors['type']    = 'Type invalide.';
if (!isset($PRIO[$prioIn]))           $errors['priorite']= 'Priorité invalide.';
if ($dateProb !== '' && !preg_match('/^\d{4}-\d{2}-\d{2}$/', $dateProb)) {
    $errors['date'] = 'Date invalide.';
} elseif ($dateProb !== '') {
    if ($dateProb > date('Y-m-d')) $errors['date'] = 'La date ne peut pas être dans le futur.';
}

if ($errors) json_err('Données invalides.', 422, ['fields' => $errors]);

$num = generate_num('REC');
for ($i = 0; $i < 5; $i++) {
    $check = db()->prepare('SELECT 1 FROM reclamations WHERE num_reclamation = ?');
    $check->execute([$num]);
    if (!$check->fetch()) break;
    $num = generate_num('REC');
}

$stmt = db()->prepare('
    INSERT INTO reclamations
        (num_reclamation, client_id, type, nom, email, sujet, reference,
         message, date_probleme, priorite, statut)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, "En cours de traitement")
');
$stmt->execute([
    $num, $clientId, $TYPES[$typeIn], $nom, $email, $sujet,
    $ref ?: null, $message, $dateProb ?: null, $PRIO[$prioIn],
]);

$id = (int) db()->lastInsertId();

json_ok([
    'message'    => 'Réclamation envoyée.',
    'reclamation' => [
        'id'              => $id,
        'num_reclamation' => $num,
        'type'            => $TYPES[$typeIn],
        'nom'             => $nom,
        'email'           => $email,
        'sujet'           => $sujet,
        'reference'       => $ref,
        'message'         => $message,
        'date_probleme'   => $dateProb,
        'priorite'        => $PRIO[$prioIn],
        'statut'          => 'En cours de traitement',
    ],
], 201);
