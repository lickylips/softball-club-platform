/// <reference types="astro/client" />
/// <reference types="@astrojs/cloudflare/types" />

import type { SessionUser } from './lib/auth';

declare global {
  namespace App {
    interface Locals {
      runtime: {
        env: {
          DB: D1Database;
          MEDIA?: R2Bucket;
          APP_URL?: string;
          SESSION_SECRET?: string;
          GOOGLE_CLIENT_ID?: string;
          GOOGLE_CLIENT_SECRET?: string;
          GITHUB_CLIENT_ID?: string;
          GITHUB_CLIENT_SECRET?: string;
          RSVP_JOIN_CODE?: string;
        };
      };
      user: SessionUser | null;
    }
  }
}
