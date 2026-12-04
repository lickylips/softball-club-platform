-- Example seed data for a generic Softball Leinster club
INSERT OR IGNORE INTO seasons (id, year, name, is_active) VALUES (1, 2026, '2026 Season', 1);

INSERT OR IGNORE INTO teams (id, slug, name, abbreviation, division, is_club_team, home_venue) VALUES
  (1, 'emerald-valley-green', 'Emerald Valley Green', 'EVG', 'Softball Leinster Division 3', 1, 'Valley Park'),
  (2, 'river-city-rovers', 'River City Rovers', 'RCR', 'Softball Leinster Division 3', 0, 'River Park');

INSERT OR IGNORE INTO players (id, slug, first_name, last_name, display_name, jersey_number, ball_size, gender, preferred_positions, is_active) VALUES
  (1, 'alex-murphy', 'Alex', 'Murphy', 'Alex Murphy', '7', '12', 'M', 'SS, 3B', 1),
  (2, 'aoife-byrne', 'Aoife', 'Byrne', 'Aoife Byrne', '12', '11', 'F', '2B, CF', 1),
  (3, 'ciaran-kelly', 'Ciaran', 'Kelly', 'Ciaran Kelly', '21', '12', 'M', 'P, 1B', 1),
  (4, 'niamh-walsh', 'Niamh', 'Walsh', 'Niamh Walsh', '4', '11', 'F', 'C, RF', 1),
  (5, 'david-doyle', 'David', 'Doyle', 'David Doyle', '15', '12', 'M', 'LF, LCF', 1),
  (6, 'sarah-ryan', 'Sarah', 'Ryan', 'Sarah Ryan', '9', '11', 'F', '1B, 3B', 1),
  (7, 'liam-oconnor', 'Liam', 'O''Connor', 'Liam O''Connor', '33', '12', 'M', 'RCF, RF', 1),
  (8, 'emma-brennan', 'Emma', 'Brennan', 'Emma Brennan', '18', '11', 'F', 'SS, 2B', 1),
  (9, 'sean-gallagher', 'Sean', 'Gallagher', 'Sean Gallagher', '53', '12', 'M', '3B, P', 1),
  (10, 'claire-dunne', 'Claire', 'Dunne', 'Claire Dunne', '22', '11', 'F', 'LF, C', 1);

INSERT OR IGNORE INTO team_rosters (season_id, team_id, player_id, role) VALUES
  (1, 1, 1, 'captain'),
  (1, 1, 2, 'player'),
  (1, 1, 3, 'player'),
  (1, 1, 4, 'player'),
  (1, 1, 5, 'player'),
  (1, 1, 6, 'player'),
  (1, 1, 7, 'player'),
  (1, 1, 8, 'player'),
  (1, 1, 9, 'player'),
  (1, 1, 10, 'player');

INSERT OR IGNORE INTO events (id, slug, season_id, event_type, title, team_id, opponent_team_id, is_home, venue, start_time, status, runs_for, runs_against) VALUES
  (1, '2026-05-04-emerald-valley-vs-rovers', 1, 'match', 'Emerald Valley Green vs River City Rovers', 1, 2, 1, 'Valley Park', '2026-05-04T18:30:00Z', 'completed', 14, 11),
  (2, '2026-05-11-training-session', 1, 'training', 'Weekly Club Training', 1, NULL, 1, 'Valley Park', '2026-05-11T19:00:00Z', 'scheduled', NULL, NULL);

INSERT OR IGNORE INTO box_scores (event_id, team_id, player_id, is_starter, started_on_bench, position, ab, r, h, rbi, bb) VALUES
  (1, 1, 1, 1, 0, 'SS', 4, 3, 3, 2, 1),
  (1, 1, 2, 1, 0, '2B', 4, 2, 2, 1, 0),
  (1, 1, 3, 1, 0, 'P', 4, 2, 3, 3, 0),
  (1, 1, 4, 1, 0, 'C', 3, 1, 2, 1, 1);

INSERT OR IGNORE INTO match_reports (event_id, slug, title, published_at, summary, body_markdown, author) VALUES
  (1, 'opening-night-win-over-rovers', 'Opening Night Win Over River City Rovers', '2026-05-05T09:00:00Z', 'Emerald Valley opened the 2026 campaign with a 14-11 home win.', '## Match Summary\n\nA strong late-inning rally sealed a 14-11 victory at Valley Park to kick off the 2026 season.', 'Club Captain');

INSERT OR IGNORE INTO pages (slug, title, body_markdown) VALUES
  ('about', 'What is Softball?', 'Co-ed slowpitch softball is an inclusive, social, and competitive summer sport played across Leinster.'),
  ('join-us', 'Join Us', 'New players of all experience levels are welcome. Gloves and bats are provided for beginners!');
