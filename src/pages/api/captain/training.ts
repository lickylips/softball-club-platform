import type { APIRoute } from 'astro';

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export const POST: APIRoute = async ({ locals, request }) => {
  const db = locals.runtime?.env?.DB;
  if (!db) return new Response(JSON.stringify({ error: 'DB unbound' }), { status: 500 });

  const body = (await request.json()) as {
    action?: 'create_session' | 'check_in';
    title?: string;
    start_time?: string;
    venue_id?: number | null;
    venue?: string;
    season_id?: number | null;
    event_id?: number;
    player_id?: number;
    attended?: boolean;
  };

  if (body.action === 'create_session') {
    if (!body.start_time) {
      return new Response(JSON.stringify({ error: 'start_time is required' }), { status: 400 });
    }
    const title = (body.title || 'Club Training').trim();
    const venueId = body.venue_id ? Number(body.venue_id) : null;
    let venue = (body.venue || '').trim();
    if (venueId) {
      const vRow = await db.prepare('SELECT name FROM venues WHERE id = ?1').bind(venueId).first<{ name: string }>();
      if (vRow?.name) venue = vRow.name;
    }
    let seasonId = body.season_id ? Number(body.season_id) : null;
    if (!seasonId) {
      const yr = Number(body.start_time.slice(0, 4));
      const sRow = await db
        .prepare('SELECT id FROM seasons WHERE year = ?1 ORDER BY id DESC LIMIT 1')
        .bind(yr)
        .first<{ id: number }>();
      if (sRow) seasonId = sRow.id;
      else {
        const latest = await db.prepare('SELECT id FROM seasons ORDER BY year DESC LIMIT 1').first<{ id: number }>();
        seasonId = latest?.id ?? null;
      }
    }

    const baseSlug = `${body.start_time.slice(0, 10)}-${slugify(title)}`;
    const slug = `${baseSlug}-${Date.now().toString(36).slice(-4)}`;
    const res = await db
      .prepare(
        `INSERT INTO events (slug, season_id, event_type, title, is_home, venue, venue_id, start_time, status)
         VALUES (?1, ?2, 'training', ?3, 1, ?4, ?5, ?6, 'scheduled')`
      )
      .bind(slug, seasonId, title, venue, venueId, body.start_time)
      .run();

    return new Response(
      JSON.stringify({ ok: true, id: res.meta.last_row_id, slug, title, venue }),
      { status: 201, headers: { 'Content-Type': 'application/json' } }
    );
  }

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
