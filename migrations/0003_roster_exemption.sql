-- Expand team_rosters.role to support 'exemption' and 'visitor' tags cleanly
PRAGMA foreign_keys = OFF;

CREATE TABLE IF NOT EXISTS team_rosters_new (
  season_id INTEGER NOT NULL REFERENCES seasons(id) ON DELETE CASCADE,
  team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('player', 'captain', 'coach', 'exemption', 'visitor')) DEFAULT 'player',
  PRIMARY KEY (season_id, team_id, player_id)
);

INSERT OR IGNORE INTO team_rosters_new (season_id, team_id, player_id, role)
SELECT season_id, team_id, player_id, role FROM team_rosters;

DROP TABLE team_rosters;
ALTER TABLE team_rosters_new RENAME TO team_rosters;

PRAGMA foreign_keys = ON;
