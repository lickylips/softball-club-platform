-- Migration 0008: Opposing team combined batting totals table (box_scores already has singles/doubles/triples)
CREATE TABLE IF NOT EXISTS opponent_box_scores (
  event_id INTEGER PRIMARY KEY REFERENCES events(id) ON DELETE CASCADE,
  ab INTEGER NOT NULL DEFAULT 0,
  r INTEGER NOT NULL DEFAULT 0,
  h INTEGER NOT NULL DEFAULT 0,
  singles INTEGER NOT NULL DEFAULT 0,
  doubles INTEGER NOT NULL DEFAULT 0,
  triples INTEGER NOT NULL DEFAULT 0,
  hr INTEGER NOT NULL DEFAULT 0,
  rbi INTEGER NOT NULL DEFAULT 0,
  bb INTEGER NOT NULL DEFAULT 0,
  k INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
