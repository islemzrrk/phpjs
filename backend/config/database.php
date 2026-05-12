<?php
/**
 * Connexion MySQL via PDO
 * Adapte les paramètres ci-dessous à ton environnement (XAMPP, WAMP, ...).
 */

define('DB_HOST', 'localhost');
define('DB_NAME', 'friends_and_fries');
define('DB_USER', 'root');     // XAMPP : root
define('DB_PASS', '');         // XAMPP : vide par défaut
define('DB_CHARSET', 'utf8mb4');

function db(): PDO {
    static $pdo = null;
    if ($pdo === null) {
        $dsn = 'mysql:host=' . DB_HOST . ';dbname=' . DB_NAME . ';charset=' . DB_CHARSET;
        try {
            $pdo = new PDO($dsn, DB_USER, DB_PASS, [
                PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES   => false,
            ]);
        } catch (PDOException $e) {
            http_response_code(500);
            header('Content-Type: application/json; charset=utf-8');
            echo json_encode([
                'ok'    => false,
                'error' => 'Connexion à la base impossible : ' . $e->getMessage()
            ]);
            exit;
        }
    }
    return $pdo;
}
