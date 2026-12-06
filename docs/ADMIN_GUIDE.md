# Club Admin, Captain & Scorekeeper Guide

A plain-English handover guide for committee members, captains, scorekeepers, and club admins running this website and matchday app. No coding knowledge is required for day-to-day club operations.

## 1. Signing In & User Roles

Protected pages (`/admin`, `/captain`, and `/scorekeeper`) support **Sign in with Google** and **Sign in with GitHub**. Only email addresses linked to an active roster member or the club allowlist can sign in.

| Role | What They Can Access |
| :--- | :--- |
| **Admin** | Everything in `/admin` (including player emails, role checkboxes, and committee positions), `/captain`, `/scorekeeper`, and `/rsvp`. |
| **Committee** | Everything in `/admin` except managing user emails/roles, plus `/captain`, `/scorekeeper`, and `/rsvp`. Any member with a **Committee Position** set automatically receives committee access. |
| **Captain** | `/captain` (Matchday Hub, Lineup Builder, Box Scores, Training Check-In, Exports), `/scorekeeper`, and `/rsvp`. |
| **Player** | `/scorekeeper` (live game scoring) and `/rsvp` (with their own name pre-selected automatically). Players can also RSVP on `/rsvp` without signing in by selecting their name from the squad list. |

### Managing Access & Committee Positions (Admins Only)
1. Go to `/admin` and open the **Roster & Access** tab.
2. Add or edit any squad member and enter their **Login Email** (Google or GitHub email).
3. Tick the access checkboxes that apply: **Player**, **Captain**, and/or **Admin**.
4. Optionally pick a **Committee Position** (Chair, Vice Chair, Secretary, Treasurer, PRO, Fixtures Secretary, Equipment Officer, Child Welfare Officer, or Committee Member).
5. Click **Save Player**. They can sign in immediately.
6. To revoke someone's access (for example, at the end of a season), clear their role checkboxes / committee position or mark them inactive. Their existing sessions are invalidated immediately.
7. Non-playing accounts (such as a club-wide admin email) can still be managed in the **External / Non-Playing Access Accounts** panel at the bottom of **Roster & Access**.

---

## 2. Managing Venues, Teams & Logos

Before entering a new season's fixtures, set up your pitches and opposing teams:

1. Open `/admin` and select **Venues** to add pitches with a **Google Maps Link** and **Parking / Pitch Access Notes**. Fixture pages automatically render an embedded map and directions link from the venue record.
2. Open **Teams & Venues** to add or edit club squads and opposing teams, assign each team's default home venue, and optionally upload a team crest via **Upload Image** (stored in Cloudflare R2 under `/media/teams/...`).

---

## 3. Creating Fixtures, Seasons & Training Sessions

1. Open `/admin` and select **Fixtures**.
2. To add a new season year (for example `2027`), click **+ Add Season** right in the Fixtures tab (no database CLI required).
3. Choose **Type** (`Match`, `Training`, or `Tournament`), your **Club Team**, and **Season**.
4. For matches, pick the **Opposing Team** and toggle **Home** or **Away**:
   - **Home** auto-fills your club team's default home venue.
   - **Away** auto-fills the opposing team's saved home venue.
   - You can override the venue manually for neutral grounds or tournaments.
5. Leave **Title** blank to auto-generate `Home Team vs Away Team`, or enter a custom title.
6. Set **Date & First Pitch** (`YYYY-MM-DD` and 24-hour `HH:MM`), set **Status** (`Scheduled` for upcoming games, or `Completed` with final runs), and click **Save Fixture**.
7. Every fixture automatically appears on the home page mini-calendar, `/fixtures` (List & Calendar views), `/teams/<slug>`, and the live `.ics` calendar feeds (`/api/calendar.ics`).

---

## 4. Managing the Roster & Exemption / Visitor Tags

1. Open `/admin` and select **Roster & Access**.
2. Use the search bar to quickly filter the squad list.
3. Add or edit players with their jersey number, ball size (`11"` / `12"`), preferred positions, login email, roles, and committee position.
4. **Exemption & Visitor Highlighting:**
   - If a club player plays games for two of your club squads in the same season, the squad where they played fewer games automatically highlights them with an amber **Exemption** badge on that team's page.
   - For guest players from another club, ties, or explicit captain badges, use the **Squad Tags (Exemption / Visitor / Captain)** form on the Roster tab to assign `Exemption`, `Visitor`, `Captain`, `Coach`, or `Regular Squad Player` for a specific season and team.

---

## 5. Matchday Workflow (Players, Captains & Scorekeepers)

