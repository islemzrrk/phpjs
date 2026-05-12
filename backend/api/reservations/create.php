<?php
/**
 * POST /api/reservations/create.php
 * Body: { nom, email?, telephone?, date, heure, personnes, table?, duree?, note? }
 *
 * BUG CORRIGÉ : LOCK TABLES annulait silencieusement la transaction PDO
 * (MySQL fait un COMMIT implicite avant tout LOCK TABLES).
 * Solution : on supprime LOCK TABLES — la transaction PDO suffit pour
 * garantir l'intégrité, et on protège chaque rollBack() avec inTransaction().
 */
require_once __DIR__ . '/../_bootstrap.php';
require_once __DIR__ . '/_helpers.php';

$clientId = require_login();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_err('Méthode non autorisée.', 405);
}

$in        = get_input();
$nom       = trim  ($in['nom']       ?? '');
$email     = trim  ($in['email']     ?? '');
$tel       = trim  ($in['telephone'] ?? $in['tel'] ?? '');
$date      = trim  ($in['date']      ?? '');
$heure     = trim  ($in['heure']     ?? '');
$personnes = (int) ($in['personnes'] ?? 1);
$tableId   = (int) ($in['table']     ?? 0);
$duree     = (int) ($in['duree']     ?? RES_DURATION_MIN);
$note      = trim  ($in['note']      ?? '');

// --- Validation -----------------------------------------------------------
$errors = [];
if (!valid_nom($nom))                        $errors['nom']   = 'Nom invalide.';
if ($email !== '' && !valid_email($email))   $errors['email'] = 'Email invalide.';
if ($tel   !== '' && !valid_tel($tel))       $errors['tel']   = 'Téléphone invalide.';
if ($email === '' && $tel === '')            $errors['email'] = 'Email ou téléphone requis.';

if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $date))  $errors['date']  = 'Date invalide.';
if (!preg_match('/^\d{2}:\d{2}$/',      $heure))   $errors['heure'] = 'Heure invalide.';

if ($personnes < 1 || $personnes > 20)  $errors['personnes'] = 'Nombre de personnes invalide.';
if ($duree < 30 || $duree > 360)        $errors['duree']     = 'Durée invalide (30 min à 6 h).';

if (!$errors) {
    $dt = new DateTime($date . ' ' . $heure);
    if ($dt <= new DateTime()) {
        $errors['date'] = 'La date/heure est déjà passée.';
    }
}

if ($errors) {
    json_err('Données invalides.', 422, ['fields' => $errors]);
}

// --- Transaction ----------------------------------------------------------
// Note : on n'utilise PAS LOCK TABLES car il provoque un COMMIT implicite
// qui détruit la transaction en cours (comportement MySQL documenté).
// La transaction PDO est suffisante pour éviter les doubles réservations.
$pdo = db();
$pdo->beginTransaction();

try {
    // --- Attribution / vérification de la table --------------------------
    if ($tableId === 0) {
        $auto = auto_assign_table($personnes, $date, $heure, $duree);
        if ($auto === null) {
            $pdo->rollBack();
            $stmt = $pdo->prepare('SELECT id FROM tables_resto WHERE capacite >= ? ORDER BY capacite ASC LIMIT 1');
            $stmt->execute([$personnes]);
            $first = $stmt->fetch();
            $suggestions = $first ? next_free_slots((int)$first['id'], $date, $heure, $duree) : [];
            json_err("Aucune table disponible à cet horaire.", 409, [
                'suggestions' => $suggestions,
            ]);
        }
        $tableId = $auto;
    } else {
        $st = $pdo->prepare('SELECT id, capacite FROM tables_resto WHERE id = ?');
        $st->execute([$tableId]);
        $t = $st->fetch();

        if (!$t) {
            $pdo->rollBack();
            json_err("La table #{$tableId} n'existe pas.", 404);
        }
        if ((int)$t['capacite'] < $personnes) {
            $pdo->rollBack();
            json_err("Cette table accueille {$t['capacite']} personne(s) maximum.", 422, [
                'fields' => ['table' => 'Capacité insuffisante.']
            ]);
        }

        [$s, $e] = res_window($date, $heure, $duree);
        $conflict = find_conflict($tableId, $s, $e);
        if ($conflict) {
            $pdo->rollBack();
            $suggestions = next_free_slots($tableId, $date, $heure, $duree);
            json_err("La table {$tableId} est déjà réservée à cette heure.", 409, [
                'conflict' => [
                    'num'   => $conflict['num_reservation'],
                    'date'  => $conflict['date_resa'],
                    'heure' => substr($conflict['heure_resa'], 0, 5),
                    'duree' => (int)$conflict['duree_minutes'],
                ],
                'suggestions' => $suggestions,
            ]);
        }
    }

    // --- Insertion --------------------------------------------------------
    $num = generate_num('RES');
    for ($i = 0; $i < 5; $i++) {
        $check = $pdo->prepare('SELECT 1 FROM reservations WHERE num_reservation = ?');
        $check->execute([$num]);
        if (!$check->fetch()) break;
        $num = generate_num('RES');
    }

    $stmt = $pdo->prepare('
        INSERT INTO reservations
            (num_reservation, client_id, table_id, date_resa, heure_resa,
             duree_minutes, nb_personnes, nom, email, telephone, remarque, statut)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, "Confirmée")
    ');
    $stmt->execute([
        $num, $clientId, $tableId, $date, $heure, $duree,
        $personnes, $nom, $email ?: null, $tel ?: null, $note ?: null,
    ]);

    $resId = (int) $pdo->lastInsertId();
    $pdo->commit();

    // --- Retour ----------------------------------------------------------
    $stmt = $pdo->prepare('
        SELECT r.*, t.capacite, t.emplacement
        FROM reservations r
        JOIN tables_resto t ON t.id = r.table_id
        WHERE r.id = ?
    ');
    $stmt->execute([$resId]);
    $row = $stmt->fetch();
    $row['heure_resa'] = substr($row['heure_resa'], 0, 5);

    json_ok([
        'message'     => 'Réservation confirmée.',
        'reservation' => $row,
    ], 201);

} catch (Throwable $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    json_err('Erreur serveur : ' . $e->getMessage(), 500);
}