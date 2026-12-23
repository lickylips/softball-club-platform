import type { APIRoute } from 'astro';

const VALID_ROLES = new Set(['player', 'captain', 'co_captain', 'coach', 'exemption', 'visitor']);

export const GET: APIRoute = async ({ locals }) => {
  const db = locals.runtime?.env?.DB;
  if (!db) return new Response(JSON.stringify({ error: 'DB unbound' }), { status: 500 });

  const res = await db
    .prepare(
      `SELECT tr.season_id, s.year AS season_year, tr.team_id, t.name AS team_name,
              tr.player_id, p.display_name AS player_name, tr.role
       FROM team_rosters tr
       JOIN seasons s ON s.id = tr.season_id
       JOIN teams t ON t.id = tr.team_id
       JOIN players p ON p.id = tr.player_id
       ORDER BY s.year DESC, t.name ASC, p.display_name ASC`
    )
    .all();

  return new Response(JSON.stringify({ rosters: res.results ?? [] }), {
    headers: { 'Content-Type': 'application/json' },
  });
};

export const POST: APIRoute = async ({ locals, request }) => {
  const db = locals.runtime?.env?.DB;
  if (!db) return new Response(JSON.stringify({ error: 'DB unbound' }), { status: 500 });

  const body = (await request.json()) as {
    season_id: number;
    team_id: number;
    player_id: number;
    role: string;
  };

  if (!body.season_id || !body.team_id || !body.player_id || !VALID_ROLES.has(body.role)) {
    return new Response(JSON.stringify({ error: 'season_id, team_id, player_id, and valid role are required' }), {
      status: 400,
    });
  }

  await db
    .prepare(
      `INSERT INTO team_rosters (season_id, team_id, player_id, role)
       VALUES (?1, ?2, ?3, ?4)
       ON CONFLICT(season_id, team_id, player_id) DO UPDATE SET role = excluded.role`
    )
    .bind(body.season_id, body.team_id, body.player_id, body.role)
    .run();

  return new Response(JSON.stringify({ ok: true }), {
    headers: { 'Content-Type': 'application/json' },
  });
};

export const DELETE: APIRoute = async ({ locals, request }) => {
  const db = locals.runtime?.env?.DB;
  if (!db) return new Response(JSON.stringify({ error: 'DB unbound' }), { status: 500 });

  const body = (await request.json()) as {
    season_id: number;
    team_id: number;
    player_id: number;
  };

  if (!body.season_id || !body.team_id || !body.player_id) {
    return new Response(JSON.stringify({ error: 'season_id, team_id, and player_id are required' }), {
      status: 400,
    });
  }

  await db
    .prepare('DELETE FROM team_rosters WHERE season_id = ?1 AND team_id = ?2 AND player_id = ?3')
    .bind(body.season_id, body.team_id, body.player_id)
    .run();

  return new Response(JSON.stringify({ ok: true }), {
    headers: { 'Content-Type': 'application/json' },
  });
};
