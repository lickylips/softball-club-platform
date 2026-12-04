import type { APIRoute } from 'astro';
import { clubConfig } from '../../../lib/clubConfig';
import type { UserRole } from '../../../lib/auth';

const VALID_ROLES: UserRole[] = ['admin', 'committee', 'captain', 'player'];

export const GET: APIRoute = async ({ locals }) => {
  const db = locals.runtime?.env?.DB;
  if (!db) return new Response(JSON.stringify({ error: 'DB unbound' }), { status: 500 });

  const res = await db
    .prepare('SELECT email, name, role, created_at FROM admin_users ORDER BY role ASC, email ASC')
    .all();

  return new Response(
    JSON.stringify({
      configAdmins: clubConfig.adminAllowlistEmails,
      users: res.results ?? [],
    }),
    { headers: { 'Content-Type': 'application/json' } }
  );
};

export const POST: APIRoute = async ({ locals, request }) => {
  const db = locals.runtime?.env?.DB;
  if (!db) return new Response(JSON.stringify({ error: 'DB unbound' }), { status: 500 });

  const body = (await request.json()) as {
    email: string;
    name?: string;
    role: UserRole;
  };

  const email = (body.email || '').trim().toLowerCase();
  if (!email || !email.includes('@') || !VALID_ROLES.includes(body.role)) {
    return new Response(JSON.stringify({ error: 'Valid email and role (admin, committee, captain, player) required' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  await db
    .prepare(
      `INSERT INTO admin_users (email, name, role, created_at)
       VALUES (?1, ?2, ?3, datetime('now'))
       ON CONFLICT(email) DO UPDATE SET
         name = excluded.name,
         role = excluded.role`
    )
    .bind(email, (body.name || '').trim(), body.role)
    .run();

  // Refresh any active sessions for this user to reflect their updated role
  await db
    .prepare('UPDATE sessions SET role = ?1 WHERE LOWER(email) = ?2')
    .bind(body.role, email)
    .run();

  return new Response(JSON.stringify({ ok: true, email, role: body.role }), {
    status: 201,
    headers: { 'Content-Type': 'application/json' },
  });
};

export const DELETE: APIRoute = async ({ locals, request }) => {
  const db = locals.runtime?.env?.DB;
  if (!db) return new Response(JSON.stringify({ error: 'DB unbound' }), { status: 500 });

  const body = (await request.json()) as { email: string };
  const email = (body.email || '').trim().toLowerCase();
  if (!email) {
    return new Response(JSON.stringify({ error: 'email required' }), { status: 400 });
  }

  await db.batch([
    db.prepare('DELETE FROM admin_users WHERE LOWER(email) = ?1').bind(email),
    db.prepare('DELETE FROM sessions WHERE LOWER(email) = ?1').bind(email),
  ]);

  return new Response(JSON.stringify({ ok: true }), {
    headers: { 'Content-Type': 'application/json' },
  });
};
