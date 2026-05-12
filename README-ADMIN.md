# Friends And Fries — Mise à jour : Espace Administrateur

Cette mise à jour ajoute un **panneau d'administration complet** au site Friends And Fries, accessible via un compte admin unique pré-créé en base.

---

## 🔑 Identifiants Admin par défaut

```
Email        : admin@friendsandfries.tn
Mot de passe : Admin@2026
```

> ⚠️ **Important** : changez ce mot de passe dès la première connexion en production (en modifiant directement le hash en base, ou via une future page "profil").

Tous les autres comptes créés via la page **Inscription** sont automatiquement des comptes **client** — il n'est pas possible de s'inscrire en tant qu'admin via le formulaire public (sécurité côté serveur).

---

## 📦 Installation / Mise à jour

### ⚠️ Avant tout — Sauvegardez vos données existantes !

Le nouveau `schema.sql` contient des `DROP TABLE` qui **effacent les données existantes**. Si vous avez déjà des clients/commandes en production :

1. Exportez d'abord votre BDD via phpMyAdmin
2. Ou appliquez les changements manuellement (voir section "Migration manuelle" plus bas)

### Installation propre

1. Copiez le dossier `friends-and-fries/` dans `htdocs/` (XAMPP) ou équivalent.
2. Ouvrez **phpMyAdmin** → onglet **SQL**.
3. Collez et exécutez tout le contenu de `backend/sql/schema.sql`.
4. Démarrez Apache + MySQL et ouvrez `http://localhost/friends-and-fries/accueil.html`.
5. Allez sur la page **Connexion** et utilisez les identifiants admin ci-dessus.
6. Vous serez redirigé automatiquement vers `admin.html`.

### Migration manuelle (si vous voulez préserver les données existantes)

Exécutez ce SQL au lieu de tout réimporter :

```sql
USE friends_and_fries;

-- 1. Ajouter la colonne role aux clients
ALTER TABLE clients
  ADD COLUMN role ENUM('client','admin') NOT NULL DEFAULT 'client' AFTER mot_de_passe;

-- 2. Créer le compte admin
INSERT INTO clients (nom, email, telephone, adresse, mot_de_passe, role) VALUES
 ('Administrateur', 'admin@friendsandfries.tn', '+21670000000',
  'Friends And Fries — Tunis',
  '$2y$10$Y.iyPbEk80c5.ZAAnl11C.m/GiWHZijIrcqN1f7ZFSFLVlL/wHpMi',
  'admin');

-- 3. Table des réponses aux réclamations
CREATE TABLE reclamation_reponses (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  reclamation_id  INT NOT NULL,
  admin_id        INT NOT NULL,
  message         TEXT NOT NULL,
  created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (reclamation_id) REFERENCES reclamations(id) ON DELETE CASCADE,
  FOREIGN KEY (admin_id)       REFERENCES clients(id)      ON DELETE CASCADE
) ENGINE=InnoDB;

-- 4. Ajouter une colonne image aux events (si absente)
ALTER TABLE events ADD COLUMN image VARCHAR(160) DEFAULT NULL;

-- 5. Remplir les images existantes
UPDATE events SET image = 'gultrah.webp'         WHERE id = 'gultrah';
UPDATE events SET image = 'karaoke.jpg'          WHERE id = 'karaoke';
UPDATE events SET image = 'class.jpg'            WHERE id = 'masterclass';
UPDATE events SET image = 'Soirée Italienne.png' WHERE id = 'italienne';
UPDATE events SET image = 'Nuit Orientale.png'   WHERE id = 'orientale';
UPDATE events SET image = 'acoustic night.png'   WHERE id = 'acoustic';

-- 6. AUTO_INCREMENT sur plats (si vous voulez pouvoir en créer)
ALTER TABLE plats MODIFY COLUMN id INT AUTO_INCREMENT;
ALTER TABLE plats AUTO_INCREMENT = 100;

-- 7. Cascade sur event_reservations pour permettre la suppression d'event
ALTER TABLE event_reservations DROP FOREIGN KEY event_reservations_ibfk_1;
ALTER TABLE event_reservations
  ADD CONSTRAINT event_reservations_ibfk_1
  FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE;
```

---

## 🎛️ Fonctionnalités de l'espace admin

Une fois connecté en admin, un lien **⚙ Admin** apparaît dans la navbar (desktop + mobile drawer). Le panneau est divisé en 3 onglets.

