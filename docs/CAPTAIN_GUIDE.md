# Captain Matchday Guide

A step-by-step guide for team captains and vice-captains using the **Captain Matchday Hub** (`/captain`).

> **Access required:** Sign in with your Google or GitHub account (your profile must have the **Captain**, **Committee**, or **Admin** role enabled in `/admin` -> **Roster & Access**).

---

## 1. Lineup Builder

1. Open `/captain` and choose the upcoming fixture from the **Select Match / Tournament** dropdown at the top.
2. Players who RSVP'd **In** are pre-loaded automatically when no lineup has been saved yet. Use **+ Add squad player...** to add late confirmations.
3. **Batting order:** Drag and drop rows (on desktop) or tap the **Up / Down** arrows (on mobile) to set the batting order. Each row displays the player's ball size (`11"` / `12"`), `AVG`, `OBP`, `Bench Starts`, and preferred positions to help keep playing time fair.
4. **Starting & 2nd-Half Swap Positions:**
   - Pick each starter's Inning 1 position in **Start Pos** (`P`, `C`, `1B`, `2B`, `3B`, `SS`, `LF`, `LCF`, `CF`, `RCF`, `RF`, `ROV`, `DH`, `EH`).
   - Optionally pick a 2nd-half defensive rotation in **Swap...** (for example, swapping `C -> 2B` in Inning 4).
5. **Bench & Substitutes:**
   - Tap **Bench** on any starter to move them to the Bench / Subs list.
   - On a bench row, pick **Moves to Pos...** and **Inning...** (e.g. `-> LF`, `Inn 4`) so the sub entry plan appears on the Dugout Diamond Board, Umpire PDF, WhatsApp copy, and `/rsvp`.
   - Tap **Add In** to move a sub into the batting order, or **×** to remove a no-show from the matchday card completely.

---

## 2. Live Softball Leinster Rules Engine

As you build your lineup, the rules banner at the top checks compliance in real time:

- **Minimum starters:** Requires at least 10 batters. A 9-player shorthanded lineup (`5+4` split) shows a yellow **WARNING** reminding you about the automatic out in the 10th slot rather than blocking you.
- **Maximum fielders:** Flags an **ERROR** if more than 10 players are assigned defensive positions (assign extra batters as `EH` or `DH`).
- **Co-ed ball-size split & consecutive batters:** Checks `12"` / `11"` minimums and ensures no more than 2 consecutive batters of the same ball size, including wrap-around from the bottom of the order back to slot #1 (with actionable fix tips for `7:5` lineups).
- **Section III.1.3 fielding split:** Enforces a `5x12" / 5x11"` field split, at least `2x11"` players in the infield (Pitcher counts as infield; Catcher is battery), and at least `2x11"` players in the outfield (1 in 9-player shorthanded games).
- **2nd-Half Swap validation:** Whenever any player has a `Swap` position set, the rules engine validates the entire 2nd-half defensive alignment for duplicates and Section III.1.3 compliance too.

---

## 3. Saving, Publishing & One-Tap Matchday Exports

- **Save Draft:** Saves your work privately while you are still waiting on RSVPs.
- **Publish Final:** Publishes the batting order, positions, and sub plan straight to `/rsvp` so players can see where they are batting and fielding.
- **Dugout Diamond Board:** Visual field diagram below the lineup builder. Toggle between **Start (Inn 1-3)** and **Swap (Inn 4-7)**, then click **Download PNG** to drop a crisp lineup graphic into your team WhatsApp chat.
- **Umpire PDF:** Prints or saves a **2-up A4 Landscape** official lineup card (Umpire Copy + Opposing Captain Copy side by side with a dashed cut line, league emblem, batting order, swaps, substitutes, and 8-inning scoreboard).
- **Copy WhatsApp:** Copies a clean plain-text batting order and sub list to your clipboard.
- **Leinster JotForm:** Opens the Softball Leinster lineup submission form in a new tab and copies your formatted lineup to your clipboard so you can paste it straight in.

---

## 4. Post-Game Box Scores (`/captain` -> Box Scores)

If the game was scored on paper (or needs pitching/stat edits after live scoring):

1. Open the **Box Scores** tab in `/captain` and pick the match.
2. Click **Load from Lineup** to pre-fill all starters and subs from your saved matchday card.
3. Enter **Runs For**, **Runs Against**, and change **Match Status** to **Completed**. A live pill cross-checks that individual player `R` totals match `Runs For`.
4. Fill in each player's batting and pitching stats:
   - Typing `1B`, `2B`, `3B`, or `HR` automatically updates total `H`.
   - Team **IP** totals use proper baseball/softball thirds-of-an-inning math (for example, `2.2 + 1.2 = 4.1`).
   - On phones, the Player Name column stays frozen on the left while you scroll across stat columns.
5. Fill in **Opposing Team Combined Totals** underneath and click **Save Box Scores & Score**. All leaderboards on `/stats`, `/teams/<slug>`, and `/players/<slug>` update immediately.

---

## 5. Training Check-In (`/captain` -> Training Check-In)

1. Open the **Training Check-In** tab.
2. Select an existing training session at the top, or use **+ Start a New Training Session** (title, `YYYY-MM-DD`, `HH:MM`, and venue) to create tonight's session on the spot.
3. Tap each player's tile to check them in (updates immediately without reloading the page). Attendance feeds the **Most Trained** leaderboard on `/stats`.

---

## Lineup Walk-Up Soundboard

Whenever you have a batting order built in the **Lineup Builder** (and on the published lineup on `/rsvp`), the **Lineup Walk-Up Soundboard** appears directly below the Dugout Diamond Board:

- Tap any batter's tile to immediately launch their YouTube walk-up song starting at their chosen `mm:ss` timestamp (great over a dugout Bluetooth speaker).
- Use the **Auto-Stop** dropdown (`15s`, `20s`, `30s`, or `Off`) so walk-up clips automatically stop before the first pitch, or tap the red **Stop** button anytime.
- The soundboard is automatically hidden when printing the 2-up Softball Leinster lineup cards.

---

## Private Contacts & Next of Kin (Captains & Co-Captains)

Both **Captains** and **Co-Captains / Assistant Captains** have access to the **Contacts & NOK** tab in Captain Hub (`/captain`):

- Search any player by name to view their full legal name, clickable mobile number, email, Next of Kin emergency contact (with clickable emergency phone number), and any medical/allergy notes they saved in `/profile`.
- Keep this information confidential; it is strictly for matchday safety and club management.
