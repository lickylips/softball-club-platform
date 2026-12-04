-- Expand user allowlist roles to support admin, committee, captain, and player
PRAGMA foreign_keys = OFF;

CREATE TABLE IF NOT EXISTS admin_users_new (
  email TEXT PRIMARY KEY,
  name TEXT DEFAULT '',
  role TEXT NOT NULL CHECK (role IN ('admin', 'committee', 'captain', 'player')) DEFAULT 'player',
  provider TEXT DEFAULT '',
  player_id INTEGER REFERENCES players(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

INSERT OR IGNORE INTO admin_users_new (email, name, role, provider, created_at)
SELECT email, name, role, provider, created_at FROM admin_users;

DROP TABLE admin_users;
ALTER TABLE admin_users_new RENAME TO admin_users;

PRAGMA foreign_keys = ON;
