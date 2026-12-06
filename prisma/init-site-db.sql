-- =====================================================================
-- BASE DE DONNÉES : site (PostgreSQL 16)
-- Architecture relationnelle complète, indexée & sans données fictives
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- 1. Catégories de créations
CREATE TABLE IF NOT EXISTS categories (
  key         TEXT PRIMARY KEY,
  label       TEXT NOT NULL,
  subtitle    TEXT NOT NULL DEFAULT '',
  accent      TEXT NOT NULL DEFAULT '#74634f',
  image       TEXT NOT NULL DEFAULT '',
  kicker      TEXT NOT NULL DEFAULT '',
  btn_text    TEXT NOT NULL DEFAULT '',
  sort_order  INTEGER NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Créations du catalogue
CREATE TABLE IF NOT EXISTS creations (
  id             TEXT PRIMARY KEY,
  title          TEXT NOT NULL,
  slug           TEXT UNIQUE,
  category       TEXT NOT NULL DEFAULT 'wedding',
  model_ref      TEXT NOT NULL DEFAULT '',
  price          NUMERIC(12, 2) NOT NULL DEFAULT 0,
  fabric         TEXT NOT NULL DEFAULT '',
  hours          INTEGER NOT NULL DEFAULT 0,
  image          TEXT NOT NULL DEFAULT '',
  description    TEXT NOT NULL DEFAULT '',
  fittings       TEXT NOT NULL DEFAULT '',
  lead_time      TEXT NOT NULL DEFAULT '',
  structure_note TEXT NOT NULL DEFAULT '',
  colors         JSONB NOT NULL DEFAULT '[]'::jsonb,
  sizes          JSONB NOT NULL DEFAULT '[]'::jsonb,
  featured       BOOLEAN NOT NULL DEFAULT FALSE,
  available      BOOLEAN NOT NULL DEFAULT TRUE,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_creations_category ON creations (category);
CREATE INDEX IF NOT EXISTS idx_creations_featured ON creations (featured);
CREATE INDEX IF NOT EXISTS idx_creations_available ON creations (available);
CREATE INDEX IF NOT EXISTS idx_creations_title_trgm ON creations USING gin (title gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_creations_fabric_trgm ON creations USING gin (fabric gin_trgm_ops);

-- 3. Commandes & confections sur-mesure
CREATE TABLE IF NOT EXISTS orders (
  id               TEXT PRIMARY KEY,
  ref              TEXT NOT NULL UNIQUE,
  client           TEXT NOT NULL,
  email            TEXT NOT NULL DEFAULT '',
  phone            TEXT NOT NULL DEFAULT '',
  creation_id      TEXT REFERENCES creations(id) ON DELETE SET NULL,
  creation         TEXT NOT NULL DEFAULT '',
  image            TEXT NOT NULL DEFAULT '',
  model_ref        TEXT NOT NULL DEFAULT '',
  color_name       TEXT NOT NULL DEFAULT '',
  size             TEXT NOT NULL DEFAULT '',
  payment_schedule TEXT NOT NULL DEFAULT '',
  payment_method   TEXT NOT NULL DEFAULT '',
  total            NUMERIC(12, 2) NOT NULL DEFAULT 0,
  deposit          NUMERIC(12, 2) NOT NULL DEFAULT 0,
  step             TEXT NOT NULL DEFAULT 'ESQUISSE',
  status           TEXT NOT NULL DEFAULT 'EN_CONFECTION',
  due_date         TEXT NOT NULL DEFAULT '',
  delay_days       INTEGER NOT NULL DEFAULT 0,
  delay_reason     TEXT NOT NULL DEFAULT '',
  notes            TEXT NOT NULL DEFAULT '',
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_orders_status ON orders (status);
CREATE INDEX IF NOT EXISTS idx_orders_step ON orders (step);
CREATE INDEX IF NOT EXISTS idx_orders_due_date ON orders (due_date);
CREATE INDEX IF NOT EXISTS idx_orders_client_trgm ON orders USING gin (client gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_orders_ref_trgm ON orders USING gin (ref gin_trgm_ops);

-- 4. Séances d'essayage privé
CREATE TABLE IF NOT EXISTS fittings (
  id         TEXT PRIMARY KEY,
  client     TEXT NOT NULL,
  phone      TEXT NOT NULL DEFAULT '',
  type       TEXT NOT NULL DEFAULT '',
  date       TEXT NOT NULL DEFAULT '',
  time       TEXT NOT NULL DEFAULT '',
  salon      TEXT NOT NULL DEFAULT '',
  stylist    TEXT NOT NULL DEFAULT '',
  status     TEXT NOT NULL DEFAULT 'EN_ATTENTE',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_fittings_date ON fittings (date);
CREATE INDEX IF NOT EXISTS idx_fittings_status ON fittings (status);
CREATE INDEX IF NOT EXISTS idx_fittings_client_trgm ON fittings USING gin (client gin_trgm_ops);

-- 5. Messages conciergerie VIP
CREATE TABLE IF NOT EXISTS messages (
  id         TEXT PRIMARY KEY,
  name       TEXT NOT NULL,
  email      TEXT NOT NULL DEFAULT '',
  subject    TEXT NOT NULL DEFAULT '',
  body       TEXT NOT NULL DEFAULT '',
  date       TEXT NOT NULL DEFAULT '',
  read       BOOLEAN NOT NULL DEFAULT FALSE,
  replied    BOOLEAN NOT NULL DEFAULT FALSE,
  thread     JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_messages_read ON messages (read);
CREATE INDEX IF NOT EXISTS idx_messages_date ON messages (date);
CREATE INDEX IF NOT EXISTS idx_messages_name_trgm ON messages USING gin (name gin_trgm_ops);

-- 6. Avis & témoignages clientes
CREATE TABLE IF NOT EXISTS reviews (
  id         TEXT PRIMARY KEY,
  client     TEXT NOT NULL,
  model      TEXT NOT NULL DEFAULT '',
  rating     NUMERIC(3, 1) NOT NULL DEFAULT 5,
  quote      TEXT NOT NULL DEFAULT '',
  avatar     TEXT NOT NULL DEFAULT '',
  published  BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reviews_published ON reviews (published);
CREATE INDEX IF NOT EXISTS idx_reviews_rating ON reviews (rating);

-- 7. Membres de l'équipe d'atelier
CREATE TABLE IF NOT EXISTS team_members (
  id         TEXT PRIMARY KEY,
  name       TEXT NOT NULL,
  role       TEXT NOT NULL DEFAULT '',
  email      TEXT NOT NULL DEFAULT '',
  avatar     TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Paramètres & profil de l'atelier (ligne unique 'default')
CREATE TABLE IF NOT EXISTS atelier_settings (
  id                  TEXT PRIMARY KEY,
  profile_name        TEXT NOT NULL DEFAULT '',
  profile_role        TEXT NOT NULL DEFAULT '',
  profile_email       TEXT NOT NULL DEFAULT '',
  profile_phone       TEXT NOT NULL DEFAULT '',
  profile_avatar      TEXT NOT NULL DEFAULT '',
  atelier_name            TEXT NOT NULL DEFAULT 'Maison Incandescence',
  show_events_section     BOOLEAN NOT NULL DEFAULT FALSE,
  show_silhouette_section BOOLEAN NOT NULL DEFAULT FALSE,
  satisfaction            JSONB NOT NULL DEFAULT '[0,0,0,0,0]'::jsonb,
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO atelier_settings (id, atelier_name, show_events_section, satisfaction)
VALUES ('default', 'Maison Incandescence', FALSE, '[0,0,0,0,0]'::jsonb)
ON CONFLICT (id) DO NOTHING;

-- 9. Journal d'audit CRUD
CREATE TABLE IF NOT EXISTS audit_logs (
  id         BIGSERIAL PRIMARY KEY,
  action     TEXT NOT NULL,
  entity     TEXT NOT NULL,
  entity_id  TEXT,
  summary    TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON audit_logs (entity, created_at DESC);


-- 10. Utilisateurs (clientes, couturières, administrateurs) — mots de passe hachés scrypt
CREATE TABLE IF NOT EXISTS users (
  id             TEXT PRIMARY KEY,
  full_name      TEXT NOT NULL,
  email          TEXT NOT NULL UNIQUE,
  phone          TEXT NOT NULL DEFAULT '',
  password_hash  TEXT NOT NULL,
  role           TEXT NOT NULL DEFAULT 'cliente',
  access_code    TEXT,
  avatar         TEXT NOT NULL DEFAULT '',
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_login_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_users_role ON users (role);
CREATE INDEX IF NOT EXISTS idx_users_email ON users (lower(email));

-- 11. Codes secrets d'accès (20 COUT- + 2 HOST-) liés à un seul utilisateur
CREATE TABLE IF NOT EXISTS access_codes (
  code             TEXT PRIMARY KEY,
  role             TEXT NOT NULL,
  assigned_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  used_at          TIMESTAMPTZ
);
