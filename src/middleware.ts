import { defineMiddleware } from 'astro:middleware';
import {
  canAccessAdmin,
  canAccessCaptain,
  canManageUsers,
  getSessionUser,
  SESSION_COOKIE_NAME,
} from './lib/auth';

function matchesPrefix(pathname: string, prefixes: string[]): boolean {
  return prefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

function withSecurityHeaders(res: Response): Response {
  const headers = new Headers(res.headers);
  if (!headers.has('x-content-type-options')) {
    headers.set('x-content-type-options', 'nosniff');
  }
  if (!headers.has('referrer-policy')) {
    headers.set('referrer-policy', 'strict-origin-when-cross-origin');
  }
  if (!headers.has('x-frame-options')) {
    headers.set('x-frame-options', 'SAMEORIGIN');
  }
  return new Response(res.body, {
    status: res.status,
    statusText: res.statusText,
    headers,
  });
}

export const onRequest = defineMiddleware(async (context, next) => {
  const env = context.locals.runtime?.env;
  const db = env?.DB;
  const sessionToken = context.cookies.get(SESSION_COOKIE_NAME)?.value;

  if (db && sessionToken) {
    try {
      context.locals.user = await getSessionUser(db, sessionToken);
    } catch {
      context.locals.user = null;
    }
  } else {
    context.locals.user = null;
  }

  const pathname = context.url.pathname;
  const method = context.request.method.toUpperCase();
  const isMutating = method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS';
  const isUsersApi = matchesPrefix(pathname, ['/api/admin/users']);
  const isAdminArea = matchesPrefix(pathname, ['/admin', '/api/admin']);
  const isCaptainArea = matchesPrefix(pathname, ['/captain', '/api/captain']);
  const isScorekeeperArea = matchesPrefix(pathname, ['/scorekeeper', '/api/scorekeeper']);
  const isRsvpArea = matchesPrefix(pathname, ['/rsvp', '/api/rsvp']);
  const isProfileArea = matchesPrefix(pathname, ['/profile', '/api/profile']);
  const isHelpArea = matchesPrefix(pathname, ['/help']);
  const isLogoutApi = pathname === '/api/auth/logout';

  // Enforce Origin check on mutating authenticated API requests (CSRF defense-in-depth)
  if (isMutating && (isUsersApi || isAdminArea || isCaptainArea || isScorekeeperArea || isRsvpArea || isProfileArea || isLogoutApi)) {
    const originHeader = context.request.headers.get('origin');
    if (originHeader) {
      const allowedOrigins = new Set<string>([context.url.origin]);
      if (env?.APP_URL) {
        try {
          allowedOrigins.add(new URL(env.APP_URL).origin);
        } catch {
          // ignore invalid APP_URL
        }
      }
      if (!allowedOrigins.has(originHeader)) {
        return withSecurityHeaders(
          new Response(JSON.stringify({ error: 'Forbidden: Cross-origin request rejected' }), {
            status: 403,
            headers: { 'Content-Type': 'application/json' },
          })
        );
      }
    }
  }

  if (!isUsersApi && !isAdminArea && !isCaptainArea && !isScorekeeperArea && !isRsvpArea && !isProfileArea && !isHelpArea) {
    return withSecurityHeaders(await next());
  }

  const user = context.locals.user;
  if (!user) {
    if (pathname.startsWith('/api/')) {
      return withSecurityHeaders(
        new Response(JSON.stringify({ error: 'Unauthorized' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        })
      );
    }
    const returnTo = encodeURIComponent(pathname + context.url.search);
    return context.redirect(`/login?next=${returnTo}`);
  }

  if (isUsersApi && !canManageUsers(user.role)) {
    return withSecurityHeaders(
      new Response(JSON.stringify({ error: 'Forbidden: Admin role required' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      })
    );
  }

  if (isAdminArea && !canAccessAdmin(user.role)) {
    if (pathname.startsWith('/api/')) {
      return withSecurityHeaders(
        new Response(JSON.stringify({ error: 'Forbidden: Admin or Committee role required' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        })
      );
    }
    return context.redirect(canAccessCaptain(user.role) ? '/captain' : '/rsvp');
  }

  if (isCaptainArea && !canAccessCaptain(user.role)) {
    if (pathname.startsWith('/api/')) {
      return withSecurityHeaders(
        new Response(JSON.stringify({ error: 'Forbidden: Captain role required' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        })
      );
    }
    return context.redirect('/rsvp');
  }

  return withSecurityHeaders(await next());
});
