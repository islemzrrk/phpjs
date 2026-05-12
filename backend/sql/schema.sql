-- ============================================================
--  Friends And Fries — Schéma de base de données
--  À importer dans phpMyAdmin / MySQL (XAMPP, WAMP, MAMP, etc.)
-- ============================================================

CREATE DATABASE IF NOT EXISTS friends_and_fries
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_unicode_ci;

USE friends_and_fries;

-- ------------------------------------------------------------
--  Ordre de DROP : on supprime d'abord les tables qui ont
--  des FK vers les autres, sinon MySQL refuse.
-- ------------------------------------------------------------
DROP TABLE IF EXISTS event_reservations;
DROP TABLE IF EXISTS events;
DROP TABLE IF EXISTS commande_items;
DROP TABLE IF EXISTS commandes;
DROP TABLE IF EXISTS reclamation_reponses;
DROP TABLE IF EXISTS reclamations;
DROP TABLE IF EXISTS reservations;
DROP TABLE IF EXISTS plats;
DROP TABLE IF EXISTS tables_resto;
DROP TABLE IF EXISTS clients;

-- ------------------------------------------------------------
--  Table: clients
-- ------------------------------------------------------------
CREATE TABLE clients (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  nom           VARCHAR(80)  NOT NULL,
  email         VARCHAR(120) NOT NULL UNIQUE,
  telephone     VARCHAR(30)  NOT NULL,
  adresse       VARCHAR(255) DEFAULT NULL,
  mot_de_passe  VARCHAR(255) NOT NULL,           -- haché avec password_hash()
  role          ENUM('client','admin') NOT NULL DEFAULT 'client',
  created_at    DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ------------------------------------------------------------
--  Compte ADMIN par défaut
--  Email        : admin@friendsandfries.tn
--  Mot de passe : Admin@2026
-- ------------------------------------------------------------
INSERT INTO clients (nom, email, telephone, adresse, mot_de_passe, role) VALUES
 ('Administrateur',
  'admin@friendsandfries.tn',
  '+21670000000',
  'Friends And Fries — Tunis',
  '$2y$10$Y.iyPbEk80c5.ZAAnl11C.m/GiWHZijIrcqN1f7ZFSFLVlL/wHpMi',
  'admin');

-- ------------------------------------------------------------
--  Table: tables_resto    (les vraies tables du café)
-- ------------------------------------------------------------
CREATE TABLE tables_resto (
  id          INT PRIMARY KEY,                   -- numéro de table (1..N)
  capacite    INT NOT NULL,                      -- nombre de personnes
  emplacement VARCHAR(80) DEFAULT 'Salle principale'
) ENGINE=InnoDB;

-- 15 tables réparties dans 3 zones : Salle principale, Terrasse, Salle VIP
INSERT INTO tables_resto (id, capacite, emplacement) VALUES
 -- Salle principale (8 tables)
 (1,  2, 'Salle principale'),
 (2,  2, 'Salle principale'),
 (3,  2, 'Salle principale'),
 (4,  4, 'Salle principale'),
 (5,  4, 'Salle principale'),
 (6,  4, 'Salle principale'),
 (7,  4, 'Salle principale'),
 (8,  6, 'Salle principale'),
 -- Terrasse (5 tables)
 (9,  2, 'Terrasse'),
 (10, 4, 'Terrasse'),
 (11, 4, 'Terrasse'),
 (12, 6, 'Terrasse'),
 (13, 6, 'Terrasse'),
 -- Salle VIP (2 tables)
 (14, 8, 'Salle VIP'),
 (15, 10,'Salle VIP');

-- ------------------------------------------------------------
--  Table: reservations
-- ------------------------------------------------------------
CREATE TABLE reservations (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  num_reservation VARCHAR(20)  NOT NULL UNIQUE,   -- ex: RES-123456
  client_id       INT          NOT NULL,
  table_id        INT          NOT NULL,
  date_resa       DATE         NOT NULL,
  heure_resa      TIME         NOT NULL,
  duree_minutes   INT          NOT NULL DEFAULT 90,
  nb_personnes    INT          NOT NULL,
  nom             VARCHAR(80)  NOT NULL,
  email           VARCHAR(120) DEFAULT NULL,
  telephone       VARCHAR(30)  DEFAULT NULL,
  remarque        TEXT         DEFAULT NULL,
  statut          ENUM('Confirmée','Annulée','Terminée') NOT NULL DEFAULT 'Confirmée',
  created_at      DATETIME     DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (client_id) REFERENCES clients(id)      ON DELETE CASCADE,
  FOREIGN KEY (table_id)  REFERENCES tables_resto(id) ON DELETE RESTRICT,
  INDEX idx_table_date_heure (table_id, date_resa, heure_resa)
) ENGINE=InnoDB;

-- ------------------------------------------------------------
--  Table: plats (menu)
-- ------------------------------------------------------------
CREATE TABLE plats (
  id        INT AUTO_INCREMENT PRIMARY KEY,
  nom       VARCHAR(80) NOT NULL,
  categorie VARCHAR(30) NOT NULL,
  prix      DECIMAL(8,3) NOT NULL,
  img       VARCHAR(120) DEFAULT NULL,
  actif     TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB;

INSERT INTO plats (id, nom, categorie, prix, img) VALUES
 (1,  'Espresso',            'Boisson',         4.500, 'express.jpg'),
 (2,  'Cappuccino',          'Boisson',         5.500, 'cappuccino.jpg'),
 (3,  'Café crème',          'Boisson',         6.000, 'cafe-creme.jpg'),
 (4,  'Chocolat chaud',      'Boisson',        10.000, 'hotcho.jpg'),
 (5,  'Frappé',              'Boisson',        10.500, 'frappe.jpg'),
 (6,  'Iced latte',          'Boisson',        10.000, 'ice coffe.jpg'),
 (7,  'Soda',                'Boisson',         4.000, 'soda.jpg'),
 (8,  'Eau minérale',        'Boisson',         2.000, 'eau.jpg'),
 (9,  'Smoothie fruits',     'Boisson',        12.000, 'smothie.jpg'),
 (10, 'Thé vert',            'Boisson',         4.500, 'thé.jpg'),
 (11, 'Thé glacé',           'Boisson',         5.000, 'théglacé.jpg'),
 (12, 'Jus frais',           'Boisson',         9.000, 'jusfraise.jpg'),
 (13, 'Citronnade',          'Boisson',         7.000, 'citro.jpg'),
 (14, 'Matcha latte',        'Boisson',        10.000, 'matcha.jpg'),
 (15, 'Sandwich frais',      'Plat principal', 12.000, 'sandwitch.jpg'),
 (16, 'Burger classique',    'Plat principal', 13.000, 'burger.jpg'),
 (17, 'Tacos poulet',        'Plat principal', 15.000, 'tacos.jpg'),
 (18, 'Pizza Margherita',    'Plat principal', 18.000, 'pizza margherita.jpg'),
 (19, 'Pizza 4 fromages',    'Plat principal', 25.000, 'pizza sauce blanche.jpg'),
 (20, 'Pâtes bolognaise',    'Plat principal', 21.000, 'pasta.jpg'),
 (21, 'Pâtes au saumon',     'Plat principal', 26.000, 'pates au saumon.jpg'),
 (22, 'Escalope panée',      'Plat principal', 22.000, 'panée.jpg'),
 (23, 'Poulet grillé',       'Plat principal', 22.000, 'poulet-grille.jpg'),
 (24, 'Riz aux crevettes',   'Plat principal', 28.000, 'riz aux crevettes sauté.jpg'),
 (25, 'Saumon sauce crème',  'Plat principal', 30.000, 'saumon.jpg'),
 (26, 'Salade César',        'Plat principal', 16.000, 'salade.jpg'),
 (27, 'Lasagna',             'Plat principal', 21.000, 'lasagna.jpg'),
 (28, 'Escalope à la crème', 'Plat principal', 20.000, 'escalope a la creme.jpg'),
 (29, 'Cordon bleu',         'Plat principal', 25.000, 'cordon bleu.jpg'),
 (30, 'Cake maison',         'Dessert',         7.000, 'cake.jpg'),
 (31, 'Fondant au chocolat', 'Dessert',        10.000, 'fondant.jpg'),
 (32, 'Tiramisu',            'Dessert',        15.000, 'tira.jpg'),
 (33, 'Gaufre',              'Dessert',        10.000, 'gauffre.jpg');

-- Aligne l'AUTO_INCREMENT après les inserts manuels
ALTER TABLE plats AUTO_INCREMENT = 100;

-- ------------------------------------------------------------
--  Table: commandes
-- ------------------------------------------------------------
CREATE TABLE commandes (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  num_commande  VARCHAR(20) NOT NULL UNIQUE,     -- ex: CMD-123456
  client_id     INT NOT NULL,
  sous_total    DECIMAL(10,3) NOT NULL,
  livraison     DECIMAL(10,3) NOT NULL DEFAULT 0,
  total         DECIMAL(10,3) NOT NULL,
  mode_paiement ENUM('Carte bancaire','Espèces à la livraison') NOT NULL,
  statut        ENUM('En préparation','En livraison','Livrée','Annulée') NOT NULL DEFAULT 'En préparation',
  created_at    DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ------------------------------------------------------------
--  Table: commande_items
-- ------------------------------------------------------------
CREATE TABLE commande_items (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  commande_id   INT NOT NULL,
  plat_id       INT NOT NULL,
  quantite      INT NOT NULL,
  prix_unitaire DECIMAL(8,3) NOT NULL,
  FOREIGN KEY (commande_id) REFERENCES commandes(id) ON DELETE CASCADE,
  FOREIGN KEY (plat_id)     REFERENCES plats(id)     ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ------------------------------------------------------------
--  Table: reclamations
-- ------------------------------------------------------------
CREATE TABLE reclamations (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  num_reclamation  VARCHAR(20) NOT NULL UNIQUE,  -- ex: REC-123456
  client_id        INT DEFAULT NULL,
  type             ENUM('Réclamation','Suggestion','Question') NOT NULL DEFAULT 'Réclamation',
  nom              VARCHAR(80)  NOT NULL,
  email            VARCHAR(120) NOT NULL,
  sujet            VARCHAR(120) NOT NULL,
  reference        VARCHAR(40)  DEFAULT NULL,    -- CMD-XXX ou RES-XXX
  message          TEXT NOT NULL,
  date_probleme    DATE DEFAULT NULL,
  priorite         ENUM('Normale','Urgent','Critique') NOT NULL DEFAULT 'Normale',
  statut           ENUM('En cours de traitement','Résolu','Fermé') NOT NULL DEFAULT 'En cours de traitement',
  created_at       DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ------------------------------------------------------------
--  Table: reclamation_reponses  (réponses de l'admin)
-- ------------------------------------------------------------
CREATE TABLE reclamation_reponses (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  reclamation_id  INT NOT NULL,
  admin_id        INT NOT NULL,
  message         TEXT NOT NULL,
  created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (reclamation_id) REFERENCES reclamations(id) ON DELETE CASCADE,
  FOREIGN KEY (admin_id)       REFERENCES clients(id)      ON DELETE CASCADE
) ENGINE=InnoDB;

-- ------------------------------------------------------------
--  Table: events
-- ------------------------------------------------------------
CREATE TABLE events (
  id            VARCHAR(40) PRIMARY KEY,         -- "gultrah", "karaoke", etc.
  nom           VARCHAR(120) NOT NULL,
  date_event    VARCHAR(120) NOT NULL,           -- chaîne libre ("Vendredi 11 Avril...")
  prix          DECIMAL(8,3) NOT NULL DEFAULT 0,
  places_total  INT NOT NULL,
  places_restantes INT NOT NULL,
  image         VARCHAR(160) DEFAULT NULL        -- nom de fichier dans /events
) ENGINE=InnoDB;

INSERT INTO events (id, nom, date_event, prix, places_total, places_restantes, image) VALUES
 ('gultrah',     'Soirée Gultrah Sound & Halim Yousfi', 'Vendredi 11 Avril 2026 · 20h00', 100.000, 12, 12,  'gultrah.webp'),
 ('karaoke',     'Soirée Karaoké Party',                'Samedi 19 Avril · 21h',          0.000,   100, 100,'karaoke.jpg'),
 ('masterclass', 'Masterclass du Chef',                 'Dimanche 27 Avril · 10h–13h',    120.000, 8, 8,   'class.jpg'),
 ('italienne',   'Soirée Italienne',                    'Samedi 30 Avril · 20h',          65.000,  22, 22, 'Soirée Italienne.png'),
 ('orientale',   'Nuit Orientale',                      'Samedi 3 Mai · 21h',             75.000,  35, 35, 'Nuit Orientale.png'),
 ('acoustic',    'Acoustic Night',                      'Vendredi 10 Mai · 22h',          0.000,   100, 100,'acoustic night.png');

-- ------------------------------------------------------------
--  Table: event_reservations
-- ------------------------------------------------------------
CREATE TABLE event_reservations (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  event_id    VARCHAR(40) NOT NULL,
  client_id   INT NOT NULL,
  nom         VARCHAR(80) NOT NULL,
  telephone   VARCHAR(30) NOT NULL,
  places      INT NOT NULL,
  total       DECIMAL(10,3) NOT NULL DEFAULT 0,
  statut      ENUM('confirmée','annulée') NOT NULL DEFAULT 'confirmée',
  created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (event_id)  REFERENCES events(id) ON DELETE CASCADE,
  FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE
) ENGINE=InnoDB;
