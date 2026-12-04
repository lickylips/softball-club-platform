# Club Admin & Captain Guide

A plain-English handover guide for committee members, captains, and club admins running this website and matchday app. No coding knowledge is required for day-to-day club operations.

## 1. Signing In & User Roles

Protected pages (`/admin` and `/captain`) use **Sign in with Google**. Only email addresses on the club allowlist can access protected tools.

| Role | What They Can Access |
| :--- | :--- |
| **Admin** | Everything in `/admin` (including **Users & Access** allowlist), `/captain`, and `/rsvp`. |
| **Committee** | Everything in `/admin` except managing user access, plus `/captain` and `/rsvp`. |
| **Captain** | `/captain` (Matchday Hub, Lineup Builder, Training Check-In, Exports) and `/rsvp`. |
| **Player** | `/rsvp` (Players can also RSVP without signing in by picking their name from the squad list). |

### Adding or Removing Users (Admins Only)
1. Go to `/admin` and open the **Users & Access** tab.
2. Enter the person's Google email address, display name, and role (`Admin`, `Committee`, `Captain`, or `Player`).
3. Click **Save User**. They can sign in immediately with Google.
4. To revoke someone's access (for example, at the end of a season), click the trash icon next to their email. Their active sessions are terminated immediately.

---

## 2. Managing Teams, Home Venues & Logos

Before entering a new season's fixtures, make sure all opposing teams have their home venue and crest saved:

1. Open `/admin` and select **Teams & Venues**.
2. To add a new opposing team, enter the **Team Name**, **Division**, and **Default Home Venue**, optionally upload a team crest via **Upload Image**, and click **Add Team**.
3. To update an existing team's venue or logo, click the pencil icon next to that team, edit the details, and click **Update Team**.
4. Uploaded images are stored automatically in Cloudflare R2 (`/media/teams/...`) and displayed on fixture pages and in the admin table.

---

## 3. Creating Fixtures & Training Sessions

1. Open `/admin` and select **Fixtures**.
2. Choose **Type** (`Match`, `Training`, or `Tournament`) and your **Club Team**.
3. For matches, pick the **Opposing Team** from the dropdown and toggle **Home** or **Away**:
   - **Home** auto-fills your club team's default home pitch.
   - **Away** auto-fills the opposing team's saved home venue.
   - You can override the venue field manually for neutral grounds or tournaments.
4. Leave **Title** blank to auto-generate it in `Home Team vs Away Team` format, or enter a custom title.
5. Set **Date & First Pitch**, set **Status** (`Scheduled` for upcoming games, or `Completed` with final runs once finished), and click **Save Fixture**.
6. Every fixture automatically appears on `/fixtures`, the team's `/teams/<slug>` page (both List and Calendar views), and the live `.ics` calendar feeds (`/api/calendar.ics`).

---

## 4. Managing the Roster & Exemption / Visitor Tags

1. Open `/admin` and select **Roster**.
2. Use **Add Player** to add new squad members with their jersey number, gender (`M`/`F`), ball size (`11"`/`12"`), and preferred fielding positions.
3. **Exemption & Visitor Highlighting:**
   - If a club player plays games for two of your club squads in the same season, the squad where they played fewer games automatically highlights them with an amber **Exemption** badge on that team's page.
   - For guest players from another club, ties, or explicit captain badges, use the **Squad Tags (Exemption / Visitor / Captain)** form on the Roster tab to assign `Exemption`, `Visitor`, `Captain`, `Coach`, or `Regular Squad Player` for a specific season and team.

---

## 5. Matchday Workflow (Players & Captains)

### Player RSVPs (`/rsvp`)
- Share the `/rsvp` link in your team WhatsApp group.
- Players tap their name once (remembered on their phone), tap **In**, **Maybe**, or **Out**, and add an optional note (such as "arriving 15 mins late").
- Once a captain publishes a lineup as **Final**, players can also view the published batting order and fielding positions right inside `/rsvp`.

### Captain Matchday Hub (`/captain`)
1. Pick the upcoming match from the selector at the top.
2. Review who is **In**, **Maybe**, and **Out**.
3. Tap players into the lineup, assign batting order and fielding positions, and watch the live **Softball Leinster Rules Engine** banner:
   - Minimum 10 starters (maximum 5 male / 5 female split in standard co-ed play).
   - No more than 2 consecutive batters of the same gender (including wrap-around from the bottom of the order back to the lead-off spot).
   - Automatic `11"` / `12"` ball count tracking.
   - Duplicate or missing defensive position warnings.
4. Save as **Draft** while planning, then switch to **Final** when ready to share with the squad.
5. **One-Tap Exports:**
   - **Print / PDF Umpire Card:** Clean printable lineup card with batting order, jersey numbers, gender, ball size, and positions.
   - **Copy for WhatsApp:** Formatted lineup summary ready to paste straight into your team group chat.
   - **Softball Leinster JotForm Helper:** Copies the formatted roster and opens the league submission form.

### Training Check-In (`/captain`)
- Select a training session in `/captain` to tap players in on your phone at the pitch. Attendance automatically updates the **Most Trained** leaderboard on `/stats`.

---

## 6. Post-Game Box Scores & Match Reports

### Entering Box Scores
1. Open `/admin` -> **Fixtures** and update the game's status to **Completed** with the final `Runs For` and `Runs Against`.
2. Open `/admin` -> **Box Scores**, select the match, and enter each player's batting and pitching line (`Pos`, `Bench Start`, `AB`, `R`, `H`, `RBI`, `HR`, `BB`, `K`, `IP`, `P-K`, `P-BB`).
3. Click **Save Box Scores**. Season leaderboards (`AVG`, `OBP`, games played, bench starts) on `/stats`, `/teams/<slug>`, and `/players/<slug>` recalculate automatically.
4. *Tip:* If you use an AI assistant, see `SKILL.md` in this repository to transcribe a photo of a System 17 scorebook directly into the box score API.

### Publishing Match Reports
1. Open `/admin` -> **Reports**.
2. Enter a title, link it to the matching fixture (so the report appears right on the fixture page above the box score), write a short summary and Markdown body, and click **Publish Report**.

---

## 7. Annual Handover & Renewals

- **Hosting & Database:** Runs on the **Cloudflare Free Tier** (Workers + D1 + R2) under the club's Cloudflare account. Cost: EUR 0/year for typical club traffic.
- **Domain Name:** Renew your domain annually at your registrar (do not change MX/SPF/DKIM records if your club email runs on a separate provider like Titan Email or Google Workspace).
- **Merchandise Shop:** Update `club.shopUrl` in `club.config.json` and redeploy whenever your external merch storefront URL changes.
- **New Season Setup:** Add the new year to the `seasons` table in D1 (or via `wrangler d1 execute`) and start adding fixtures in `/admin`.
