<?php
/**
 * GET /api/auth/me.php
 * Retourne le client connecté (ou { ok:false, loggedIn:false }).
 */
require_once __DIR__ . '/../_bootstrap.php';

$id = current_user_id();
if (!$id) {
    json_ok(['loggedIn' => false, 'client' => null]);
}

$stmt = db()->prepare('SELECT id, nom, email, telephone, adresse, role FROM clients WHERE id = ? LIMIT 1');
$stmt->execute([$id]);
$client = $stmt->fetch();

if (!$client) {
    // Session orpheline
    $_SESSION = [];
    session_destroy();
    json_ok(['loggedIn' => false, 'client' => null]);
}

// Resynchronise la session avec la BDD (au cas où le rôle aurait changé)
$_SESSION['role'] = $client['role'];

json_ok(['loggedIn' => true, 'client' => $client]);
