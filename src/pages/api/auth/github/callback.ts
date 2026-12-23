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

  if (!db || !code || !state || !storedRaw || !env?.GITHUB_CLIENT_ID || !env?.GITHUB_CLIENT_SECRET) {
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

  const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      client_id: env.GITHUB_CLIENT_ID,
      client_secret: env.GITHUB_CLIENT_SECRET,
      code,
    }),
  });

  if (!tokenRes.ok) {
    return redirect('/login?error=token_exchange');
  }

  const tokenData = (await tokenRes.json()) as { access_token?: string };
  if (!tokenData.access_token) {
    return redirect('/login?error=token_exchange');
  }

  const emailRes = await fetch('https://api.github.com/user/emails', {
    headers: {
      Authorization: `Bearer ${tokenData.access_token}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'softball-club-platform',
    },
  });
  if (!emailRes.ok) {
    return redirect('/login?error=userinfo');
  }

  const emails = (await emailRes.json()) as Array<{
    email: string;
    primary: boolean;
    verified: boolean;
  }>;
  const primary = emails.find((e) => e.primary && e.verified) || emails.find((e) => e.verified);
  if (!primary?.email) {
    return redirect('/login?error=unverified_email');
  }

  const role = await resolveUserRole(db, primary.email);
  if (!role) {
    return redirect('/login?error=not_allowed');
  }

  const session = await createSession(db, primary.email, role);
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
