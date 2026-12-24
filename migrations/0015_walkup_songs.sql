-- Migration 0015: Player walk-up songs (YouTube URL and optional start timestamp in seconds)
ALTER TABLE players ADD COLUMN walkup_song_url TEXT NOT NULL DEFAULT '';
ALTER TABLE players ADD COLUMN walkup_song_start INTEGER NOT NULL DEFAULT 0;
