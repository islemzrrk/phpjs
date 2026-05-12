<?php
/**
 * Logique métier des réservations.
 */

const RES_DURATION_MIN = 90;

function res_window(string $date, string $heure, int $duree = RES_DURATION_MIN): array {
    $start = new DateTime($date . ' ' . $heure);
    $end   = (clone $start)->modify('+' . $duree . ' minutes');
    return [$start, $end];
}

/**
 * Y a-t-il déjà une réservation qui chevauche [start, end) sur cette table ?
 * Retourne la réservation conflictuelle (ou null).
 *
 * BUG CORRIGÉ : PDO interdit les paramètres nommés en double (:start_date
 * apparaissait deux fois dans BETWEEN). On utilise maintenant :sd1 et :sd2.
 */
function find_conflict(int $tableId, DateTime $start, DateTime $end, ?int $excludeResId = null): ?array {
    $sql = "
        SELECT id, num_reservation, date_resa, heure_resa, duree_minutes, nb_personnes
        FROM reservations
        WHERE table_id = :tid
          AND statut   = 'Confirmée'
          AND date_resa BETWEEN DATE_SUB(:sd1, INTERVAL 1 DAY) AND DATE_ADD(:sd2, INTERVAL 1 DAY)
    ";
    if ($excludeResId) {
        $sql .= " AND id <> :exclude";
    }

    $stmt = db()->prepare($sql);
    $params = [
        ':tid' => $tableId,
        ':sd1' => $start->format('Y-m-d'),
        ':sd2' => $start->format('Y-m-d'),
    ];
    if ($excludeResId) $params[':exclude'] = $excludeResId;
    $stmt->execute($params);

    while ($r = $stmt->fetch()) {
        $rStart = new DateTime($r['date_resa'] . ' ' . $r['heure_resa']);
        $rEnd   = (clone $rStart)->modify('+' . (int)$r['duree_minutes'] . ' minutes');
        if ($start < $rEnd && $end > $rStart) {
            return $r;
        }
    }
    return null;
}

/**
 * Retourne la liste des prochains créneaux libres pour une table donnée.
 */
function next_free_slots(int $tableId, string $fromDate, string $fromHeure, int $duree = RES_DURATION_MIN, int $maxSlots = 5, int $daysAhead = 7): array {
    $hours = ['09:00','10:00','11:00','12:00','13:00','14:00','15:00','16:00',
              '17:00','18:00','19:00','20:00','21:00','22:00','23:00'];

    $from   = new DateTime($fromDate . ' ' . $fromHeure);
    $now    = new DateTime();
    $cursor = max($from, $now);
    $slots  = [];

    for ($d = 0; $d < $daysAhead && count($slots) < $maxSlots; $d++) {
        $day = (clone $cursor)->modify("+{$d} days")->format('Y-m-d');

        foreach ($hours as $h) {
            $slot = new DateTime($day . ' ' . $h);
            if ($slot <= $now) continue;
            if ($d === 0 && $slot < $cursor) continue;

            [$s, $e] = res_window($day, $h, $duree);
            if (!find_conflict($tableId, $s, $e)) {
                $slots[] = [
                    'date'  => $day,
                    'heure' => $h,
                    'iso'   => $slot->format(DATE_ATOM),
                ];
                if (count($slots) >= $maxSlots) break 2;
            }
        }
    }

    return $slots;
}

/**
 * Tente de trouver une table libre pour $nbPersonnes à la date/heure données.
 */
function auto_assign_table(int $nbPersonnes, string $date, string $heure, int $duree = RES_DURATION_MIN): ?int {
    $stmt = db()->prepare('
        SELECT id, capacite FROM tables_resto
        WHERE capacite >= ?
        ORDER BY capacite ASC, id ASC
    ');
    $stmt->execute([$nbPersonnes]);
    $tables = $stmt->fetchAll();

    [$s, $e] = res_window($date, $heure, $duree);
    foreach ($tables as $t) {
        if (!find_conflict((int)$t['id'], $s, $e)) {
            return (int) $t['id'];
        }
    }
    return null;
}