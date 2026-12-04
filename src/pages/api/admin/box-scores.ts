import type { APIRoute } from 'astro';

export const GET: APIRoute = async ({ locals, url }) => {
  const db = locals.runtime?.env?.DB;
  const eventId = Number(url.searchParams.get('event_id'));
  if (!db || !eventId) {
    return new Response(JSON.stringify({ error: 'event_id is required' }), { status: 400 });
  }
  const res = await db
    .prepare('SELECT * FROM box_scores WHERE event_id = ?1 ORDER BY id ASC')
    .bind(eventId)
    .all();
  return new Response(JSON.stringify({ rows: res.results ?? [] }), {
    headers: { 'Content-Type': 'application/json' },
  });
};

export const POST: APIRoute = async ({ locals, request }) => {
  const db = locals.runtime?.env?.DB;
  if (!db) return new Response(JSON.stringify({ error: 'DB unbound' }), { status: 500 });

  const body = (await request.json()) as {
    event_id: number;
    team_id: number;
    rows: Array<{
      player_id: number;
      position?: string;
      started_on_bench?: number;
      ab?: number;
      r?: number;
      h?: number;
      rbi?: number;
      hr?: number;
      bb?: number;
      k?: number;
      ip?: number;
      p_k?: number;
      p_bb?: number;
    }>;
  };

  if (!body.event_id || !body.team_id || !Array.isArray(body.rows)) {
    return new Response(JSON.stringify({ error: 'event_id, team_id, and rows[] required' }), {
      status: 400,
    });
  }

  const stmts = body.rows.map((row) =>
    db
      .prepare(
        `INSERT INTO box_scores (
           event_id, team_id, player_id, is_starter, started_on_bench, position,
           ab, r, h, rbi, hr, bb, k, ip, p_k, p_bb
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16)
         ON CONFLICT(event_id, team_id, player_id) DO UPDATE SET
           is_starter = excluded.is_starter,
           started_on_bench = excluded.started_on_bench,
           position = excluded.position,
           ab = excluded.ab,
           r = excluded.r,
           h = excluded.h,
           rbi = excluded.rbi,
           hr = excluded.hr,
           bb = excluded.bb,
           k = excluded.k,
           ip = excluded.ip,
           p_k = excluded.p_k,
           p_bb = excluded.p_bb`
      )
      .bind(
        body.event_id,
        body.team_id,
        row.player_id,
        row.started_on_bench ? 0 : 1,
        row.started_on_bench ? 1 : 0,
        row.position || '',
        Number(row.ab || 0),
        Number(row.r || 0),
        Number(row.h || 0),
        Number(row.rbi || 0),
        Number(row.hr || 0),
        Number(row.bb || 0),
        Number(row.k || 0),
        Number(row.ip || 0),
        Number(row.p_k || 0),
        Number(row.p_bb || 0)
      )
  );

  if (stmts.length > 0) {
    await db.batch(stmts);
  }

  return new Response(JSON.stringify({ ok: true, saved: stmts.length }), {
    headers: { 'Content-Type': 'application/json' },
  });
};
