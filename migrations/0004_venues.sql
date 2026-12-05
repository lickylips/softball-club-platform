-- Standalone Venues registry (shared across teams and fixtures) with Google Maps link and parking/access notes
CREATE TABLE IF NOT EXISTS venues (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  map_url TEXT DEFAULT '',
  notes TEXT DEFAULT ''
);

ALTER TABLE teams ADD COLUMN home_venue_id INTEGER REFERENCES venues(id) ON DELETE SET NULL;
ALTER TABLE teams ADD COLUMN home_venue_map_url TEXT DEFAULT '';
ALTER TABLE teams ADD COLUMN home_venue_notes TEXT DEFAULT '';

ALTER TABLE events ADD COLUMN venue_id INTEGER REFERENCES venues(id) ON DELETE SET NULL;

-- Backfill distinct venues already referenced by teams or events
INSERT OR IGNORE INTO venues (slug, name)
SELECT
  lower(trim(replace(replace(replace(home_venue, ' ', '-'), '''', ''), '.', ''))),
  trim(home_venue)
FROM teams
WHERE trim(COALESCE(home_venue, '')) != '';

INSERT OR IGNORE INTO venues (slug, name)
SELECT
  lower(trim(replace(replace(replace(venue, ' ', '-'), '''', ''), '.', ''))),
  trim(venue)
FROM events
WHERE trim(COALESCE(venue, '')) != '';

-- Link existing teams and events to their matching venue row
UPDATE teams
SET home_venue_id = (
  SELECT v.id FROM venues v WHERE lower(trim(v.name)) = lower(trim(teams.home_venue)) LIMIT 1
)
WHERE trim(COALESCE(home_venue, '')) != '' AND home_venue_id IS NULL;

UPDATE events
SET venue_id = (
  SELECT v.id FROM venues v WHERE lower(trim(v.name)) = lower(trim(events.venue)) LIMIT 1
)
WHERE trim(COALESCE(venue, '')) != '' AND venue_id IS NULL;
