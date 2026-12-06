import type { APIRoute } from 'astro';

export const POST: APIRoute = async ({ locals, request }) => {
  const db = locals.runtime?.env?.DB;
  if (!db) return new Response(JSON.stringify({ error: 'DB unbound' }), { status: 500 });

  const body = (await request.json()) as {
    event_id: number;
    status: 'draft' | 'final';
    small_ball_count: number;
    big_ball_count: number;
    slots: Array<{
      batting_order: number;
      player_id: number;
      role: 'starter' | 'eh' | 'bench';
      fielding_position: string;
      swap_position?: string;
      sub_inning?: number | null;
    }>;
  };

  if (!body.event_id || !Array.isArray(body.slots)) {
    return new Response(JSON.stringify({ error: 'event_id and slots[] are required' }), { status: 400 });
  }

  const updatedBy = locals.user?.email || 'captain';

  await db
    .prepare(
      `INSERT INTO lineups (event_id, status, small_ball_count, big_ball_count, updated_by, updated_at)
       VALUES (?1, ?2, ?3, ?4, ?5, datetime('now'))
       ON CONFLICT(event_id) DO UPDATE SET
         status = excluded.status,
         small_ball_count = excluded.small_ball_count,
         big_ball_count = excluded.big_ball_count,
         updated_by = excluded.updated_by,
         updated_at = datetime('now')`
    )
    .bind(
      body.event_id,
      body.status === 'final' ? 'final' : 'draft',
      Number(body.small_ball_count || 0),
      Number(body.big_ball_count || 0),
      updatedBy
    )
    .run();

  const lineupRow = await db
    .prepare('SELECT id FROM lineups WHERE event_id = ?1')
    .bind(body.event_id)
    .first<{ id: number }>();

  if (!lineupRow) {
    return new Response(JSON.stringify({ error: 'Failed to persist lineup' }), { status: 500 });
  }

  const stmts = [
    db.prepare('DELETE FROM lineup_slots WHERE lineup_id = ?1').bind(lineupRow.id),
    ...body.slots.map((slot, idx) =>
      db
        .prepare(
          `INSERT INTO lineup_slots (lineup_id, batting_order, player_id, role, fielding_position, swap_position, sub_inning)
           VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)`
        )
        .bind(
          lineupRow.id,
          slot.batting_order || idx + 1,
          slot.player_id,
          slot.role || 'starter',
          slot.fielding_position || '',
          slot.swap_position || '',
          slot.sub_inning ? Number(slot.sub_inning) : null
        )
    ),
  ];

  await db.batch(stmts);

  return new Response(JSON.stringify({ ok: true, lineup_id: lineupRow.id, status: body.status }), {
    headers: { 'Content-Type': 'application/json' },
  });
};
