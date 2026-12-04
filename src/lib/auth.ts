import { clubConfig } from './clubConfig';

export interface SessionUser {
  email: string;
  role: 'admin' | 'captain';
}

export const SESSION_COOKIE_NAME = 'scp_session';
export const OAUTH_STATE_COOKIE = 'scp_oauth_state';

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return toHex(digest);
}

export function randomToken(bytes = 32): string {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return toHex(arr);
}

export async function resolveUserRole(
  db: D1Database,
  email: string
): Promise<'admin' | 'captain' | null> {
  const normalized = email.trim().toLowerCase();

  // Check D1 admin_users table first
  const row = await db
    .prepare('SELECT role FROM admin_users WHERE LOWER(email) = ?1')
    .bind(normalized)
    .first<{ role: 'admin' | 'captain' }>();

  if (row?.role) {
    return row.role;
  }

  // Fallback to club.config.json allowlist
  const allowlisted = clubConfig.adminAllowlistEmails
    .map((e) => e.trim().toLowerCase())
    .includes(normalized);

  return allowlisted ? 'admin' : null;
}

export async function createSession(
  db: D1Database,
  email: string,
  role: 'admin' | 'captain',
  ttlDays = 14
): Promise<{ token: string; expiresAt: string }> {
  const token = randomToken(32);
  const tokenHash = await sha256Hex(token);
  const expiresAt = new Date(Date.now() + ttlDays * 86400 * 1000).toISOString();

  await db
    .prepare('INSERT INTO sessions (token_hash, email, role, expires_at) VALUES (?1, ?2, ?3, ?4)')
    .bind(tokenHash, email.toLowerCase(), role, expiresAt)
    .run();

  return { token, expiresAt };
}

export async function getSessionUser(
  db: D1Database,
  rawToken: string | undefined
): Promise<SessionUser | null> {
  if (!rawToken) return null;
  const tokenHash = await sha256Hex(rawToken);
  const row = await db
    .prepare(
      "SELECT email, role, expires_at FROM sessions WHERE token_hash = ?1 AND expires_at > datetime('now')"
    )
    .bind(tokenHash)
    .first<{ email: string; role: 'admin' | 'captain'; expires_at: string }>();

  if (!row) return null;
  return { email: row.email, role: row.role };
}

export async function deleteSession(db: D1Database, rawToken: string | undefined): Promise<void> {
  if (!rawToken) return;
  const tokenHash = await sha256Hex(rawToken);
  await db.prepare('DELETE FROM sessions WHERE token_hash = ?1').bind(tokenHash).run();
}