### Player RSVPs (`/rsvp`)
- Share the `/rsvp` link in your team WhatsApp group.
- If a player is signed in, their name is selected automatically. Otherwise they tap their name once (remembered on their phone), tap **In**, **Maybe**, or **Out**, and add an optional note (such as "arriving 15 mins late").
- Once a captain publishes a lineup as **Final**, players can view the published batting order and fielding positions right inside `/rsvp`.

### Captain Matchday Hub (`/captain`)
1. Pick the upcoming match from the selector at the top.
2. Build your batting order, assign starting defensive positions, optional 2nd-half swap positions, and bench sub entry innings.
3. Watch the live **Softball Leinster Rules Engine** banner:
   - Minimum 10 starters (9-player shorthanded lineups show a warning with automatic-out reminder).
   - Maximum 10 defensive fielders (extra batters must be assigned `EH` or `DH`).
   - Co-ed `12"` / `11"` split, Section III.1.3 infield/outfield minimums (at least 2x11" infield including Pitcher, and 2x11" outfield), and no more than 2 consecutive batters of the same ball size (including wrap-around from the bottom of the order back to #1).
   - Duplicate or missing defensive position checks (for both starting and 2nd-half swap positions).
4. Save as **Draft** while planning, then click **Publish Final** when ready to share.
5. **One-Tap Exports:**
   - **Dugout Diamond Board:** Visual field diagram with Start / 2nd Half Swap toggle and PNG download for WhatsApp.
   - **Umpire PDF:** 2-up A4 Landscape printable lineup card (Umpire Copy + Opposing Captain Copy).
   - **Copy WhatsApp:** Formatted lineup summary ready to paste into your group chat.
   - **Leinster JotForm:** Opens the Softball Leinster lineup form and copies the formatted roster to your clipboard.

### Live Digital System 17 Scorekeeper (`/scorekeeper`)
- Signed-in club members can score games live from a phone or tablet in `/scorekeeper`.
- Automatically imports the saved Captain Hub lineup (use **Re-import Lineup** in the **Lineups & Subs** tab if the captain updated the lineup after you opened the game).
- Tap hits (`1B`, `2B`, `3B`, `HR`), walks (`BB`, `BB2`), errors, fielder's choices, outs, or tap any on-base runner pill to advance, score (`+RBI` or `No RBI`), or call out.
- Works offline via `localStorage` and syncs automatically to Cloudflare D1 so another teammate can take over mid-game using **Sync / Hand-Off**.
- Tap **Finish Game & Publish Box Score** at the end to automatically publish individual player box scores, opposing team totals, inning-by-inning line score, and final result (preserving any manually entered pitching stats).

### Training Check-In (`/captain`)
- Use the **Training Check-In** tab in `/captain` to create a new training session or tap players present on your phone at the pitch. Attendance updates immediately and feeds the **Most Trained** leaderboard on `/stats`.

---

## 6. Post-Game Box Scores & Match Reports

### Entering or Editing Box Scores
1. Open `/captain` -> **Box Scores** (or `/admin` -> **Box Scores**), select the match, and click **Load from Lineup** to pre-fill the squad.
2. Enter final runs and each player's batting and pitching stats (`1B`, `2B`, `3B`, `HR` auto-sum into `H`, and team `IP` uses baseball/softball thirds-of-an-inning math).
3. Enter combined **Opposing Team Totals** below the player table and click **Save Box Scores & Score**. Season leaderboards on `/stats`, `/teams/<slug>`, and `/players/<slug>` recalculate automatically.

### Publishing, Editing & Deleting Match Reports
1. Open `/admin` -> **Reports**.
2. Enter a title, link it to the matching fixture (so the report appears right on the fixture page above the box score), write a summary and Markdown body, and click **Publish Report**.
3. Use the **Edit** or **Delete** buttons on any existing report in the list below to update typos or remove drafts.

---

## 7. Annual Handover & Renewals

- **Hosting & Database:** Runs on the **Cloudflare Free Tier** (Workers + D1 + R2) under the club's Cloudflare account. Cost: EUR 0/year for typical club traffic.
- **Domain Name:** Renew your domain annually at your registrar (do not change MX/SPF/DKIM records if your club email runs on a separate provider like Titan Email or Google Workspace).
- **Merchandise Shop:** Update `club.shopUrl` in `club.config.json` and redeploy whenever your external merch storefront URL changes.
- **New Season Setup:** Click **+ Add Season** in `/admin` -> **Fixtures** to add the new year and start scheduling fixtures.
