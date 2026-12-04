---
name: softball-club-scorebook-admin
description: Transcribe co-ed slowpitch softball scorebook photos (including System 17 scorebooks), verify batting and pitching totals, and publish box scores and match reports to a Softball Club Platform (Cloudflare Workers + D1) site.
---

# Softball Club Scorebook & Match Report Skill

Use this skill whenever a club admin or captain provides a photo of a completed softball scorebook (or a game summary) and wants to:
1. Extract accurate player batting and pitching stats.
2. Update the fixture final score (`runs_for`, `runs_against`, `status = 'completed'`).
3. Push player box scores to the club website (`/api/admin/box-scores` or directly via Cloudflare D1).
4. Draft and publish a match report (`/api/admin/reports`).

---

## 1. Reading System 17 & Paper Scorebooks Carefully

When transcribing a scorebook photo, always double-check these common gotchas before proposing numbers:

1. **Row Alignment & Subs:**
   - Follow each batting slot horizontally across all innings carefully; handwritten lines often drift up or down by half a row after inning 4.
   - Check for mid-game substitutions in the same batting slot (two names in one slot). Track `started_on_bench = 1` for players who entered as subs rather than starting in the lineup.
2. **At-Bats (`AB`) vs Plate Appearances (`PA`):**
   - Walks (`BB`), Hit-By-Pitch (`HBP`), and Sacrifice Flies (`SF`) do **not** count as an `AB`.
   - `AB` = Hits (`1B` + `2B` + `3B` + `HR`) + Strikeouts (`K`) + Outs in play (`F7`, `6-3`, `FC`, `ROE`, etc.).
3. **Hit Breakdown Consistency:**
   - Verify `h == singles + doubles + triples + hr` for every single player.
   - Verify `SUM(r)` across all players matches the team's final runs scored (`runs_for`). If there is a discrepancy of 1+ runs, flag it to the user before saving!
4. **Pitching Lines:**
   - Innings pitched (`ip`) use standard baseball/softball thirds notation (`1.0`, `1.1` for 1⅓, `1.2` for 1⅔) or whole innings if the club tracks whole innings. Check the club's existing `box_scores` convention first.
5. **Player Name Matching:**
   - Always fetch the club's existing roster (`GET /api/admin/bootstrap` or `SELECT id, display_name, first_name, last_name FROM players`) and map scorebook nicknames/first names to exact `player_id` values. Never create duplicate players without asking first.

---

## 2. Reviewing With the Admin Before Publishing

Before writing to the live database, present a compact Markdown summary table to the user for quick sign-off:

- **Fixture:** `<Title>` (`<Date>`, `<Venue>`)
- **Final Score:** `<Club Team> <runs_for> - <runs_against> <Opponent>`
- **Batting Table:** `Player | Pos | Bench? | AB | R | H | 1B | 2B | 3B | HR | RBI | BB | K`
- **Pitching Table:** `Pitcher | IP | K | BB`
- **Sanity Check:** Confirm total `R` matches `runs_for`, and flag any illegible cells or unrecognised player names.

---

## 3. Pushing Data to the Club Site

### Option A: Via the Authenticated Admin REST API
If you have an authenticated session cookie (or are guiding the admin in `/admin`):

1. **Update Fixture Score:** `POST /api/admin/events` (or update the event status/score in `/admin` -> **Fixtures**).
2. **Save Box Scores:** `POST /api/admin/box-scores`
   ```json
   {
     "event_id": 42,
     "team_id": 28,
     "rows": [
       {
         "player_id": 11,
         "position": "SS",
         "started_on_bench": 0,
         "ab": 4,
         "r": 2,
         "h": 3,
         "rbi": 2,
         "singles": 2,
         "doubles": 1,
         "triples": 0,
         "hr": 0,
         "bb": 1,
         "k": 0,
         "ip": 0,
         "p_k": 0,
         "p_bb": 0
       }
     ]
   }
   ```
   Saving box scores immediately updates the `v_player_season_stats` SQL view (`AVG`, `OBP`, games played, bench starts) across `/stats`, `/teams/<slug>`, and `/players/<slug>`.
3. **Publish Match Report:** `POST /api/admin/reports`
   ```json
   {
     "event_id": 42,
     "title": "Dragons Green Edge Comets in Late-Inning Rally",
     "summary": "A 5-run 6th inning sealed a 14-11 win at Navan Racecourse.",
     "body_markdown": "## Game Recap\n\n...",
     "author": "Captain"
   }
   ```

### Option B: Direct Cloudflare D1 CLI (`wrangler`)
If running locally with Wrangler authenticated against the club's Cloudflare account:
- Query roster & event IDs:
  ```bash
  npx wrangler d1 execute <db-name> --remote --yes --command "SELECT id, title, start_time FROM events ORDER BY start_time DESC LIMIT 10;"
  ```
- Update event score and upsert `box_scores` inside a single SQL file executed with:
  ```bash
  npx wrangler d1 execute <db-name> --remote --yes --file ./boxscore_update.sql
  ```

---

## 4. Match Report Writing Guidelines

- Keep match reports upbeat, accurate, and community-focused (highlighting great defensive plays, clutch hits, first-time players, and sportsmanship toward the opposing team).
- Never invent plays, innings, or quotes that were not in the scorebook or the captain's notes.
- Link the report to its `event_id` so it renders directly above the box score on `/fixtures/<slug>`.
