-- Initial relational schema for softball-club-platform (Cloudflare D1 / SQLite)
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS seasons (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  year INTEGER NOT NULL UNIQUE,
  name TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS teams (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  abbreviation TEXT DEFAULT '',
  division TEXT DEFAULT '',
  is_club_team INTEGER NOT NULL DEFAULT 0,
  home_venue TEXT DEFAULT '',
  logo_url TEXT DEFAULT '',
  wp_id INTEGER UNIQUE
);

CREATE TABLE IF NOT EXISTS players (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL DEFAULT '',
  display_name TEXT NOT NULL,
  jersey_number TEXT DEFAULT '',
  ball_size TEXT CHECK (ball_size IN ('11', '12', '')) DEFAULT '',
  gender TEXT CHECK (gender IN ('M', 'F', '')) DEFAULT '',
  preferred_positions TEXT DEFAULT '',
  bio_markdown TEXT DEFAULT '',
  photo_url TEXT DEFAULT '',
  is_active INTEGER NOT NULL DEFAULT 1,
  wp_id INTEGER UNIQUE
);

CREATE TABLE IF NOT EXISTS team_rosters (
  season_id INTEGER NOT NULL REFERENCES seasons(id) ON DELETE CASCADE,
  team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('player', 'captain', 'coach')) DEFAULT 'player',
  PRIMARY KEY (season_id, team_id, player_id)
);

CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  season_id INTEGER REFERENCES seasons(id),
  event_type TEXT NOT NULL CHECK (event_type IN ('match', 'training', 'tournament')) DEFAULT 'match',
  title TEXT NOT NULL,
  team_id INTEGER REFERENCES teams(id),
  opponent_team_id INTEGER REFERENCES teams(id),
  is_home INTEGER NOT NULL DEFAULT 1,
  venue TEXT DEFAULT '',
  start_time TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('scheduled', 'completed', 'postponed', 'cancelled')) DEFAULT 'scheduled',
  runs_for INTEGER,
  runs_against INTEGER,
  notes_markdown TEXT DEFAULT '',
  wp_id INTEGER UNIQUE
);

CREATE TABLE IF NOT EXISTS rsvps (
  event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('in', 'out', 'maybe')),
  note TEXT DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (event_id, player_id)
);

CREATE TABLE IF NOT EXISTS lineups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL UNIQUE REFERENCES events(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('draft', 'final')) DEFAULT 'draft',
  small_ball_count INTEGER NOT NULL DEFAULT 0,
  big_ball_count INTEGER NOT NULL DEFAULT 0,
  updated_by TEXT DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS lineup_slots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  lineup_id INTEGER NOT NULL REFERENCES lineups(id) ON DELETE CASCADE,
  batting_order INTEGER NOT NULL,
  player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('starter', 'eh', 'bench')) DEFAULT 'starter',
  fielding_position TEXT DEFAULT '',
  UNIQUE (lineup_id, player_id)
);

CREATE TABLE IF NOT EXISTS lineup_subs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  lineup_id INTEGER NOT NULL REFERENCES lineups(id) ON DELETE CASCADE,
  inning INTEGER NOT NULL,
  out_player_id INTEGER NOT NULL REFERENCES players(id),
  in_player_id INTEGER NOT NULL REFERENCES players(id),
  fielding_position TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS box_scores (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  is_starter INTEGER NOT NULL DEFAULT 1,
  started_on_bench INTEGER NOT NULL DEFAULT 0,
  position TEXT DEFAULT '',
  ab INTEGER NOT NULL DEFAULT 0,
  r INTEGER NOT NULL DEFAULT 0,
  h INTEGER NOT NULL DEFAULT 0,
  rbi INTEGER NOT NULL DEFAULT 0,
  singles INTEGER NOT NULL DEFAULT 0,
  doubles INTEGER NOT NULL DEFAULT 0,
  triples INTEGER NOT NULL DEFAULT 0,
  hr INTEGER NOT NULL DEFAULT 0,
  bb INTEGER NOT NULL DEFAULT 0,
  k INTEGER NOT NULL DEFAULT 0,
  ip REAL NOT NULL DEFAULT 0,
  p_h INTEGER NOT NULL DEFAULT 0,
  p_r INTEGER NOT NULL DEFAULT 0,
  p_er INTEGER NOT NULL DEFAULT 0,
  p_bb INTEGER NOT NULL DEFAULT 0,
  p_k INTEGER NOT NULL DEFAULT 0,
  UNIQUE (event_id, team_id, player_id)
);

