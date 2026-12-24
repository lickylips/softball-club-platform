import type { APIRoute } from 'astro';
import { clubConfig } from '../../lib/clubConfig';
import { canAccessCaptain, timingSafeEqualStrings } from '../../lib/auth';

export const GET: APIRoute = async ({ locals, url }) => {
  const db = locals.runtime?.env?.DB;
  if (!db) return new Response(JSON.stringify({ error: 'DB unbound' }), { status: 500 });
  if (!locals.user) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const canManageOthers = canAccessCaptain(locals.user.role);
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
       WHERE e.status = 'scheduled' AND date(e.start_time) >= date('now')
       ORDER BY e.start_time ASC
       LIMIT 30`
    )
    .all();
  const events = (eventsRes.results as Array<{ id: number }>) ?? [];
  const requestedEventId = eventIdParam ? Number(eventIdParam) : null;
  const selectedEventId =
    requestedEventId && events.some((ev) => ev.id === requestedEventId)
      ? requestedEventId
      : events[0]?.id ?? null;

  const [playersRes, clubTeamsRes] = await Promise.all([
    canManageOthers
      ? db
          .prepare(
            'SELECT id, display_name, jersey_number, gender, ball_size FROM players WHERE is_active = 1 ORDER BY display_name ASC'
          )
          .all()
      : Promise.resolve({ results: [] }),
    db.prepare('SELECT id, name FROM teams WHERE is_club_team = 1 ORDER BY name ASC').all(),
  ]);

  let rsvps: unknown[] = [];
  let publishedLineup: unknown = null;

  if (selectedEventId) {
    const rsvpRes = await db
      .prepare(
        `WITH player_teams AS (
           SELECT tr.player_id, s.year AS season_year, t.name AS team_name,
                  CASE WHEN tr.role IN ('exemption', 'visitor') THEN 0 ELSE 1000 END AS weight
           FROM team_rosters tr
           JOIN seasons s ON s.id = tr.season_id
           JOIN teams t ON t.id = tr.team_id
           WHERE t.is_club_team = 1
           UNION ALL
           SELECT bs.player_id, s.year AS season_year, t.name AS team_name, COUNT(DISTINCT bs.event_id) AS weight
           FROM box_scores bs
           JOIN events e ON e.id = bs.event_id
           JOIN seasons s ON s.id = e.season_id
           JOIN teams t ON t.id = bs.team_id
           WHERE t.is_club_team = 1
           GROUP BY bs.player_id, s.year, t.id
         ),
         ranked AS (
           SELECT player_id, team_name,
                  ROW_NUMBER() OVER (PARTITION BY player_id ORDER BY season_year DESC, weight DESC, team_name ASC) AS rn
           FROM player_teams
         )
         SELECT r.player_id, p.display_name, p.gender, p.ball_size, r.status, r.note, r.updated_at,
                rk.team_name AS team_name
         FROM rsvps r
         JOIN players p ON p.id = r.player_id
         LEFT JOIN ranked rk ON rk.player_id = p.id AND rk.rn = 1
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
          `SELECT ls.batting_order, ls.player_id, ls.role, ls.fielding_position, ls.swap_position, ls.sub_inning,
                  p.display_name, p.jersey_number, p.gender, p.ball_size, p.walkup_song_url, p.walkup_song_start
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

  let signedInPlayer: {
    id: number;
    display_name: string;
    jersey_number: string;
    gender: string;
    ball_size: string;
  } | null = null;
  if (locals.user?.email) {
    signedInPlayer = await db
      .prepare(
        `SELECT id, display_name, jersey_number, gender, ball_size
         FROM players
         WHERE is_active = 1 AND LOWER(TRIM(COALESCE(email, ''))) = ?1
         LIMIT 1`
      )
      .bind(locals.user.email.trim().toLowerCase())
      .first();
  }

  return new Response(
    JSON.stringify({
      events,
      selectedEventId,
      players: playersRes.results ?? [],
      clubTeams: clubTeamsRes.results ?? [],
      rsvps,
      publishedLineup,
      signedInPlayer,
      signedInPlayerId: signedInPlayer?.id ?? null,
      canManageOthers,
      requireJoinCode: Boolean(clubConfig.rsvp?.requireJoinCode),
    }),
    { headers: { 'Content-Type': 'application/json' } }
  );
};

export const POST: APIRoute = async ({ locals, request }) => {
  const db = locals.runtime?.env?.DB;
  const env = locals.runtime?.env;
  if (!db) return new Response(JSON.stringify({ error: 'DB unbound' }), { status: 500 });
  if (!locals.user) {
    return new Response(JSON.stringify({ error: 'Please sign in to RSVP.' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const body = (await request.json()) as {
    event_id: number;
    player_id?: number;
    status: 'in' | 'out' | 'maybe';
    note?: string;
    join_code?: string;
  };

  if (!body.event_id || !['in', 'out', 'maybe'].includes(body.status)) {
    return new Response(JSON.stringify({ error: 'event_id and valid status required' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const matchedPlayer = await db
    .prepare(
      "SELECT id FROM players WHERE is_active = 1 AND LOWER(TRIM(COALESCE(email, ''))) = ?1 LIMIT 1"
    )
    .bind(locals.user.email.trim().toLowerCase())
    .first<{ id: number }>();

  const canManageOthers = canAccessCaptain(locals.user.role);
  const targetPlayerId =
    canManageOthers && body.player_id ? Number(body.player_id) : matchedPlayer?.id ?? null;

  if (!targetPlayerId) {
    return new Response(
      JSON.stringify({
        error: 'Your account is not linked to an active player profile. Ask a club admin to link your email.',
      }),
      { status: 403, headers: { 'Content-Type': 'application/json' } }
    );
  }

  if (clubConfig.rsvp?.requireJoinCode && env?.RSVP_JOIN_CODE) {
    const provided = (body.join_code || '').trim();
    const expected = env.RSVP_JOIN_CODE.trim();
    if (!provided || !(await timingSafeEqualStrings(provided, expected))) {
      return new Response(JSON.stringify({ error: 'Invalid club join code' }), { status: 403 });
    }
  }

  const targetEvent = await db
    .prepare(
      "SELECT id FROM events WHERE id = ?1 AND status = 'scheduled' AND date(start_time) >= date('now') LIMIT 1"
    )
    .bind(body.event_id)
    .first<{ id: number }>();

  if (!targetEvent) {
    return new Response(
      JSON.stringify({ error: 'RSVPs are closed for past or completed events.' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } }
    );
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
    .bind(body.event_id, targetPlayerId, body.status, (body.note || '').slice(0, 140))
    .run();

  return new Response(JSON.stringify({ ok: true }), {
    headers: { 'Content-Type': 'application/json' },
  });
};
