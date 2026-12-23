import type { APIRoute } from 'astro';
import { randomToken, resolveUserRole, sha256Hex } from '../../../lib/auth';
import {
  isMagicLinkEmailConfigured,
  sendMagicLinkEmail,
  sendSecurityAlertEmail,
} from '../../../lib/email';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EXPIRES_MINUTES = 15;
const IP_LIMIT_15M = 12;
const EMAIL_LIMIT_15M = 5;
const ALERT_IP_UNKNOWN_THRESHOLD = 10;
const ALERT_SITE_THRESHOLD = 25;

async function logAuthEvent(
  db: D1Database,
  eventType: string,
  ipHash: string,
  email: string
): Promise<void> {
  try {
    await db
      .prepare('INSERT INTO auth_events (event_type, ip_hash, email) VALUES (?1, ?2, ?3)')
      .bind(eventType, ipHash, email.slice(0, 160))
      .run();
  } catch {
    // Do not fail auth flow if logging table is unavailable
  }
}

async function maybeSendAbuseAlert(
  db: D1Database,
  env: Parameters<typeof sendSecurityAlertEmail>[0],
  ipHash: string,
  fallbackOrigin: string
): Promise<void> {
  try {
    const [ipUnknown, siteUnknown, siteLimited, recentAlert] = await Promise.all([
      db
        .prepare(
          "SELECT COUNT(*) AS cnt FROM auth_events WHERE ip_hash = ?1 AND event_type IN ('magic_link_unknown', 'magic_link_rate_limited') AND created_at > datetime('now', '-15 minutes')"
        )
        .bind(ipHash)
        .first<{ cnt: number }>(),
      db
        .prepare(
          "SELECT COUNT(*) AS cnt FROM auth_events WHERE event_type = 'magic_link_unknown' AND created_at > datetime('now', '-15 minutes')"
        )
        .first<{ cnt: number }>(),
      db
        .prepare(
          "SELECT COUNT(*) AS cnt FROM auth_events WHERE event_type = 'magic_link_rate_limited' AND created_at > datetime('now', '-15 minutes')"
        )
        .first<{ cnt: number }>(),
      db
        .prepare(
          "SELECT COUNT(*) AS cnt FROM auth_events WHERE event_type = 'abuse_alert_sent' AND created_at > datetime('now', '-60 minutes')"
        )
        .first<{ cnt: number }>(),
    ]);

    if ((recentAlert?.cnt ?? 0) > 0) return;

    const ipCnt = ipUnknown?.cnt ?? 0;
    const siteUnkCnt = siteUnknown?.cnt ?? 0;
    const siteLimCnt = siteLimited?.cnt ?? 0;

    let reason = '';
    if (ipCnt >= ALERT_IP_UNKNOWN_THRESHOLD) {
      reason = `Single IP exceeded ${ALERT_IP_UNKNOWN_THRESHOLD} unknown/rate-limited sign-in attempts in 15 minutes`;
    } else if (siteUnkCnt + siteLimCnt >= ALERT_SITE_THRESHOLD) {
      reason = `Site-wide unknown/rate-limited sign-in attempts exceeded ${ALERT_SITE_THRESHOLD} in 15 minutes`;
    }

    if (!reason) return;

    const res = await sendSecurityAlertEmail(env, {
      reason,
      ipHash,
      ipCount15m: ipCnt,
      siteUnknown15m: siteUnkCnt,
      siteRateLimited15m: siteLimCnt,
      fallbackOrigin,
    });

    if (res.ok) {
      await logAuthEvent(db, 'abuse_alert_sent', ipHash, reason);
      // Opportunistically prune old logs (> 30 days)
      await db.prepare("DELETE FROM auth_events WHERE created_at < datetime('now', '-30 days')").run();
    }
  } catch {
    // Non-blocking alert check
  }
}

