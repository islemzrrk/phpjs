# Friends and Fries — Backend PHP + MySQL

Site complet pour le restaurant **Friends and Fries** avec :

- Authentification (inscription / connexion) sécurisée par `password_hash`
- **Réservation par table** avec vérification de disponibilité et suggestions de créneaux libres
- Menu dynamique chargé depuis la base de données
- Commande en ligne (paiement carte ou à la livraison)
- Réclamations / suggestions
- Inscription aux événements (avec décrément atomique des places)

---

## 1. Installation rapide (XAMPP)

### 1.1. Lancer XAMPP
- Démarrer **Apache** et **MySQL** depuis le panneau XAMPP.

### 1.2. Copier le projet
Copiez tout le dossier dans `C:\xampp\htdocs\friends-and-fries\` (ou équivalent macOS/Linux).

L'arborescence finale doit ressembler à ceci :

```
htdocs/friends-and-fries/
├── accueil.html
├── menu.html
├── reservation.html
├── commande.html
├── reclamation.html
├── events.html
├── login.html
├── inscription.html
├── api.js               ← client API
├── shared.js            ← réécrit pour le backend
├── reservation.js       ← réécrit
├── ... (autres .js, .css, images)
└── backend/
    ├── config/
    │   └── database.php
    ├── api/
    │   ├── _bootstrap.php
    │   ├── auth/         (register, login, logout, me)
    │   ├── reservations/ (tables, check, create, next, list)
    │   ├── menu/         (list)
    │   ├── commandes/    (create, list)
    │   ├── reclamations/ (create, list)
    │   └── events/       (list, reserve)
    └── sql/
        └── schema.sql
