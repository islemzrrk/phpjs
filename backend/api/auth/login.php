<?php
/**
 * POST /api/auth/login.php
 * Body: { email, mot_de_passe }
 */
require_once __DIR__ . '/../_bootstrap.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_err('Méthode non autorisée.', 405);
}

$in    = get_input();
$email = trim($in['email']        ?? '');
$mdp   = (string)($in['mot_de_passe'] ?? '');

if (!valid_email($email) || $mdp === '') {
    json_err('Email ou mot de passe invalide.', 422);
}

$stmt = db()->prepare('SELECT id, nom, email, telephone, adresse, mot_de_passe, role FROM clients WHERE email = ? LIMIT 1');
$stmt->execute([$email]);
$client = $stmt->fetch();

if (!$client || !password_verify($mdp, $client['mot_de_passe'])) {
    json_err('Email ou mot de passe incorrect.', 401);
}

$_SESSION['client_id'] = (int) $client['id'];
$_SESSION['role']      = $client['role'];

unset($client['mot_de_passe']);

json_ok([
    'message' => 'Connexion réussie.',
    'client'  => $client
]);
