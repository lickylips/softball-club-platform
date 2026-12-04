#!/usr/bin/env node
/**
 * Club bootstrap helper for softball-club-platform.
 * Helps any Softball Leinster club initialize local D1 migrations and example seed data.
 */

import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const devVarsPath = path.join(root, '.dev.vars');
const devVarsExample = path.join(root, '.dev.vars.example');

console.log('=== Softball Club Platform Setup ===');

if (!fs.existsSync(devVarsPath) && fs.existsSync(devVarsExample)) {
  fs.copyFileSync(devVarsExample, devVarsPath);
  console.log('Created .dev.vars from .dev.vars.example (add your OAuth credentials there).');
}

console.log('1. Applying local Cloudflare D1 migrations...');
execSync('npm run db:migrate:local', { stdio: 'inherit' });

console.log('2. Seeding local D1 with example club data...');
execSync('npm run db:seed:local', { stdio: 'inherit' });

console.log('\nSetup complete! Next steps:');
console.log('  - Edit club.config.json with your club name, colors, teams, and admin emails.');
console.log('  - Replace public/brand/logo.svg with your club crest.');
console.log('  - Run `npm run dev` to preview locally at http://localhost:4321.');
console.log('  - When ready for Cloudflare, run `npx wrangler d1 create <your-db-name>`, update wrangler.jsonc, and run `npm run deploy`.');
