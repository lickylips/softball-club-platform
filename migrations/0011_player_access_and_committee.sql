-- Migration 0011: Integrate website access roles & committee positions directly into players roster
ALTER TABLE players ADD COLUMN is_admin INTEGER NOT NULL DEFAULT 0;
ALTER TABLE players ADD COLUMN is_captain INTEGER NOT NULL DEFAULT 0;
ALTER TABLE players ADD COLUMN is_player_access INTEGER NOT NULL DEFAULT 1;
ALTER TABLE players ADD COLUMN committee_position TEXT NOT NULL DEFAULT '';
