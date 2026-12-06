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

export const onRequest = defineMiddleware(async (context, next) => {
  const db = context.locals.runtime?.env?.DB;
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
  const isUsersApi = matchesPrefix(pathname, ['/api/admin/users']);
  const isAdminArea = matchesPrefix(pathname, ['/admin', '/api/admin']);
  const isCaptainArea = matchesPrefix(pathname, ['/captain', '/api/captain']);
  const isScorekeeperArea = matchesPrefix(pathname, ['/scorekeeper', '/api/scorekeeper']);

  if (!isUsersApi && !isAdminArea && !isCaptainArea && !isScorekeeperArea) {
    return next();
  }

  const user = context.locals.user;
  if (!user) {
    if (pathname.startsWith('/api/')) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    const returnTo = encodeURIComponent(pathname + context.url.search);
    return context.redirect(`/login?next=${returnTo}`);
  }

  if (isUsersApi && !canManageUsers(user.role)) {
    return new Response(JSON.stringify({ error: 'Forbidden: Admin role required' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if (isAdminArea && !canAccessAdmin(user.role)) {
    if (pathname.startsWith('/api/')) {
      return new Response(JSON.stringify({ error: 'Forbidden: Admin or Committee role required' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return context.redirect(canAccessCaptain(user.role) ? '/captain' : '/rsvp');
  }

  if (isCaptainArea && !canAccessCaptain(user.role)) {
    if (pathname.startsWith('/api/')) {
      return new Response(JSON.stringify({ error: 'Forbidden: Captain role required' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return context.redirect('/rsvp');
  }

  return next();
});
