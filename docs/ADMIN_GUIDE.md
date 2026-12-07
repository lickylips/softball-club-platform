# Club Admin & Committee Guide

A plain-English handover guide for committee members and club admins running this website and matchday platform. No coding knowledge is required for day-to-day club operations.

**Related role guides:**
- [Player Guide](./PLAYER_GUIDE.md) (phone app install, fixtures, maps, RSVPs, stats)
- [Captain Matchday Guide](./CAPTAIN_GUIDE.md) (Lineup Builder, Leinster rules, Dugout Board, Umpire PDF, Box Scores, Training Check-In)
- [Live Scorekeeper Guide](./SCOREKEEPER_GUIDE.md) (pitch-side Digital System 17 scoring, offline sync, hand-off)

---

## 1. Signing In & User Roles

Protected pages (`/admin`, `/captain`, `/scorekeeper`, and `/help`) support **Sign in with Google** and **Sign in with GitHub**. Only email addresses linked to an active roster member or the club allowlist can sign in.

| Role | What They Can Access |
| :--- | :--- |
| **Admin** | Everything in `/admin` (including player login emails, role checkboxes, and committee positions), `/captain`, `/scorekeeper`, `/help`, and `/rsvp`. |
| **Committee** | Everything in `/admin` except viewing/editing login emails and access roles, plus `/captain`, `/scorekeeper`, `/help`, and `/rsvp`. Any active player with a **Committee Position** set automatically receives committee access. |
| **Captain** | `/captain` (Lineup Builder, Box Scores, Training Check-In, Exports), `/scorekeeper`, `/help`, and `/rsvp`. |
| **Player** | `/scorekeeper` (live play-by-play scoring), `/help`, and `/rsvp` (with their name pre-selected automatically). |

### Managing Access & Committee Positions (Admins Only)
1. Go to `/admin` and open the **Roster & Access** tab.
2. Add or edit any squad member and enter their **Login Email** (their Google or GitHub email address).
3. Tick the access checkboxes that apply: **Player**, **Captain**, and/or **Admin**.
4. Optionally pick a **Committee Position** (Chair, Vice Chair, Secretary, Treasurer, PRO, Fixtures Secretary, Equipment Officer, Child Welfare Officer, or Committee Member).
5. Click **Save Player**. They can sign in immediately.
6. **Revoking access:** Clear a member's role checkboxes / committee position or mark them inactive, then save. Their active sessions are terminated immediately.
7. **Non-playing accounts** (such as a club-wide admin email) can be managed in the **External / Non-Playing Access Accounts** panel at the bottom of **Roster & Access**.

---

## 2. Managing Venues, Teams & Logos

Before entering a new season's fixtures, set up your pitches and opposing teams:

1. **Venues (`/admin` -> Venues):** Add pitches with a valid `https://` **Google Maps Link** and **Parking / Pitch Access Notes**. Fixture pages automatically render an embedded map and directions link from the venue record.
2. **Teams & Logos (`/admin` -> Teams & Venues):** Add or edit club squads and opposing teams, assign each team's default home venue, and upload team crests via **Upload Image** (PNG, JPG, WebP, GIF, or AVIF, stored in Cloudflare R2 under `/media/teams/...`).

---

## 3. Creating Seasons, Fixtures & Training Sessions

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
3. Add or edit players with their jersey number, ball size (`11"` / `12"`), preferred positions, privacy toggles (`Hide Stats`, `Hide Games`, `Hide Bio`), and (for Admins) login email, roles, and committee position.
4. **Exemption & Visitor Highlighting:**
   - If a club player plays games for two of your club squads in the same season, the squad where they played fewer games automatically highlights them with an amber **Exemption** badge on that team's page.
   - For guest players from another club, ties, or explicit captain badges, use the **Squad Tags (Exemption / Visitor / Captain)** form on the Roster tab to assign `Exemption`, `Visitor`, `Captain`, `Coach`, or `Regular Squad Player` for a specific season and team.

---

## 5. Box Scores & Match Reports

- **Box Scores (`/admin` -> Box Scores):** Uses the same editor as `/captain` -> **Box Scores** (supports **Load from Lineup**, `1B/2B/3B/HR` auto-sum into `H`, thirds-of-an-inning `IP` totals, and **Opposing Team Totals**).
- **Match Reports (`/admin` -> Reports):**
  1. Enter a title, link it to the matching fixture (so the report appears right on the fixture page above the box score), write a short summary and Markdown body, and click **Publish Report**.
  2. Use the **Edit** or **Delete** buttons on any existing report in the list below to fix typos or remove drafts.

---

## 6. Annual Handover & Renewals

- **Hosting & Database:** Runs on the **Cloudflare Free Tier** (Workers + D1 + R2) under the club's Cloudflare account. Cost: EUR 0/year for typical club traffic.
- **Domain Name:** Renew your domain annually at your registrar (do not change MX/SPF/DKIM records if your club email runs on a separate provider like Titan Email or Google Workspace).
- **Merchandise Shop:** Update `club.shopUrl` in `club.config.json` and redeploy whenever your external merch storefront URL changes.
- **New Season Setup:** Click **+ Add Season** in `/admin` -> **Fixtures** to add the new year and start scheduling fixtures.
