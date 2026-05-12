<?php
/**
 * GET /api/commandes/list.php
 * Liste les commandes du client connecté (20 plus récentes).
 */
require_once __DIR__ . '/../_bootstrap.php';

$clientId = require_login();

$stmt = db()->prepare('
    SELECT id, num_commande, sous_total, livraison, total, mode_paiement, statut, created_at
    FROM commandes
    WHERE client_id = ?
    ORDER BY created_at DESC
    LIMIT 20
');
$stmt->execute([$clientId]);
$cmds = $stmt->fetchAll();

if ($cmds) {
    $ids = array_column($cmds, 'id');
    $place = implode(',', array_fill(0, count($ids), '?'));
    $stmt = db()->prepare("
        SELECT ci.commande_id, ci.quantite, ci.prix_unitaire, p.nom
        FROM commande_items ci
        JOIN plats p ON p.id = ci.plat_id
        WHERE ci.commande_id IN ({$place})
    ");
    $stmt->execute($ids);
    $itemsByCmd = [];
    foreach ($stmt->fetchAll() as $r) {
        $itemsByCmd[(int)$r['commande_id']][] = [
            'nom'  => $r['nom'],
            'qty'  => (int)$r['quantite'],
            'prix' => (float)$r['prix_unitaire'],
        ];
    }
    foreach ($cmds as &$c) {
        $c['items'] = $itemsByCmd[(int)$c['id']] ?? [];
        $c['articles'] = implode(', ', array_map(
            fn($i) => $i['nom'] . ' ×' . $i['qty'],
            $c['items']
        ));
        $c['sous_total'] = (float)$c['sous_total'];
        $c['livraison']  = (float)$c['livraison'];
        $c['total']      = (float)$c['total'];
    }
}

json_ok(['commandes' => $cmds]);
