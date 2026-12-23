-- Migration 0012: Self-service player sign-up requests and admin approval queue
CREATE TABLE IF NOT EXISTS player_signups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL DEFAULT '',
  display_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL,
  gender TEXT NOT NULL DEFAULT '',
  ball_size TEXT NOT NULL DEFAULT '',
  preferred_positions TEXT NOT NULL DEFAULT '',
  experience_level TEXT NOT NULL DEFAULT 'beginner',
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending',
  assigned_team_id INTEGER REFERENCES teams(id),
  linked_player_id INTEGER REFERENCES players(id),
  reviewed_by TEXT NOT NULL DEFAULT '',
  reviewed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_player_signups_status ON player_signups(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_player_signups_email ON player_signups(email);
