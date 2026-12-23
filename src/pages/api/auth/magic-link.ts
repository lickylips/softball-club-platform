import type { APIRoute } from 'astro';
import { randomToken, resolveUserRole, sha256Hex } from '../../../lib/auth';
import { isMagicLinkEmailConfigured, sendMagicLinkEmail } from '../../../lib/email';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EXPIRES_MINUTES = 15;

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

  const safeNext =
    body.next && body.next.startsWith('/') && !body.next.startsWith('//') ? body.next : '';

  // Basic rate limiting: max 5 magic link requests per email in 15 minutes
  const recent = await db
    .prepare(
      "SELECT COUNT(*) AS cnt FROM magic_links WHERE email = ?1 AND created_at > datetime('now', '-15 minutes')"
    )
    .bind(email)
    .first<{ cnt: number }>();

  if ((recent?.cnt ?? 0) >= 5) {
    return new Response(
      JSON.stringify({ error: 'Too many sign-in link requests. Please wait a few minutes and check your inbox.' }),
      { status: 429, headers: { 'Content-Type': 'application/json' } }
    );
  }

  const role = await resolveUserRole(db, email);
  if (role) {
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
        JSON.stringify({ error: 'Could not send sign-in email right now. Please try Google sign-in or try again later.' }),
        { status: 502, headers: { 'Content-Type': 'application/json' } }
      );
    }
  }

  // Always return a generic response so we do not leak which emails are on the roster
  return new Response(
    JSON.stringify({
      ok: true,
      message: `If ${email} is approved on the club roster, we've sent a sign-in link (valid for ${EXPIRES_MINUTES} minutes). Check your inbox and spam folder.`,
    }),
    { headers: { 'Content-Type': 'application/json' } }
  );
};
