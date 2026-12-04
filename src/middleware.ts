import { defineMiddleware } from 'astro:middleware';
import { getSessionUser, SESSION_COOKIE_NAME } from './lib/auth';

const PROTECTED_PREFIXES = ['/admin', '/captain', '/api/admin', '/api/captain'];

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
  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  if (isProtected && !context.locals.user) {
    if (pathname.startsWith('/api/')) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    const returnTo = encodeURIComponent(pathname + context.url.search);
    return context.redirect(`/login?next=${returnTo}`);
  }

  return next();
});
