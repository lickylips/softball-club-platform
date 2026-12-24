# Live Digital System 17 Scorekeeper Guide

A practical pitch-side guide for scoring games live on a phone or tablet at `/scorekeeper`.

> **Access required:** Any signed-in club member (**Player**, **Captain**, **Committee**, or **Admin**) can score live plays and hand off mid-game. Resetting a scorecard or overwriting an already-completed match requires **Captain**, **Committee**, or **Admin** access.

---

## 1. Starting a Game & Importing the Lineup

1. Open `/scorekeeper` (or tap **Open Live Scorekeeper** from `/captain`).
2. Select the fixture from the top dropdown. Home/Away order is detected automatically from the fixture record.
3. Your saved **Captain Hub** starting lineup and bench are imported automatically.
   - If the captain made late lineup edits after you opened `/scorekeeper`, switch to **Lineups & Subs** and tap **Re-import Lineup**.
   - On the opponent side, batters default to `Player 1` through `Player 10`. You can leave them as-is, type real names inline, click **+ Add Batter** (for 11- or 12-batter lineups), or click **- Remove** (down to 9 for shorthanded opponents).

---

## 2. Scoring Plays with the Quick-Pad

The **Quick-Pad** view shows the live scoreboard banner, current batter (with today's hit line), on-deck batter, interactive mini-diamond, optional **Balls & Strikes (`B-S`)** pitch counter, and thumb-friendly outcome buttons (with a 250ms double-tap guard):

- **Pitch Count (Optional):** Tap **+ Ball**, **+ Strike**, or **0-0** to track the live count for the broadcast overlay. The count resets to `0-0` automatically whenever a plate appearance or half-inning ends.
- **Hits:** `1B`, `2B`, `3B`, `HR` (advances runners automatically and credits RBIs).
- **Walk / Reach Base:**
  - `BB (Walk)`: Advances only forced runners.
  - `BB (2 Base)`: Softball Leinster Rule III.2.2 (12" batter walked before an 11" batter takes 2nd base; only forced runners advance, so an unforced runner on 3B stays put).
  - `Error (E)`: Reaches 1st base on an error (no hit, no RBI credited automatically).
  - `Fielder Ch.`: Puts out the forced/occupied runner (1B first, then 2B, then 3B) and places the batter on 1B.
- **Outs:** `GO` (Ground Out), `FO` (Fly Out), `K` (Strikeout), `SAC` (Sac Fly, scores runner on 3B with fewer than 2 outs), `DP` (Double Play), and `AO` (Shorthanded Auto Out, no AB charged).

### Adjusting Runners on Base
When runners are on base, big yellow **On Base** pills appear below the diamond (`3B: Name`, `2B: Name`, `1B: Name`). Tap any runner pill (or base on the diamond) to:
- **+1 Base:** Move them up an extra base (for example, on an overthrow or passed ball).
- **Score (+RBI):** Score the runner and credit an RBI to the last batter.
- **Score (No RBI):** Score the runner on an error or overthrow without crediting an RBI.
- **Out on Base:** Record a baserunning out (automatically ends the half-inning on out #3).

### Undo, End Half & Mid-Game Substitutions
- **Undo:** Reverses the last play or runner action cleanly.
- **End Half:** Ends the half-inning manually (for example, on a mercy/run-rule limit or time cap).
- **Sub Batter:** Pick the batting slot and the substitute entering from the squad list. Both the starter and the substitute are tracked separately in the box score and rendered on their own rows in the System 17 scorecard.

---

## 3. Offline Mode & Mid-Game Hand-Off

- Every tap saves immediately to your phone's `localStorage` and syncs in the background to Cloudflare D1 (look for the green **Synced** pill in the top bar).
- If pitch-side signal drops, the pill turns red (**Offline**) and your plays stay safe on your device until signal returns.
- **Handing off to a teammate:** When you are up to bat and someone else takes over scoring on their phone, they just open `/scorekeeper`, select the match, and tap **Sync / Hand-Off** to pull the latest play-by-play state from the server.

---

## 4. Viewing the System 17 Sheet & Finishing the Game

1. Tap **System 17 Sheet** at any time to view the live SVG diamond scorecard for either team (with drawn base paths, filled gold diamonds for runs scored, circled out numbers, inning run totals, and separate starter/sub rows). Tap **Print / Save PDF** to export a clean copy.
2. When the final out is recorded, tap **Finish Game & Publish Box Score**.
   - Confirms the final score, marks the fixture **Completed**, publishes every individual player box score and the opposing team totals to the website, and updates the live inning-by-inning line score on `/fixtures/<slug>`.
   - Any pitching stats (`IP`, `P-K`, `P-BB`) entered manually in **Box Scores** are preserved automatically.
3. **Reset Game (Captains & Admins):** If you ran a practice test on a fixture, open **Lineups & Subs** and click **Reset Game** to clear the live scorecard back to Inning 1.

---

## 5. Live Video Stream Broadcast Overlay (`/overlay/<eventId>`)

You can overlay live game graphics (scores, inning, outs, Balls & Strikes count, lit-up base runners, Now Batting, On Deck, last play, and optional Defensive Diamond) straight onto a phone livestream:

1. In `/scorekeeper`, click **Stream Overlay** in the top bar to open the live preview (`/overlay/<eventId>?preview=1`).
2. Pick your **Layout** (**Scorebug** or **Bottom Bar**), **Corner**, and whether to **Show Defense Diamond** when your team is fielding.
3. Click **Copy Stream URL** to copy the clean transparent overlay URL (without `preview=1`).
4. On your tripod camera phone, open a mobile streaming app that supports transparent Web/URL overlays (such as **PRISM Live Studio**, **Larix Broadcaster**, or **Streamlabs Mobile**) or **OBS Studio** on a laptop, paste the URL as a Web Overlay, and go live. Every tap in `/scorekeeper` updates the video stream automatically within 2 to 3 seconds.

---

## Play Walk-Up Song (Live Batter Trigger)

When your team is batting and the current batter (**Now Batting**) has saved a YouTube walk-up song in `/profile`, a **Play Walk-Up** button appears directly below their name on the scoring pad. Tap it to launch their clip from their chosen start timestamp (auto-stops after 20 seconds, or tap **Stop Walk-Up** anytime).
