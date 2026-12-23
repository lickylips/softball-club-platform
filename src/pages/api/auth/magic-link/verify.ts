import type { APIRoute } from 'astro';
import {
  canAccessCaptain,
  createSession,
  resolveUserRole,
  SESSION_COOKIE_NAME,
  sha256Hex,
} from '../../../../lib/auth';

export const GET: APIRoute = async ({ locals, url, cookies, redirect }) => {
  const db = locals.runtime?.env?.DB;
  const rawToken = url.searchParams.get('token')?.trim();

  if (!db || !rawToken) {
    return redirect('/login?error=invalid_magic_link');
  }

  const tokenHash = await sha256Hex(rawToken);
  const nowIso = new Date().toISOString();

  const row = await db
    .prepare(
      `SELECT id, email, next_path, expires_at, used_at
       FROM magic_links
       WHERE token_hash = ?1 AND used_at IS NULL AND expires_at > ?2
       LIMIT 1`
    )
    .bind(tokenHash, nowIso)
    .first<{
      id: number;
      email: string;
      next_path: string;
      expires_at: string;
      used_at: string | null;
    }>();

  if (!row) {
    return redirect('/login?error=invalid_magic_link');
  }

  // Mark single-use token consumed atomically
  const updateRes = await db
    .prepare('UPDATE magic_links SET used_at = ?1 WHERE id = ?2 AND used_at IS NULL')
    .bind(nowIso, row.id)
    .run();

  if (!updateRes.meta.changes) {
    return redirect('/login?error=invalid_magic_link');
  }

  const role = await resolveUserRole(db, row.email);
  if (!role) {
    return redirect('/login?error=not_allowed');
  }

  const session = await createSession(db, row.email, role);
  cookies.set(SESSION_COOKIE_NAME, session.token, {
    httpOnly: true,
    secure: url.protocol === 'https:',
    sameSite: 'lax',
    path: '/',
    expires: new Date(session.expiresAt),
  });

  const defaultNext = canAccessCaptain(role) ? '/captain' : '/rsvp';
  const safeNext =
    row.next_path && row.next_path.startsWith('/') && !row.next_path.startsWith('//')
      ? row.next_path
      : defaultNext;

  return redirect(safeNext);
};
