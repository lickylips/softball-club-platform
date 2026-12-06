-- Migration 0010: Live Digital System 17 Scorekeeper state storage
CREATE TABLE IF NOT EXISTS game_scorecards (
  event_id INTEGER PRIMARY KEY REFERENCES events(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'in_progress', -- 'in_progress' | 'final'
  current_inning INTEGER NOT NULL DEFAULT 1,
  current_half TEXT NOT NULL DEFAULT 'top',   -- 'top' | 'bottom'
  outs INTEGER NOT NULL DEFAULT 0,
  runs_for INTEGER NOT NULL DEFAULT 0,
  runs_against INTEGER NOT NULL DEFAULT 0,
  hits_for INTEGER NOT NULL DEFAULT 0,
  hits_against INTEGER NOT NULL DEFAULT 0,
  inning_scores_json TEXT NOT NULL DEFAULT '{}',
  state_json TEXT NOT NULL DEFAULT '{}',
  updated_by TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
