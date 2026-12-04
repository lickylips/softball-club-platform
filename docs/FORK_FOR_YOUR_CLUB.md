# Fork This Platform for Your Softball Club

This repository is MIT-licensed and designed so any **Softball Leinster** (or co-ed slowpitch softball) club can launch its own website, stats tracker, player RSVP app, and captain lineup builder on the **Cloudflare Free Tier** in under 30 minutes.

No WordPress, no paid hosting, no recurring plugin fees, and no shared multi-tenant lock-in: your club owns its code, its database, and its domain.

---

## Prerequisites

- A free **GitHub** account (for your club's fork).
- A free **Cloudflare** account (no credit card required for Workers + D1; R2 image uploads require adding a payment method to Cloudflare, though the R2 free tier covers 10 GB of storage per month at EUR 0).
- **Node.js 20+** installed locally (for running `npm` and `wrangler`).
- A **Google Cloud** account (free) to create an OAuth Client ID for `/admin` and `/captain` sign-in.

---

## Step 1: Fork & Clone the Template

1. Click **Use this template** (or **Fork**) on `https://github.com/lickylips/softball-club-platform` into your club's GitHub account (for example, `your-club/your-club-site`).
2. Clone your new repository and install dependencies:
   ```bash
   git clone https://github.com/your-club/your-club-site.git
   cd your-club-site
   npm install
   ```

---

## Step 2: Customize `club.config.json` and Logo

1. Open `club.config.json` and update:
   - `club.name`, `club.shortName`, `club.tagline`, `club.email`, `club.location`
   - `club.shopUrl` (link to your external merch store, or leave `""` to hide the Shop button)
   - `theme` colors (`primary`, `dark`, `accent`, `tint`, `surface`)
   - `teams` (your club's squads, slugs, divisions, home venues, and game nights)
   - `auth.adminAllowlistEmails` (add 1 or 2 bootstrap super-admin Google email addresses; you can add everyone else later inside `/admin` -> **Users & Access**)
   - `rsvp.joinCode` (optional short code if you want to gate public RSVPs, or leave `""` for open pick-your-name RSVPs)
2. Replace `public/brand/logo.svg` (or update `club.logoPath` in `club.config.json`) with your club crest.

---

## Step 3: Create Your Cloudflare D1 Database & R2 Bucket

1. Sign in to Wrangler with your club's Cloudflare account:
   ```bash
   npx wrangler login
   ```
2. Create your D1 database (pick `weur` for Ireland / Western Europe):
   ```bash
   npx wrangler d1 create your-club-db --location=weur
   ```
3. Copy the returned `database_id` into `wrangler.jsonc` under `d1_databases[0].database_id`, and update `name` in `wrangler.jsonc` to your Worker name (for example, `your-club-site`).
4. *(Optional, for image/logo uploads)* Create an R2 bucket and update `r2_buckets[0].bucket_name` in `wrangler.jsonc`:
   ```bash
   npx wrangler r2 bucket create your-club-media --location=weur
   ```
5. Apply all database migrations remotely:
   ```bash
   npx wrangler d1 migrations apply your-club-db --remote -y
   ```
6. Seed your initial season and club teams by running `npm run setup:club` locally to inspect the generated SQL, or insert your season and teams directly into D1:
   ```bash
   npx wrangler d1 execute your-club-db --remote --yes --command "INSERT INTO seasons (year, name, is_active) VALUES (2026, '2026 Season', 1);"
   ```

---

## Step 4: Set Up Google OAuth (for `/admin` & `/captain`)

1. Open **Google Cloud Console** -> **APIs & Services** -> **Google Auth Platform** (or **OAuth consent screen**).
2. Create a new project (for example, `Your Club Website`).
3. Configure **Branding**:
   - App name: your club name
   - User support email & Developer contact email: your email
   - Application home page: `https://yourclub.ie` (or your `.workers.dev` URL)
   - Privacy policy link: `https://yourclub.ie/privacy-policy` (the site includes a built-in `/privacy-policy` route)
   - Authorised domains: `yourclub.ie` and `your-subdomain.workers.dev`
4. Under **Audience**, set User Type to **External** and publish the app (or add test users while testing).
5. Under **Clients**, create a **Web application** OAuth Client ID and add these **Authorised redirect URIs**:
   - `https://your-club-site.your-subdomain.workers.dev/api/auth/callback/google`
   - `https://yourclub.ie/api/auth/callback/google`
   - `http://localhost:4321/api/auth/callback/google` (for local testing)
6. Upload your OAuth secrets to Cloudflare Workers:
   ```bash
   npx wrangler secret put GOOGLE_CLIENT_ID
   npx wrangler secret put GOOGLE_CLIENT_SECRET
   ```
   *(You can also set `SESSION_SECRET` to any random 32-character string via `npx wrangler secret put SESSION_SECRET`.)*

---

## Step 5: Deploy & Connect Your Custom Domain

1. Update `vars.APP_URL` in `wrangler.jsonc` to your staging URL first, then build and deploy:
   ```bash
   npm run build
   npx wrangler deploy
   ```
2. Visit your live `.workers.dev` URL, sign in at `/login` with one of the bootstrap emails from `club.config.json`, and open `/admin` to add your teams, opposing venues, roster, and committee/captain users.
3. **Connecting your custom domain (`yourclub.ie`):**
   - Add your domain to **Cloudflare Free DNS**.
   - **Important:** Before switching nameservers at your domain registrar, copy all existing **MX, SPF, DKIM, and DMARC** records so your club email keeps working without interruption.
   - Switch nameservers at your registrar to Cloudflare.
   - In the Cloudflare dashboard, open **Workers & Pages** -> your Worker -> **Settings** -> **Domains & Routes** and add `yourclub.ie` and `www.yourclub.ie` as Custom Domains.
   - Update `vars.APP_URL` in `wrangler.jsonc` to `https://yourclub.ie` and run `npm run build && npx wrangler deploy`.

---

## Keeping Up to Date

Because your club repo is a standard Git fork of `softball-club-platform`, you can pull upstream improvements anytime:

```bash
git remote add upstream https://github.com/lickylips/softball-club-platform.git
git fetch upstream
git merge upstream/main
```

Your club-specific branding in `club.config.json`, `wrangler.jsonc`, and `public/brand/` stays cleanly separated from the platform code.
