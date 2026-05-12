<?php
/**
 * GET /api/admin/reclamations/list.php
 * Renvoie TOUTES les réclamations + nombre de réponses pour chacune.
 *
 * Paramètres optionnels (query string) :
 *   - statut  : "En cours de traitement" | "Résolu" | "Fermé"
 *   - q       : recherche libre dans nom/email/sujet/num_reclamation
 */
require_once __DIR__ . '/../../_bootstrap.php';
require_admin();

$in     = get_input();
$statut = trim($in['statut'] ?? '');
$q      = trim($in['q']      ?? '');

$sql  = "
    SELECT
        r.id, r.num_reclamation, r.client_id, r.type, r.nom, r.email,
        r.sujet, r.reference, r.message, r.date_probleme, r.priorite,
        r.statut, r.created_at,
        (SELECT COUNT(*) FROM reclamation_reponses rr WHERE rr.reclamation_id = r.id) AS nb_reponses
    FROM reclamations r
    WHERE 1=1
";
$params = [];

if (in_array($statut, ['En cours de traitement', 'Résolu', 'Fermé'], true)) {
    $sql .= ' AND r.statut = ?';
    $params[] = $statut;
}
if ($q !== '') {
    $sql .= ' AND (r.nom LIKE ? OR r.email LIKE ? OR r.sujet LIKE ? OR r.num_reclamation LIKE ?)';
    $like = '%' . $q . '%';
    array_push($params, $like, $like, $like, $like);
}

$sql .= ' ORDER BY
            CASE r.priorite WHEN "Critique" THEN 0 WHEN "Urgent" THEN 1 ELSE 2 END,
            r.created_at DESC';

$stmt = db()->prepare($sql);
$stmt->execute($params);
$rows = $stmt->fetchAll();

foreach ($rows as &$r) {
    $r['nb_reponses'] = (int) $r['nb_reponses'];
}

json_ok(['reclamations' => $rows]);
