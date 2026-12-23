-- Migration 0013: Private player contact/NOK details, co-captain role, and email magic link tokens
ALTER TABLE players ADD COLUMN phone TEXT NOT NULL DEFAULT '';
ALTER TABLE players ADD COLUMN nok_name TEXT NOT NULL DEFAULT '';
ALTER TABLE players ADD COLUMN nok_relationship TEXT NOT NULL DEFAULT '';
ALTER TABLE players ADD COLUMN nok_phone TEXT NOT NULL DEFAULT '';
ALTER TABLE players ADD COLUMN medical_notes TEXT NOT NULL DEFAULT '';
ALTER TABLE players ADD COLUMN is_co_captain INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS magic_links (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  token_hash TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL,
  next_path TEXT NOT NULL DEFAULT '',
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_magic_links_email ON magic_links(email, created_at DESC);
