-- Add private login email column to players for Google / GitHub OAuth sign-in (never exposed publicly)
ALTER TABLE players ADD COLUMN email TEXT DEFAULT '';
CREATE INDEX IF NOT EXISTS idx_players_email ON players(LOWER(email));
