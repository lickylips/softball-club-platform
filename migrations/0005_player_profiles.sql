-- Add player profile visibility toggles and club awards/honors badges
ALTER TABLE players ADD COLUMN awards TEXT DEFAULT '';
ALTER TABLE players ADD COLUMN hide_stats INTEGER NOT NULL DEFAULT 0;
ALTER TABLE players ADD COLUMN hide_games INTEGER NOT NULL DEFAULT 0;
ALTER TABLE players ADD COLUMN hide_bio INTEGER NOT NULL DEFAULT 0;
