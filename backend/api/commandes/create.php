<?php
/**
 * POST /api/commandes/create.php
 * Body: {
 *   items: [ {id, qty}, ... ],
 *   mode_paiement: "carte" | "especes",
 *   carte?: { num, exp, cvv, nom }
 * }
 *
 * Sécurité : les prix viennent TOUJOURS de la base, jamais du client.
 */
require_once __DIR__ . '/../_bootstrap.php';

$clientId = require_login();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_err('Méthode non autorisée.', 405);
}

$in    = get_input();
$items = $in['items']         ?? [];
$mode  = trim($in['mode_paiement'] ?? '');
$carte = $in['carte']         ?? null;

if (!is_array($items) || count($items) === 0) {
    json_err('Le panier est vide.', 422);
}
if (!in_array($mode, ['carte', 'especes'], true)) {
    json_err('Mode de paiement invalide.', 422);
}

// --- Validation carte (si demandée) -------------------------------------
if ($mode === 'carte') {
    if (!is_array($carte)) json_err('Informations de carte manquantes.', 422);
    $num = preg_replace('/\s+/', '', (string)($carte['num'] ?? ''));
    $exp = (string)($carte['exp'] ?? '');
    $cvv = (string)($carte['cvv'] ?? '');
    $nom = trim((string)($carte['nom'] ?? ''));
    $errors = [];
    if (!preg_match('/^\d{16}$/', $num))          $errors['num'] = 'Numéro de carte invalide.';
    if (!preg_match('/^\d{2}\/\d{2}$/', $exp))    $errors['exp'] = "Date d'expiration invalide.";
    if (!preg_match('/^\d{3}$/', $cvv))           $errors['cvv'] = 'CVV invalide.';
    if (strlen($nom) < 2)                          $errors['nom'] = 'Nom invalide.';
    if ($errors) json_err('Carte invalide.', 422, ['fields' => $errors]);
}

// --- Charger les prix réels depuis la BD --------------------------------
$ids = [];
foreach ($items as $it) {
    if (!isset($it['id']) || !isset($it['qty'])) json_err('Article invalide.', 422);
    $id  = (int) $it['id'];
    $qty = (int) $it['qty'];
    if ($id <= 0 || $qty <= 0 || $qty > 50) json_err('Article invalide.', 422);
    $ids[$id] = $qty;
}

$placeholders = implode(',', array_fill(0, count($ids), '?'));
$stmt = db()->prepare("SELECT id, nom, prix FROM plats WHERE id IN ({$placeholders}) AND actif = 1");
$stmt->execute(array_keys($ids));
$plats = $stmt->fetchAll();
if (count($plats) !== count($ids)) {
    json_err('Un des plats du panier est introuvable.', 422);
}

$sousTotal = 0.0;
$lignes = [];
foreach ($plats as $p) {
    $qty       = $ids[(int)$p['id']];
    $prix      = (float) $p['prix'];
    $sousTotal += $prix * $qty;
    $lignes[]  = ['plat_id' => (int)$p['id'], 'nom' => $p['nom'], 'qty' => $qty, 'prix' => $prix];
}

$livraison = $sousTotal >= 80 ? 0.0 : 5.0;
$total     = $sousTotal + $livraison;

$modeLabel = $mode === 'carte' ? 'Carte bancaire' : 'Espèces à la livraison';

// --- Insertion ----------------------------------------------------------
$pdo = db();
$pdo->beginTransaction();
try {
    $num = generate_num('CMD');
    for ($i = 0; $i < 5; $i++) {
        $check = $pdo->prepare('SELECT 1 FROM commandes WHERE num_commande = ?');
        $check->execute([$num]);
        if (!$check->fetch()) break;
        $num = generate_num('CMD');
    }

    $stmt = $pdo->prepare('
        INSERT INTO commandes (num_commande, client_id, sous_total, livraison, total, mode_paiement, statut)
        VALUES (?, ?, ?, ?, ?, ?, "En préparation")
    ');
    $stmt->execute([$num, $clientId, $sousTotal, $livraison, $total, $modeLabel]);
    $cmdId = (int) $pdo->lastInsertId();

    $stmt = $pdo->prepare('
        INSERT INTO commande_items (commande_id, plat_id, quantite, prix_unitaire)
        VALUES (?, ?, ?, ?)
    ');
    foreach ($lignes as $l) {
        $stmt->execute([$cmdId, $l['plat_id'], $l['qty'], $l['prix']]);
    }

    $pdo->commit();
} catch (Throwable $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    json_err('Erreur lors de la création de la commande : ' . $e->getMessage(), 500);
}

json_ok([
    'message'  => 'Commande enregistrée.',
    'commande' => [
        'id'            => $cmdId,
        'num_commande'  => $num,
        'sous_total'    => $sousTotal,
        'livraison'     => $livraison,
        'total'         => $total,
        'mode_paiement' => $modeLabel,
        'statut'        => 'En préparation',
        'lignes'        => $lignes,
        'date'          => date('d/m/Y'),
    ],
], 201);