export const POST: APIRoute = async ({ locals, request, url }) => {
  const env = locals.runtime?.env;
  const db = env?.DB;
  if (!db) {
    return new Response(JSON.stringify({ error: 'DB unbound' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if (!isMagicLinkEmailConfigured(env)) {
    return new Response(
      JSON.stringify({
        error:
          'Email sign-in links are not configured yet. Ask a club admin to set RESEND_API_KEY (or Cloudflare Email Sending), or sign in with Google.',
      }),
      { status: 503, headers: { 'Content-Type': 'application/json' } }
    );
  }

  let body: { email?: string; next?: string };
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid request body' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const email = (body.email || '').trim().toLowerCase();
  if (!email || !EMAIL_RE.test(email)) {
    return new Response(JSON.stringify({ error: 'Please enter a valid email address.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const clientIp =
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    '';
  const ipHash = clientIp ? (await sha256Hex(clientIp)).slice(0, 16) : 'unknown';

  // Per-IP rate limit (blocks email enumeration and bot probing)
  const recentIp = await db
    .prepare(
      "SELECT COUNT(*) AS cnt FROM auth_events WHERE ip_hash = ?1 AND event_type IN ('magic_link_sent', 'magic_link_unknown', 'magic_link_rate_limited') AND created_at > datetime('now', '-15 minutes')"
    )
    .bind(ipHash)
    .first<{ cnt: number }>()
    .catch(() => ({ cnt: 0 }));

  if ((recentIp?.cnt ?? 0) >= IP_LIMIT_15M) {
    await logAuthEvent(db, 'magic_link_rate_limited', ipHash, email);
    await maybeSendAbuseAlert(db, env, ipHash, url.origin);
    return new Response(
      JSON.stringify({
        error: 'Too many sign-in attempts from your connection. Please wait 15 minutes and try again.',
      }),
      { status: 429, headers: { 'Content-Type': 'application/json' } }
    );
  }

  // Per-email rate limit: max 5 magic link requests per email in 15 minutes
  const recentEmail = await db
    .prepare(
      "SELECT COUNT(*) AS cnt FROM magic_links WHERE email = ?1 AND created_at > datetime('now', '-15 minutes')"
    )
    .bind(email)
    .first<{ cnt: number }>();

  if ((recentEmail?.cnt ?? 0) >= EMAIL_LIMIT_15M) {
    await logAuthEvent(db, 'magic_link_rate_limited', ipHash, email);
    await maybeSendAbuseAlert(db, env, ipHash, url.origin);
    return new Response(
      JSON.stringify({
        error: 'Too many sign-in link requests for this email. Please wait a few minutes and check your inbox.',
      }),
      { status: 429, headers: { 'Content-Type': 'application/json' } }
    );
  }

  const role = await resolveUserRole(db, email);
  if (!role) {
    await logAuthEvent(db, 'magic_link_unknown', ipHash, email);
    await maybeSendAbuseAlert(db, env, ipHash, url.origin);

    const pendingSignup = await db
      .prepare("SELECT id FROM player_signups WHERE LOWER(email) = ?1 AND status = 'pending' LIMIT 1")
      .bind(email)
      .first<{ id: number }>()
      .catch(() => null);

    if (pendingSignup) {
      return new Response(
        JSON.stringify({
          ok: false,
          code: 'pending_approval',
          error:
            'Your player sign-up request is already waiting for admin approval. We will email you as soon as it is approved!',
        }),
        { status: 403, headers: { 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({
        ok: false,
        code: 'not_registered',
        signupUrl: `/signup?email=${encodeURIComponent(email)}`,
        error: `We couldn't find an approved club account for ${email}.`,
      }),
      { status: 404, headers: { 'Content-Type': 'application/json' } }
    );
  }

  const safeNext =
    body.next && body.next.startsWith('/') && !body.next.startsWith('//') ? body.next : '';

  const token = randomToken(32);
  const tokenHash = await sha256Hex(token);
  const expiresAt = new Date(Date.now() + EXPIRES_MINUTES * 60 * 1000).toISOString();

  await db
    .prepare(
      'INSERT INTO magic_links (token_hash, email, next_path, expires_at) VALUES (?1, ?2, ?3, ?4)'
    )
    .bind(tokenHash, email, safeNext, expiresAt)
    .run();

  const appUrl = env?.APP_URL || url.origin;
  const magicUrl = `${appUrl}/api/auth/magic-link/verify?token=${encodeURIComponent(token)}`;
  const sent = await sendMagicLinkEmail(env, { to: email, magicUrl, expiresMinutes: EXPIRES_MINUTES });

  if (!sent.ok) {
    return new Response(
      JSON.stringify({
        error: 'Could not send sign-in email right now. Please try Google sign-in or try again later.',
      }),
      { status: 502, headers: { 'Content-Type': 'application/json' } }
    );
  }

  await logAuthEvent(db, 'magic_link_sent', ipHash, email);

  return new Response(
    JSON.stringify({
      ok: true,
      message: `Sign-in link sent to ${email}! Check your inbox (and spam folder). The link is valid for ${EXPIRES_MINUTES} minutes.`,
    }),
    { headers: { 'Content-Type': 'application/json' } }
  );
};