CREATE TABLE IF NOT EXISTS match_reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER REFERENCES events(id) ON DELETE SET NULL,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  published_at TEXT NOT NULL,
  summary TEXT DEFAULT '',
  body_markdown TEXT NOT NULL,
  featured_image_url TEXT DEFAULT '',
  author TEXT DEFAULT '',
  wp_id INTEGER UNIQUE
);

CREATE TABLE IF NOT EXISTS pages (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  body_markdown TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  wp_id INTEGER UNIQUE
);

CREATE TABLE IF NOT EXISTS admin_users (
  email TEXT PRIMARY KEY,
  name TEXT DEFAULT '',
  role TEXT NOT NULL CHECK (role IN ('admin', 'captain')) DEFAULT 'captain',
  provider TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  role TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Indexes for fast matchday and stats queries
CREATE INDEX IF NOT EXISTS idx_events_start_time ON events(start_time);
CREATE INDEX IF NOT EXISTS idx_events_team_season ON events(team_id, season_id);
CREATE INDEX IF NOT EXISTS idx_box_scores_player ON box_scores(player_id);
CREATE INDEX IF NOT EXISTS idx_box_scores_event ON box_scores(event_id);
CREATE INDEX IF NOT EXISTS idx_match_reports_published ON match_reports(published_at DESC);

-- Auto-calculated season batting & pitching stats view
CREATE VIEW IF NOT EXISTS v_player_season_stats AS
SELECT
  e.season_id,
  s.year AS season_year,
  bs.team_id,
  t.name AS team_name,
  bs.player_id,
  p.display_name,
  p.slug AS player_slug,
  p.jersey_number,
  p.ball_size,
  p.gender,
  COUNT(DISTINCT bs.event_id) AS games_played,
  SUM(bs.started_on_bench) AS bench_starts,
  SUM(bs.ab) AS ab,
  SUM(bs.r) AS r,
  SUM(bs.h) AS h,
  SUM(bs.rbi) AS rbi,
  SUM(bs.singles) AS singles,
  SUM(bs.doubles) AS doubles,
  SUM(bs.triples) AS triples,
  SUM(bs.hr) AS hr,
  SUM(bs.bb) AS bb,
  SUM(bs.k) AS k,
  CASE WHEN SUM(bs.ab) > 0 THEN ROUND(CAST(SUM(bs.h) AS REAL) / SUM(bs.ab), 3) ELSE 0.0 END AS avg,
  CASE WHEN (SUM(bs.ab) + SUM(bs.bb)) > 0
    THEN ROUND(CAST(SUM(bs.h) + SUM(bs.bb) AS REAL) / (SUM(bs.ab) + SUM(bs.bb)), 3)
    ELSE 0.0 END AS obp,
  ROUND(SUM(bs.ip), 1) AS ip,
  SUM(bs.p_k) AS p_k,
  SUM(bs.p_bb) AS p_bb
FROM box_scores bs
JOIN events e ON e.id = bs.event_id
LEFT JOIN seasons s ON s.id = e.season_id
JOIN teams t ON t.id = bs.team_id
JOIN players p ON p.id = bs.player_id
GROUP BY e.season_id, bs.team_id, bs.player_id;

-- Auto-calculated training attendance leaderboard view
CREATE VIEW IF NOT EXISTS v_training_attendance AS
SELECT
  e.season_id,
  r.player_id,
  p.display_name,
  COUNT(CASE WHEN r.status = 'in' THEN 1 END) AS sessions_attended
FROM rsvps r
JOIN events e ON e.id = r.event_id
JOIN players p ON p.id = r.player_id
WHERE e.event_type = 'training'
GROUP BY e.season_id, r.player_id;
