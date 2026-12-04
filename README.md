# Softball Club Platform

An open-source, MIT-licensed, config-driven **club website, stats engine, and matchday lineup PWA** designed for co-ed slowpitch softball clubs (built for **Softball Leinster**) running on the **Cloudflare Free Tier** (Workers, Static Assets, and D1).

## Why This Exists
Small community softball clubs shouldn't need expensive hosting, closed-source WordPress plugins, or fragile spreadsheets just to run a club website, track season stats, collect player RSVPs, and submit legal co-ed lineups.

Every club can fork or click **Use this template**, edit a single `club.config.json` file, drop in their crest, and deploy their own free Cloudflare instance in minutes.

## Features
- **Zero Hardcoded Branding:** Club name, colors (`--club-primary`, `--club-accent`, etc.), teams, venues, merch store link, and Softball Leinster rules live in `club.config.json`.
- **Relational Cloudflare D1 Schema:** Clean SQLite tables (`teams`, `players`, `events`, `rsvps`, `lineups`, `box_scores`, `match_reports`, `pages`) with SQL views (`v_player_season_stats`, `v_training_attendance`) that calculate `AVG`, `OBP`, bench starts, and training attendance automatically.
- **Google & GitHub OAuth:** Protects `/admin` and `/captain` routes via signed D1 sessions and a club email allowlist.
- **Low-Friction Player RSVPs:** Players pick their name (remembered in `localStorage`, with an optional club join code) straight from a WhatsApp group link.
- **Mobile-First PWA:** `48px` touch targets and high-contrast outdoor legibility built with Astro + React Islands + Tailwind CSS.

## Quick Start (Local Development)

```bash
npm install
npm run setup:club
npm run dev
```

Open `http://localhost:4321` to see the example club site powered by local Cloudflare D1.

## Deploying for Your Club (Cloudflare Free Tier)
1. Create a free Cloudflare account for your club (no credit card required for Workers + D1).
2. Edit `club.config.json` with your club name, theme colors, teams, and `adminAllowlistEmails`.
3. Replace `public/brand/logo.svg` with your club logo.
4. Create your remote D1 database:
   ```bash
   npx wrangler d1 create your-club-db
   ```
5. Paste the returned `database_id` into `wrangler.jsonc`.
6. Apply migrations remotely:
   ```bash
   npm run db:migrate:remote
   ```
7. Add OAuth secrets for `/captain` and `/admin` login:
   ```bash
   npx wrangler secret put GOOGLE_CLIENT_ID
   npx wrangler secret put GOOGLE_CLIENT_SECRET
   npx wrangler secret put SESSION_SECRET
   ```
8. Deploy:
   ```bash
   npm run deploy
   ```

## Documentation & Handover
- **[Club Admin & Captain Guide](docs/ADMIN_GUIDE.md):** Plain-English manual for running fixtures, teams/venues/logos, exemption/visitor tags, RSVPs, matchday lineups, box scores, reports, and user roles.
- **[Fork for Your Club Guide](docs/FORK_FOR_YOUR_CLUB.md):** Step-by-step instructions for other Softball Leinster clubs to fork this repository and deploy their own site on the Cloudflare Free Tier.
- **[Portable AI Scorebook Skill](SKILL.md):** Drop-in AI assistant instructions for transcribing System 17 scorebook photos and publishing box scores and match reports.

## License
MIT License. Built by the Navan Dragons Softball Club for the wider Softball Leinster community.
