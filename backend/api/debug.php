<?php
/**
 * PAGE DE DIAGNOSTIC — Friends And Fries
 * Accès : http://localhost/friends-and-fries/backend/api/debug.php
 * SUPPRIMER ce fichier en production !
 */
header('Content-Type: text/html; charset=utf-8');
?>
<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<title>Diagnostic — Friends And Fries</title>
<style>
  body { font-family: monospace; background: #1a1a1a; color: #eee; padding: 30px; }
  h1 { color: #f5a623; }
  h2 { color: #7ec8e3; border-bottom: 1px solid #333; padding-bottom: 6px; }
  .ok   { color: #4caf50; font-weight: bold; }
  .fail { color: #f44336; font-weight: bold; }
  .warn { color: #ff9800; }
  pre  { background: #2a2a2a; padding: 12px; border-radius: 6px; overflow-x: auto; }
  table { border-collapse: collapse; width: 100%; }
  td, th { border: 1px solid #444; padding: 8px 12px; text-align: left; }
  th { background: #333; }
</style>
</head>
<body>
<h1>🔧 Diagnostic Friends And Fries</h1>

<?php
// ── 1. PHP info ────────────────────────────────────────────────
echo "<h2>1. PHP</h2>";
echo "<p>Version : <strong>" . PHP_VERSION . "</strong></p>";
echo "<p>Fuseau horaire : <strong>" . date_default_timezone_get() . "</strong> → heure serveur : <strong>" . date('Y-m-d H:i:s') . "</strong></p>";

// ── 2. Extensions ─────────────────────────────────────────────
echo "<h2>2. Extensions PHP</h2><table><tr><th>Extension</th><th>Statut</th></tr>";
foreach (['pdo', 'pdo_mysql', 'json', 'session'] as $ext) {
    $ok = extension_loaded($ext);
    echo "<tr><td>$ext</td><td class='" . ($ok ? 'ok' : 'fail') . "'>" . ($ok ? '✅ OK' : '❌ MANQUANT') . "</td></tr>";
}
echo "</table>";

// ── 3. Connexion BDD ─────────────────────────────────────────
echo "<h2>3. Connexion MySQL</h2>";
$host = 'localhost';
$dbname = 'friends_and_fries';
$user = 'root';
$pass = '';
try {
    $pdo = new PDO(
        "mysql:host=$host;dbname=$dbname;charset=utf8mb4",
        $user, $pass,
        [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]
    );
    echo "<p class='ok'>✅ Connexion réussie à la base <strong>$dbname</strong></p>";

    // ── 4. Tables ─────────────────────────────────────────────
    echo "<h2>4. Tables dans la base</h2><table><tr><th>Table</th><th>Lignes</th><th>Statut</th></tr>";
    $required = ['clients','tables_resto','reservations','plats','commandes','commande_items','reclamations','events','event_reservations'];
    $existing = $pdo->query("SHOW TABLES")->fetchAll(PDO::FETCH_COLUMN);
    foreach ($required as $t) {
        if (in_array($t, $existing)) {
            $count = $pdo->query("SELECT COUNT(*) FROM `$t`")->fetchColumn();
            echo "<tr><td>$t</td><td>$count</td><td class='ok'>✅</td></tr>";
        } else {
            echo "<tr><td>$t</td><td>—</td><td class='fail'>❌ MANQUANTE</td></tr>";
        }
    }
    echo "</table>";

    // ── 5. Tables_resto ───────────────────────────────────────
    echo "<h2>5. Contenu de tables_resto</h2>";
    if (in_array('tables_resto', $existing)) {
        $rows = $pdo->query("SELECT * FROM tables_resto ORDER BY id")->fetchAll();
        if ($rows) {
            echo "<table><tr><th>id</th><th>capacite</th><th>emplacement</th></tr>";
            foreach ($rows as $r) echo "<tr><td>{$r['id']}</td><td>{$r['capacite']}</td><td>{$r['emplacement']}</td></tr>";
            echo "</table>";
        } else {
            echo "<p class='fail'>❌ Table vide — relancez le schema.sql</p>";
        }
    }

    // ── 6. Test tables_status simulé ─────────────────────────
    echo "<h2>6. Test logique tables_status</h2>";
    $date = date('Y-m-d', strtotime('+1 day'));
    $heure = '19:00';
    $duree = 90;
    $personnes = 2;
    try {
        $tables = $pdo->query("SELECT id, capacite, emplacement FROM tables_resto ORDER BY id ASC")->fetchAll();
        echo "<p class='ok'>✅ Requête tables_resto OK — " . count($tables) . " tables trouvées</p>";
        echo "<p>Date test : <strong>$date $heure</strong> pour $personnes personnes, durée $duree min</p>";
    } catch (Exception $e) {
        echo "<p class='fail'>❌ Erreur : " . htmlspecialchars($e->getMessage()) . "</p>";
    }

} catch (PDOException $e) {
    echo "<p class='fail'>❌ Connexion échouée : " . htmlspecialchars($e->getMessage()) . "</p>";
    echo "<p class='warn'>→ Vérifiez que MySQL est démarré dans XAMPP, et que la base <strong>friends_and_fries</strong> existe.</p>";
    echo "<p class='warn'>→ Si le mot de passe root est défini, modifiez <code>backend/config/database.php</code></p>";
}

// ── 7. Chemin fichiers ────────────────────────────────────────
echo "<h2>7. Chemins fichiers clés</h2><table><tr><th>Fichier</th><th>Statut</th></tr>";
$files = [
    __DIR__ . '/../config/database.php',
    __DIR__ . '/reservations/tables_status.php',
    __DIR__ . '/reservations/_helpers.php',
    __DIR__ . '/auth/login.php',
];
foreach ($files as $f) {
    $exists = file_exists($f);
    echo "<tr><td>" . htmlspecialchars($f) . "</td><td class='" . ($exists ? 'ok' : 'fail') . "'>" . ($exists ? '✅ OK' : '❌ ABSENT') . "</td></tr>";
}
echo "</table>";

echo "<h2>✅ Terminé</h2>";
echo "<p style='color:#aaa'>Supprimer ce fichier <code>backend/api/debug.php</code> une fois le problème résolu.</p>";
?>
</body>
</html>
