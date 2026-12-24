# Player Guide

A quick guide for club players using the website on matchdays and training nights.

## 1. Install the Site as a Phone App (Android & iOS)

You can add the club website to your phone's home screen so it opens like a native app with the club crest and name:

- **Android (Chrome):** Open the club site, tap the three-dot menu in the top right, and tap **Add to Home screen** (or **Install app**).
- **iPhone / iPad (Safari):** Open the club site in Safari, tap the **Share** button at the bottom, and tap **Add to Home Screen**.

## 2. Checking Fixtures, Pitch Maps & Calendar Sync

- **Home Page (`/`):** Shows a mini calendar picker with the next upcoming matches and training sessions, the last 5 completed match results (colour-coded Win / Loss / Tie), current season batting leaders, and the latest match reports.
- **Fixtures (`/fixtures`):** Switch between **List View** (upcoming events soonest-first above past results) and **Calendar View**. Filter by season or squad.
- **Pitch Directions:** Tap any fixture to see first-pitch time, parking and pitch access notes, an embedded Google Map, and a one-tap **Open in Google Maps** link.
- **Calendar Subscription (`.ics`):** Click **Subscribe (.ics)** on `/fixtures` or any team page (`/teams/<slug>`) to add all fixtures automatically to Google Calendar, Apple Calendar, or Outlook.

## 3. One-Tap Matchday & Training RSVPs (`/rsvp`)

- **No account required:** Open `/rsvp` (or tap **RSVP for this Event** on any scheduled fixture), pick your name once, and your phone remembers you for next time.
- **Signed-in players:** If you have a club login (Google or GitHub) linked to your roster profile, `/rsvp` automatically defaults to your name.
- **Updating your status:** Tap **In**, **Maybe**, or **Out** and add an optional note (for example, "arriving 15 mins late" or "can bring bats"). Re-tapping preserves your existing note so you do not lose it.
- **Who else is going:** Scroll down to see live **In**, **Maybe**, and **Out** chips, plus the team's published batting order and defensive positions as soon as the captain marks the lineup **Final**.
- **Switching players:** Tap **Switch player** in the compact banner if you are RSVPing on behalf of a partner or teammate.

## 4. Stats, Leaderboards & Player Profiles (`/stats`, `/players`)

- **Season Stats (`/stats`):** Defaults to the latest season with recorded box scores. Use the **Qualified (10+ AB) / All Players** filter to switch between qualified leaders and the full squad, and scroll horizontally with the Player column frozen on the left.
- **Tables included:** Batting (`G`, `AB`, `R`, `H`, `HR`, `RBI`, `BB`, `K`, `AVG`, `OBP`), Pitching (`IP`, `K`, `BB`), and the **Most Trained** attendance leaderboard.
- **Player Profiles (`/players/<slug>`):** Tap any player name to view their career totals, season-by-season stats, game log, positions, and bio.

## 5. Helping Score a Game

Any signed-in player can help keep score live at `/scorekeeper` and hand off mid-game to another teammate. See [SCOREKEEPER_GUIDE.md](./SCOREKEEPER_GUIDE.md) for the quick-pad walkthrough.

---

## My Profile, Private Emergency Info & Walk-Up Songs

Once signed in, open **My Profile** (`/profile`) from the top navigation bar or from the `/rsvp` page to manage your own details:

- **Private Contact & Emergency Info:** Update your full name, sign-in email, mobile phone, Next of Kin (name, relationship, emergency phone), and optional medical/allergy notes. These details are **never shown on the public website** and are only visible to club captains, co-captains, and admins.
- **Public Club Profile:** Update your display name, jersey number, ball size, preferred positions, short bio, and public visibility toggles (`hide_stats`, `hide_games`, `hide_bio`). Match stats and team assignments are read-only and managed by captains and admins.
- **Walk-Up Song (YouTube):** Paste any YouTube link (standard, `youtu.be`, YouTube Music, or Shorts) and an optional **Start From** timestamp (e.g. `0:45`, or auto-extracted from a `?t=` link), then hit **Test Preview** before saving. When the captain publishes the matchday lineup, your walk-up song is automatically loaded onto the **Matchday Walk-Up Soundboard** on `/rsvp` and in Captain Hub.
