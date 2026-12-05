-- Migration 0007: Optional mid-game / 2nd-half swap position on lineup_slots
ALTER TABLE lineup_slots ADD COLUMN swap_position TEXT NOT NULL DEFAULT '';
