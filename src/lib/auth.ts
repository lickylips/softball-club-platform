import { clubConfig } from './clubConfig';

export type UserRole = 'admin' | 'committee' | 'captain' | 'player';

export interface SessionUser {
  email: string;
  role: UserRole;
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

export function canAccessAdmin(role: UserRole | undefined): boolean {
  return role === 'admin' || role === 'committee';
}

export function canManageUsers(role: UserRole | undefined): boolean {
  return role === 'admin';
}

export function canAccessCaptain(role: UserRole | undefined): boolean {
  return role === 'admin' || role === 'committee' || role === 'captain';
}

export async function resolveUserRole(
  db: D1Database,
  email: string
): Promise<UserRole | null> {
  const normalized = email.trim().toLowerCase();

  // Check club.config.json bootstrap super-admins first so an admin is never locked out
  const isConfigAdmin = clubConfig.adminAllowlistEmails
    .map((e) => e.trim().toLowerCase())
    .includes(normalized);
  if (isConfigAdmin) {
    return 'admin';
  }

  // Check D1 admin_users allowlist
  const row = await db
    .prepare('SELECT role FROM admin_users WHERE LOWER(email) = ?1')
    .bind(normalized)
    .first<{ role: UserRole }>();

  if (row?.role) {
    return row.role;
  }

  // Fall back to players table: any player with a matching email can sign in with 'player' role
  const playerRow = await db
    .prepare("SELECT id FROM players WHERE LOWER(TRIM(COALESCE(email, ''))) = ?1 LIMIT 1")
    .bind(normalized)
    .first<{ id: number }>();

  return playerRow ? 'player' : null;
}

export async function createSession(
  db: D1Database,
  email: string,
  role: UserRole,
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
    .first<{ email: string; role: UserRole; expires_at: string }>();

  if (!row) return null;
  return { email: row.email, role: row.role };
}

export async function deleteSession(db: D1Database, rawToken: string | undefined): Promise<void> {
  if (!rawToken) return;
  const tokenHash = await sha256Hex(rawToken);
  await db.prepare('DELETE FROM sessions WHERE token_hash = ?1').bind(tokenHash).run();
}
