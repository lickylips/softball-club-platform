import type { APIRoute } from 'astro';
import { clubConfig } from '../../lib/clubConfig';

export const GET: APIRoute = async ({ locals, url }) => {
  const db = locals.runtime?.env?.DB;
  if (!db) return new Response(JSON.stringify({ error: 'DB unbound' }), { status: 500 });

  const eventIdParam = url.searchParams.get('event_id');

  const eventsRes = await db
    .prepare(
      `SELECT e.id, e.slug, e.title, e.event_type, e.venue, e.start_time, e.status, t.name AS team_name,
              COALESCE(
                NULLIF(ev_v.map_url, ''),
                CASE WHEN e.is_home = 1 THEN COALESCE(NULLIF(tv.map_url, ''), t.home_venue_map_url)
                     ELSE COALESCE(NULLIF(ov.map_url, ''), opp.home_venue_map_url) END
              ) AS venue_map_url,
              COALESCE(
                NULLIF(ev_v.notes, ''),
                CASE WHEN e.is_home = 1 THEN COALESCE(NULLIF(tv.notes, ''), t.home_venue_notes)
                     ELSE COALESCE(NULLIF(ov.notes, ''), opp.home_venue_notes) END
              ) AS venue_notes
       FROM events e
       LEFT JOIN teams t ON t.id = e.team_id
       LEFT JOIN teams opp ON opp.id = e.opponent_team_id
       LEFT JOIN venues ev_v ON ev_v.id = e.venue_id
       LEFT JOIN venues tv ON tv.id = t.home_venue_id
       LEFT JOIN venues ov ON ov.id = opp.home_venue_id
       ORDER BY
         CASE WHEN e.status = 'scheduled' AND date(e.start_time) >= date('now') THEN 0 ELSE 1 END ASC,
         CASE WHEN e.status = 'scheduled' AND date(e.start_time) >= date('now') THEN e.start_time END ASC,
         e.start_time DESC
       LIMIT 30`
    )
    .all();
  const events = (eventsRes.results as Array<{ id: number }>) ?? [];
  const selectedEventId = eventIdParam ? Number(eventIdParam) : events[0]?.id ?? null;

  const playersRes = await db
    .prepare(
      'SELECT id, display_name, jersey_number, gender, ball_size FROM players WHERE is_active = 1 ORDER BY display_name ASC'
    )
    .all();

  let rsvps: unknown[] = [];
  let publishedLineup: unknown = null;

  if (selectedEventId) {
    const rsvpRes = await db
      .prepare(
        `SELECT r.player_id, p.display_name, p.gender, p.ball_size, r.status, r.note, r.updated_at
         FROM rsvps r
         JOIN players p ON p.id = r.player_id
         WHERE r.event_id = ?1
         ORDER BY p.display_name ASC`
      )
      .bind(selectedEventId)
      .all();
    rsvps = rsvpRes.results ?? [];

    const lineupRow = await db
      .prepare("SELECT * FROM lineups WHERE event_id = ?1 AND status = 'final' LIMIT 1")
      .bind(selectedEventId)
      .first<{ id: number; status: string; small_ball_count: number; big_ball_count: number }>();

    if (lineupRow) {
      const slotsRes = await db
        .prepare(
          `SELECT ls.batting_order, ls.player_id, ls.role, ls.fielding_position,
                  p.display_name, p.jersey_number, p.gender, p.ball_size
           FROM lineup_slots ls
           JOIN players p ON p.id = ls.player_id
           WHERE ls.lineup_id = ?1
           ORDER BY ls.batting_order ASC`
        )
        .bind(lineupRow.id)
        .all();
      publishedLineup = { ...lineupRow, slots: slotsRes.results ?? [] };
    }
  }

  return new Response(
    JSON.stringify({
      events,
      selectedEventId,
      players: playersRes.results ?? [],
      rsvps,
      publishedLineup,
      requireJoinCode: Boolean(clubConfig.rsvp?.requireJoinCode),
    }),
    { headers: { 'Content-Type': 'application/json' } }
  );
};

export const POST: APIRoute = async ({ locals, request }) => {
  const db = locals.runtime?.env?.DB;
  const env = locals.runtime?.env;
  if (!db) return new Response(JSON.stringify({ error: 'DB unbound' }), { status: 500 });

  const body = (await request.json()) as {
    event_id: number;
    player_id: number;
    status: 'in' | 'out' | 'maybe';
    note?: string;
    join_code?: string;
  };

  if (!body.event_id || !body.player_id || !['in', 'out', 'maybe'].includes(body.status)) {
    return new Response(JSON.stringify({ error: 'event_id, player_id, and valid status required' }), {
      status: 400,
    });
  }

  if (clubConfig.rsvp?.requireJoinCode && env?.RSVP_JOIN_CODE) {
    if ((body.join_code || '').trim() !== env.RSVP_JOIN_CODE.trim()) {
      return new Response(JSON.stringify({ error: 'Invalid club join code' }), { status: 403 });
    }
  }

  await db
    .prepare(
      `INSERT INTO rsvps (event_id, player_id, status, note, updated_at)
       VALUES (?1, ?2, ?3, ?4, datetime('now'))
       ON CONFLICT(event_id, player_id) DO UPDATE SET
         status = excluded.status,
         note = excluded.note,
         updated_at = datetime('now')`
    )
    .bind(body.event_id, body.player_id, body.status, (body.note || '').slice(0, 140))
    .run();

  return new Response(JSON.stringify({ ok: true }), {
    headers: { 'Content-Type': 'application/json' },
  });
};
