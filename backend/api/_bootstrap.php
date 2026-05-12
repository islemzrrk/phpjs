<?php
/**
 * Inclus en tête de CHAQUE endpoint API.
 */

// --- Fuseau horaire (Tunisie = UTC+1)
date_default_timezone_set('Africa/Tunis');

// --- Session
if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

// --- Headers
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

// --- CORS (autorise les appels depuis le front en local)
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin) {
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Vary: Origin');
} else {
    header('Access-Control-Allow-Origin: *');
}
header('Access-Control-Allow-Credentials: true');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Accept');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

require_once __DIR__ . '/../config/database.php';

// --- Helpers JSON ----------------------------------------------------------
function json_ok($data = [], int $code = 200): void {
    http_response_code($code);
    echo json_encode(array_merge(['ok' => true], $data),
        JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function json_err(string $msg, int $code = 400, array $extra = []): void {
    http_response_code($code);
    echo json_encode(array_merge(['ok' => false, 'error' => $msg], $extra),
        JSON_UNESCAPED_UNICODE);
    exit;
}

/**
 * Récupère le payload JSON (POST body) OU les paramètres GET.
 * Renvoie un tableau associatif.
 */
function get_input(): array {
    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        return $_GET;
    }
    $raw = file_get_contents('php://input');
    if ($raw) {
        $json = json_decode($raw, true);
        if (is_array($json)) return $json;
    }
    return $_POST;
}

// --- Helpers session -------------------------------------------------------
function current_user_id(): ?int {
    return $_SESSION['client_id'] ?? null;
}

function current_user_role(): ?string {
    return $_SESSION['role'] ?? null;
}

function require_login(): int {
    $id = current_user_id();
    if (!$id) {
        json_err('Vous devez être connecté.', 401);
    }
    return $id;
}

function require_admin(): int {
    $id = require_login();
    // On revérifie en base — la session pourrait être obsolète
    $stmt = db()->prepare('SELECT role FROM clients WHERE id = ? LIMIT 1');
    $stmt->execute([$id]);
    $row = $stmt->fetch();
    if (!$row || $row['role'] !== 'admin') {
        json_err('Accès réservé à l\'administrateur.', 403);
    }
    return $id;
}

// --- Validation ------------------------------------------------------------
function valid_email(string $v): bool {
    return (bool) filter_var(trim($v), FILTER_VALIDATE_EMAIL);
}

function valid_nom(string $v): bool {
    $v = trim($v);
    return preg_match('/^[a-zA-ZÀ-ÿ\s\'\-]{2,50}$/u', $v) === 1;
}

function valid_tel(string $v): bool {
    $v = preg_replace('/\s/', '', $v);
    return preg_match('/^(\+216|00216)?[\s\-]?[2-9]\d{7}$/', $v) === 1;
}

/**
 * Construit un numéro unique du type "RES-123456".
 */
function generate_num(string $prefix): string {
    return $prefix . '-' . random_int(100000, 999999);
}

/**
 * Formate un montant comme "12,500 TND" (cohérent avec le front).
 */
function prix_fmt(float $n): string {
    return number_format($n, 3, ',', '') . ' TND';
}
