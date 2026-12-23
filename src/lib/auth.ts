import { clubConfig } from './clubConfig';

export type UserRole = 'admin' | 'committee' | 'captain' | 'co_captain' | 'player';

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

export async function timingSafeEqualStrings(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder();
  const [ha, hb] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(a)),
    crypto.subtle.digest('SHA-256', enc.encode(b)),
  ]);
  const subtle = crypto.subtle as SubtleCrypto & {
    timingSafeEqual?: (x: ArrayBuffer, y: ArrayBuffer) => boolean;
  };
  if (typeof subtle.timingSafeEqual === 'function') {
    return subtle.timingSafeEqual(ha, hb);
  }
  const va = new Uint8Array(ha);
  const vb = new Uint8Array(hb);
  let diff = 0;
  for (let i = 0; i < va.length; i++) {
    diff |= va[i] ^ vb[i];
  }
  return diff === 0;
}

export function canAccessAdmin(role: UserRole | undefined): boolean {
  return role === 'admin' || role === 'committee';
}

export function canManageUsers(role: UserRole | undefined): boolean {
  return role === 'admin';
}

export function canAccessCaptain(role: UserRole | undefined): boolean {
  return role === 'admin' || role === 'committee' || role === 'captain' || role === 'co_captain';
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

  // Check D1 admin_users allowlist (external / non-player accounts)
  const adminRow = await db
    .prepare('SELECT role FROM admin_users WHERE LOWER(email) = ?1')
    .bind(normalized)
    .first<{ role: UserRole }>();

  // Check players roster access & committee role (only active players)
  const playerRow = await db
    .prepare(
      `SELECT is_admin, is_captain, is_co_captain, is_player_access, committee_position
       FROM players
       WHERE is_active = 1 AND LOWER(TRIM(COALESCE(email, ''))) = ?1
       LIMIT 1`
    )
    .bind(normalized)
    .first<{
      is_admin: number;
      is_captain: number;
      is_co_captain: number;
      is_player_access: number;
      committee_position: string;
    }>();

  const rank: Record<UserRole, number> = {
    player: 1,
    co_captain: 2,
    captain: 3,
    committee: 4,
    admin: 5,
  };

  let bestRole: UserRole | null = adminRow?.role ?? null;
  const consider = (r: UserRole) => {
    if (!bestRole || rank[r] > rank[bestRole]) bestRole = r;
  };

  if (playerRow) {
    if (playerRow.is_admin === 1) consider('admin');
    else if ((playerRow.committee_position || '').trim() !== '') consider('committee');
    else if (playerRow.is_captain === 1) consider('captain');
    else if (playerRow.is_co_captain === 1) consider('co_captain');
    else if (playerRow.is_player_access === 1) consider('player');
  }

  return bestRole;
}

export async function createSession(
  db: D1Database,
  email: string,
  role: UserRole,
  ttlDays = 90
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
  const nowIso = new Date().toISOString();
  const row = await db
    .prepare('SELECT email, role, expires_at FROM sessions WHERE token_hash = ?1 AND expires_at > ?2')
    .bind(tokenHash, nowIso)
    .first<{ email: string; role: UserRole; expires_at: string }>();

  if (!row) return null;
  return { email: row.email, role: row.role };
}

export async function deleteSession(db: D1Database, rawToken: string | undefined): Promise<void> {
  if (!rawToken) return;
  const tokenHash = await sha256Hex(rawToken);
  await db.prepare('DELETE FROM sessions WHERE token_hash = ?1').bind(tokenHash).run();
}