### 🍽️ Onglet **Menu**
- Lister tous les plats (actifs + désactivés)
- Filtrer par catégorie ou rechercher par nom
- **Ajouter** un nouveau plat (nom, catégorie, prix, image)
- **Modifier** un plat existant (y compris activer/désactiver)
- **Supprimer** un plat
  - Si le plat est référencé dans des commandes existantes → désactivation automatique (préserve l'historique)
  - Sinon → suppression réelle + suppression du fichier image
- **Upload d'image** : JPG / PNG / WEBP / GIF, max 5 Mo, sauvegardée dans `/img menu/`

### 🎉 Onglet **Événements**
- Lister tous les events avec compteur de réservations
- **Ajouter** un événement (slug, nom, date, prix, places, image)
- **Modifier** un événement (l'identifiant slug est verrouillé en édition)
  - Si vous **augmentez** les places totales, les places restantes augmentent en proportion
  - Si vous les **diminuez**, les réservations existantes sont préservées (les places restantes ne descendent pas sous 0)
- **Supprimer** un événement (CASCADE sur les réservations associées)
- **Upload d'image** : sauvegardée dans `/events/`

### 💬 Onglet **Réclamations**
- Lister toutes les réclamations, triées automatiquement (Critique → Urgent → Normale, puis date décroissante)
- Filtrer par statut, rechercher par nom/email/sujet/numéro
- **Voir le détail** d'une réclamation (toutes les infos + historique des réponses)
- **Répondre** au client par message
  - L'envoi d'une réponse passe automatiquement la réclamation de "En cours" à "Résolu" (vous pouvez ensuite la rouvrir)
- **Changer le statut** manuellement (En cours / Résolu / Fermé)
- **Supprimer** une réclamation (cascade sur ses réponses)

---

## 🗂️ Fichiers ajoutés / modifiés

### Frontend
```
admin.html                          [nouveau] Page admin (3 onglets + 4 modaux)
admin.css                           [nouveau] Style du panneau
admin.js                            [nouveau] Logique admin
api.js                              [modifié] + ApiAdmin.{menu,events,reclamations}
shared.js                           [modifié] + Auth.isAdmin / requireAdmin + injectAdminLinks
login.js                            [modifié] Redirige vers admin.html si admin
```

### Backend
```
backend/sql/schema.sql              [modifié] + colonne role + admin + table reclamation_reponses
backend/api/_bootstrap.php          [modifié] + current_user_role() + require_admin()
backend/api/_uploads.php            [nouveau] Helpers upload data-URL + delete sécurisé
backend/api/auth/login.php          [modifié] Stocke + retourne le role
backend/api/auth/register.php       [modifié] Force role='client' à l'inscription
backend/api/auth/me.php             [modifié] Retourne le role + resync session
backend/api/admin/menu/list.php     [nouveau] GET liste de tous les plats
backend/api/admin/menu/create.php   [nouveau] POST création
backend/api/admin/menu/update.php   [nouveau] POST modification
backend/api/admin/menu/delete.php   [nouveau] POST suppression (soft si utilisé)
backend/api/admin/events/list.php   [nouveau] GET liste avec compteur résa
backend/api/admin/events/create.php [nouveau] POST création
backend/api/admin/events/update.php [nouveau] POST modification (gère delta places)
backend/api/admin/events/delete.php [nouveau] POST suppression (cascade)
backend/api/admin/reclamations/list.php          [nouveau] GET avec filtres + tri priorité
backend/api/admin/reclamations/detail.php        [nouveau] GET réclamation + réponses
backend/api/admin/reclamations/update_statut.php [nouveau] POST changer statut
backend/api/admin/reclamations/repondre.php      [nouveau] POST ajouter une réponse admin
backend/api/admin/reclamations/delete.php        [nouveau] POST suppression
```

### Pages non modifiées
`accueil.html`, `menu.html`, `events.html`, `reclamation.html`, `reservation.html`,
`commande.html`, `inscription.html`, `login.html` n'ont **pas** été modifiées — le lien
"⚙ Admin" s'injecte automatiquement dans la navbar via `shared.js` pour tous les utilisateurs admin connectés.

---

## 🔒 Sécurité

- **Toute requête admin est vérifiée côté serveur** par `require_admin()` qui revérifie le rôle en BDD à chaque appel (pas seulement la session).
- L'inscription publique force `role='client'` — impossible de se créer un compte admin via le formulaire.
- Les uploads d'images limitent à 5 Mo, formats whitelisted (jpeg/png/webp/gif), nom de fichier "slugifié" + timestamp pour éviter les collisions et path-traversal.
- Les images du seed initial (sans timestamp dans le nom) sont **préservées** : seules les images uploadées par l'admin sont supprimées lors d'un remplacement ou d'une suppression.

---

## 🛠️ Dépendances

Aucune nouvelle dépendance — PHP 7.4+ avec PDO MySQL, comme le reste du projet.

---

## 🐛 Dépannage

**"Cet email est déjà utilisé"** à la création admin
→ Vous avez déjà importé le schéma. Tout va bien, utilisez les identifiants admin existants.

**Lien "⚙ Admin" n'apparaît pas dans la navbar**
→ Forcez un rafraîchissement (Ctrl+F5). Le cache du navigateur peut servir l'ancien `shared.js`.
→ Vérifiez en console : `localStorage.getItem('friends_session_cache')` doit contenir `"role":"admin"`.

**Erreur 403 sur les endpoints admin**
→ Vous n'êtes pas connecté en admin. Reconnectez-vous avec le compte admin.

**Image uploadée mais ne s'affiche pas**
→ Vérifiez que `/img menu/` (pour plats) ou `/events/` (pour events) est writable par Apache :
```bash
chmod 775 "img menu" events    # Linux/Mac
```
Sur Windows + XAMPP, ça devrait fonctionner par défaut.
