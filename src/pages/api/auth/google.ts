import type { APIRoute } from 'astro';
import { OAUTH_STATE_COOKIE, randomToken } from '../../../lib/auth';

export const GET: APIRoute = async ({ locals, url, cookies, redirect }) => {
  const env = locals.runtime?.env;
  const clientId = env?.GOOGLE_CLIENT_ID;
  if (!clientId) {
    return redirect('/login?error=provider_not_configured');
  }

  const next = url.searchParams.get('next') || '/captain';
  const state = randomToken(16);
  const appUrl = env?.APP_URL || url.origin;
  const redirectUri = `${appUrl}/api/auth/google/callback`;

  cookies.set(OAUTH_STATE_COOKIE, JSON.stringify({ state, next }), {
    httpOnly: true,
    secure: url.protocol === 'https:',
    sameSite: 'lax',
    path: '/',
    maxAge: 600,
  });

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
  });

  return redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
};
