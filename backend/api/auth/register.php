<?php
/**
 * POST /api/auth/register.php
 * Body: { nom, email, telephone, adresse?, mot_de_passe }
 * Crée toujours un compte avec role = 'client'.
 */
require_once __DIR__ . '/../_bootstrap.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_err('Méthode non autorisée.', 405);
}

$in = get_input();

$nom      = trim($in['nom']          ?? '');
$email    = trim($in['email']        ?? '');
$tel      = trim($in['telephone']    ?? '');
$adresse  = trim($in['adresse']      ?? '');
$mdp      = (string)($in['mot_de_passe'] ?? '');

// --- Validation
$errors = [];
if (!valid_nom($nom))     $errors['nom']          = 'Nom invalide (2 à 50 lettres).';
if (!valid_email($email)) $errors['email']        = 'Adresse email invalide.';
if (!valid_tel($tel))     $errors['telephone']    = 'Téléphone invalide (ex: +21612345678).';
if (strlen($mdp) < 6)     $errors['mot_de_passe'] = 'Mot de passe trop court (min 6 caractères).';

if ($errors) {
    json_err('Données invalides.', 422, ['fields' => $errors]);
}

// --- Email déjà utilisé ?
$stmt = db()->prepare('SELECT id FROM clients WHERE email = ? LIMIT 1');
$stmt->execute([$email]);
if ($stmt->fetch()) {
    json_err('Cet email est déjà utilisé.', 409, ['fields' => ['email' => 'Cet email est déjà utilisé.']]);
}

// --- Insertion (toujours client, jamais admin via inscription publique)
$hash = password_hash($mdp, PASSWORD_DEFAULT);

try {
    $stmt = db()->prepare('
        INSERT INTO clients (nom, email, telephone, adresse, mot_de_passe, role)
        VALUES (?, ?, ?, ?, ?, "client")
    ');
    $stmt->execute([$nom, $email, $tel, $adresse ?: null, $hash]);
} catch (PDOException $e) {
    json_err('Erreur lors de la création du compte : ' . $e->getMessage(), 500);
}

$id = (int) db()->lastInsertId();

// --- Connexion automatique
$_SESSION['client_id'] = $id;
$_SESSION['role']      = 'client';

json_ok([
    'message' => 'Compte créé avec succès.',
    'client'  => [
        'id'        => $id,
        'nom'       => $nom,
        'email'     => $email,
        'telephone' => $tel,
        'adresse'   => $adresse,
        'role'      => 'client'
    ]
], 201);
