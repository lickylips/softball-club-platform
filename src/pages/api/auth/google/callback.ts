import type { APIRoute } from 'astro';
import {
  canAccessCaptain,
  createSession,
  OAUTH_STATE_COOKIE,
  resolveUserRole,
  SESSION_COOKIE_NAME,
  timingSafeEqualStrings,
} from '../../../../lib/auth';

export const GET: APIRoute = async ({ locals, url, cookies, redirect }) => {
  const env = locals.runtime?.env;
  const db = env?.DB;
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const storedRaw = cookies.get(OAUTH_STATE_COOKIE)?.value;
  cookies.delete(OAUTH_STATE_COOKIE, { path: '/' });

  if (!db || !code || !state || !storedRaw || !env?.GOOGLE_CLIENT_ID || !env?.GOOGLE_CLIENT_SECRET) {
    return redirect('/login?error=invalid_state');
  }

  let stored: { state: string; next: string };
  try {
    stored = JSON.parse(storedRaw);
  } catch {
    return redirect('/login?error=invalid_state');
  }

  if (!stored.state || !(await timingSafeEqualStrings(stored.state, state))) {
    return redirect('/login?error=invalid_state');
  }

  const appUrl = env.APP_URL || url.origin;
  const redirectUri = `${appUrl}/api/auth/google/callback`;

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    }),
  });

  if (!tokenRes.ok) {
    return redirect('/login?error=token_exchange');
  }

  const tokenData = (await tokenRes.json()) as { access_token?: string };
  if (!tokenData.access_token) {
    return redirect('/login?error=token_exchange');
  }

  const userRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
    headers: { Authorization: `Bearer ${tokenData.access_token}` },
  });
  if (!userRes.ok) {
    return redirect('/login?error=userinfo');
  }

  const userInfo = (await userRes.json()) as { email?: string; verified_email?: boolean };
  if (!userInfo.email || !userInfo.verified_email) {
    return redirect('/login?error=unverified_email');
  }

  const role = await resolveUserRole(db, userInfo.email);
  if (!role) {
    return redirect('/login?error=not_allowed');
  }

  const session = await createSession(db, userInfo.email, role);
  cookies.set(SESSION_COOKIE_NAME, session.token, {
    httpOnly: true,
    secure: url.protocol === 'https:',
    sameSite: 'lax',
    path: '/',
    expires: new Date(session.expiresAt),
  });

  const defaultNext = canAccessCaptain(role) ? '/captain' : '/rsvp';
  const safeNext =
    stored.next && stored.next.startsWith('/') && !stored.next.startsWith('//')
      ? stored.next
      : defaultNext;
  return redirect(safeNext);
};
