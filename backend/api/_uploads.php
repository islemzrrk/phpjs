<?php
/**
 * Helpers pour l'upload d'images depuis l'admin.
 *
 * Format attendu côté client : champ JSON `image_data` contenant un
 * data-URL base64 ("data:image/jpeg;base64,...."). On ne fait pas de
 * multipart/form-data pour rester cohérent avec le reste de l'API JSON.
 */

/**
 * Décode un data-URL et écrit l'image dans $targetDir.
 * Retourne le nom de fichier final (à enregistrer en BDD) ou null en erreur.
 *
 * @param string $dataUrl   ex: "data:image/jpeg;base64,/9j/4AAQ..."
 * @param string $targetDir Chemin absolu du dossier (doit exister & être writable).
 * @param string $baseName  Nom de base sans extension (sera "slugifié").
 * @return string|null Nom de fichier final (ex: "burger-1234.jpg") ou null.
 */
function save_data_url_image(string $dataUrl, string $targetDir, string $baseName): ?string {
    if (!preg_match('#^data:image/(jpeg|jpg|png|webp|gif);base64,(.+)$#i', $dataUrl, $m)) {
        return null;
    }
    $ext  = strtolower($m[1]) === 'jpeg' ? 'jpg' : strtolower($m[1]);
    $data = base64_decode($m[2], true);
    if ($data === false) return null;

    // Limite de taille : 5 Mo
    if (strlen($data) > 5 * 1024 * 1024) return null;

    if (!is_dir($targetDir)) {
        @mkdir($targetDir, 0775, true);
    }
    if (!is_writable($targetDir)) return null;

    // Nom : slug + timestamp pour éviter les collisions
    $slug = preg_replace('/[^a-zA-Z0-9-_]+/', '-', $baseName);
    $slug = trim($slug, '-');
    if ($slug === '') $slug = 'image';
    $filename = $slug . '-' . time() . '.' . $ext;

    $fullPath = rtrim($targetDir, '/') . '/' . $filename;
    if (file_put_contents($fullPath, $data) === false) {
        return null;
    }
    return $filename;
}

/**
 * Supprime un fichier image dans $dir s'il existe.
 * Refuse les chemins absolus / les ".." pour éviter le path-traversal.
 */
function delete_image_file(string $dir, ?string $filename): void {
    if (!$filename) return;
    // Refuse tout chemin avec / ou \ ou ..
    if (strpos($filename, '/') !== false
        || strpos($filename, '\\') !== false
        || strpos($filename, '..') !== false) {
        return;
    }
    $path = rtrim($dir, '/') . '/' . $filename;
    if (is_file($path)) {
        @unlink($path);
    }
}
