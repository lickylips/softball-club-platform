-- Migration 0009: Track the inning a bench substitute enters the game
ALTER TABLE lineup_slots ADD COLUMN sub_inning INTEGER;
