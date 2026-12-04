import type { APIRoute } from 'astro';

export const POST: APIRoute = async ({ locals, request }) => {
  const db = locals.runtime?.env?.DB;
  if (!db) return new Response(JSON.stringify({ error: 'DB unbound' }), { status: 500 });

  const body = (await request.json()) as {
    event_id: number;
    player_id: number;
    attended: boolean;
  };

  if (!body.event_id || !body.player_id) {
    return new Response(JSON.stringify({ error: 'event_id and player_id required' }), { status: 400 });
  }

  await db
    .prepare(
      `INSERT INTO rsvps (event_id, player_id, status, note, updated_at)
       VALUES (?1, ?2, ?3, 'Captain check-in', datetime('now'))
       ON CONFLICT(event_id, player_id) DO UPDATE SET
         status = excluded.status,
         updated_at = datetime('now')`
    )
    .bind(body.event_id, body.player_id, body.attended ? 'in' : 'out')
    .run();

  return new Response(JSON.stringify({ ok: true }), {
    headers: { 'Content-Type': 'application/json' },
  });
};