```

> ⚠️ Le frontend (HTML/JS/CSS) appelle l'API à l'URL **relative** `backend/api/...`. Gardez donc le dossier `backend/` au même niveau que les fichiers HTML.

### 1.3. Importer la base de données
1. Ouvrir **phpMyAdmin** : http://localhost/phpmyadmin
2. Cliquer sur **Importer**
3. Choisir le fichier `backend/sql/schema.sql`
4. Cliquer **Exécuter**

La base `friends_and_fries` est créée avec :
- **15 tables physiques** pré-remplies réparties en 3 zones :
  - Salle principale : 8 tables (capacités 2 à 6)
  - Terrasse : 5 tables (capacités 2 à 6)
  - Salle VIP : 2 tables (capacités 8 et 10)
- 33 plats pré-remplis
- 6 événements pré-remplis

### 1.4. Configurer la connexion (si besoin)
Éditer `backend/config/database.php` :

```php
'host'     => '127.0.0.1',
'port'     => '3306',
'dbname'   => 'friends_and_fries',
'user'     => 'root',
'password' => '',          // mot de passe MySQL (vide par défaut XAMPP)
```

### 1.5. Tester
Ouvrir dans le navigateur :

- http://localhost/friends-and-fries/accueil.html
- http://localhost/friends-and-fries/backend/api/menu/list.php  ← doit retourner du JSON

---

## 2. La partie réservation (cœur du projet)

### 2.1. Flux utilisateur (4 étapes)
1. **Étape 1** — Nom, email, téléphone
2. **Étape 2** — Date, heure d'arrivée, **durée souhaitée** (1 h / 1 h 30 / 2 h / 3 h), nombre de personnes
3. **Étape 3** — **Plan de salle visuel** : les 15 tables s'affichent sous forme de grille, organisées par zone (Salle principale / Terrasse / VIP)
4. **Étape 4** — Confirmation avec numéro `RES-XXXXXX`

### 2.2. Plan de salle visuel
Chaque table apparaît en bouton avec un code couleur :

| Couleur | Statut | Action |
|---|---|---|
| 🟨 **Or/Jaune** | Libre | Cliquable → choix |
| 🟥 **Rouge** | Occupée | Survol → tooltip « Occupée de 19:00 à 20:30 » |
| ⬛ **Gris** | Trop petite (capacité < personnes) | Non sélectionnable |
| ⬜ **Blanc/Or** | Sélectionnée | Confirmation possible |

Sous le plan : statistiques en direct (« 11 libres / 3 occupées / 1 trop petite »).

### 2.3. Algorithme de disponibilité
- Chaque table est testée pour la fenêtre `[heure_arrivée ; heure_arrivée + durée]`
- Une réservation est en conflit si `[debut1, fin1) ∩ [debut2, fin2) ≠ ∅`
- La durée est stockée par réservation dans la colonne `duree_minutes` (variable)
- Côté serveur, l'endpoint `tables_status.php` recalcule le statut pour les 15 tables à chaque chargement

### 2.4. Si aucune table libre
Le frontend appelle automatiquement `check.php` en mode « attribution automatique » et affiche une liste cliquable des **6 prochains créneaux libres** sur 7 jours (« demain à 19:00 », « samedi à 20:00 »…). Un clic remplit la date/heure et recharge le plan.

### 2.5. Sécurité côté serveur
À la confirmation, `create.php` :
- relit la table en BDD
- vérifie à nouveau la capacité
- vérifie à nouveau l'absence de conflit (avec `LOCK TABLES` quand possible)
- insère la réservation dans une transaction

Donc même si la table est prise entre l'affichage du plan et le clic « Confirmer », l'utilisateur reçoit une erreur claire et le plan est rafraîchi.

---

## 3. Comptes de test

Créez votre propre compte via `inscription.html`. Le mot de passe doit faire au moins 6 caractères.

L'authentification utilise des **sessions PHP** (cookies), donc l'utilisateur reste connecté tant qu'il ne clique pas sur **Déconnexion** dans la navbar.

---

## 4. Endpoints API (référence)

Tous les endpoints renvoient du JSON. Préfixe : `backend/api/`

| Méthode | URL | Description |
|--------|-----|-------------|
| POST | `auth/register.php` | Inscription `{nom, email, telephone, mot_de_passe}` |
| POST | `auth/login.php` | Connexion `{email, mot_de_passe}` |
| POST | `auth/logout.php` | Déconnexion |
| GET  | `auth/me.php` | Utilisateur courant |
| GET  | `reservations/tables.php` | Liste des 15 tables |
| GET  | `reservations/tables_status.php?date=...&heure=...&duree=...&personnes=...` | **Statut visuel** des 15 tables (libre/occupée/trop petite) |
| GET  | `reservations/check.php?date=...&heure=...&duree=...&personnes=...&table=...` | Vérifie disponibilité d'une table
| POST | `reservations/create.php` | Crée la réservation |
| GET  | `reservations/next.php?table=...&date=...&heure=...` | Prochains créneaux libres |
| GET  | `reservations/list.php` | Historique du client connecté |
| GET  | `menu/list.php` | Liste des plats |
| POST | `commandes/create.php` | Crée une commande |
| GET  | `commandes/list.php` | Historique commandes |
| POST | `reclamations/create.php` | Envoie réclamation |
| GET  | `reclamations/list.php` | Liste (client connecté) |
| GET  | `events/list.php` | Liste événements |
| POST | `events/reserve.php` | Réserver des places `{event_id, nb_places}` |

---

## 5. Sécurité (notes pédagogiques)

- ✅ Mots de passe : `password_hash()` + `password_verify()` (bcrypt)
- ✅ Requêtes préparées (PDO) → pas d'injection SQL
- ✅ Sessions PHP avec cookies HttpOnly
- ✅ Prix recalculés côté serveur (jamais ceux envoyés par le client)
- ✅ Validation côté serveur (regex email / téléphone tunisien / longueurs)
- ✅ Transactions MySQL sur les opérations critiques (réservation, commande, événements)
- ✅ Décrément atomique des places d'événements (`SELECT ... FOR UPDATE`)
- ⚠️ CORS ouvert (`*`) — en production, restreindre au domaine final

---

## 6. Dépannage

| Problème | Solution |
|---|---|
| « Access denied for user 'root' » | Vérifier `password` dans `database.php` |
| Page blanche, JSON vide | Activer `display_errors=On` dans `php.ini` |
| Session perdue entre pages | Vérifier que `credentials: "include"` est dans `api.js` (déjà fait) |
| Réservation toujours « indisponible » | Vérifier que `RES_DURATION_MIN` (90 min) correspond bien au besoin |
| Erreur CORS | Si frontend et backend sur domaines différents, fixer `Access-Control-Allow-Origin` dans `_bootstrap.php` |

---

## 7. Personnaliser

- **Durée d'une réservation** → `backend/api/reservations/_helpers.php` ligne `RES_DURATION_MIN`
- **Frais de livraison** → `backend/api/commandes/create.php` (seuil 80 TND, frais 5 TND)
- **Plats du menu** → SQL ou phpMyAdmin sur la table `plats`
- **Tables physiques** → table `tables_resto` (ajouter / retirer / changer capacité)
- **Événements** → table `events`

Bon développement ! 🍟
