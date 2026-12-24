import type { APIRoute } from 'astro';

export const GET: APIRoute = async ({ locals, url }) => {
  const db = locals.runtime?.env?.DB;
  if (!db) return new Response(JSON.stringify({ error: 'DB unbound' }), { status: 500 });

  const eventIdParam = url.searchParams.get('event_id');

  const [eventsRes, playersRes, statsRes, trainingRes, venuesRes, seasonsRes] = await Promise.all([
    db
      .prepare(
        `SELECT e.id, e.slug, e.title, e.event_type, e.venue, e.start_time, e.status, e.is_home,
                e.team_id, t.name AS team_name, opp.name AS opponent_name
         FROM events e
         LEFT JOIN teams t ON t.id = e.team_id
         LEFT JOIN teams opp ON opp.id = e.opponent_team_id
         ORDER BY
           CASE WHEN e.status = 'scheduled' AND date(e.start_time) >= date('now') THEN 0 ELSE 1 END ASC,
           CASE WHEN e.status = 'scheduled' AND date(e.start_time) >= date('now') THEN e.start_time END ASC,
           e.start_time DESC
         LIMIT 80`
      )
      .all(),
    db
      .prepare(
        `SELECT id, display_name, first_name, last_name, jersey_number, gender, ball_size, preferred_positions,
                email, phone, nok_name, nok_relationship, nok_phone, medical_notes, is_captain, is_co_captain,
                walkup_song_url, walkup_song_start
         FROM players
         WHERE is_active = 1
         ORDER BY display_name ASC`
      )
      .all(),
    db
      .prepare(
        `SELECT player_id, SUM(games_played) AS games, SUM(bench_starts) AS bench_starts,
                CASE WHEN SUM(ab) > 0 THEN ROUND(CAST(SUM(h) AS REAL) / SUM(ab), 3) ELSE 0.0 END AS avg,
                CASE WHEN (SUM(ab) + SUM(bb)) > 0 THEN ROUND(CAST(SUM(h) + SUM(bb) AS REAL) / (SUM(ab) + SUM(bb)), 3) ELSE 0.0 END AS obp
         FROM v_player_season_stats
         GROUP BY player_id`
      )
      .all(),
    db
      .prepare(
        `SELECT player_id, display_name, SUM(sessions_attended) AS sessions_attended
         FROM v_training_attendance
         GROUP BY player_id, display_name
         ORDER BY sessions_attended DESC, display_name ASC`
      )
      .all(),
    db.prepare('SELECT id, name FROM venues ORDER BY name ASC').all(),
    db.prepare('SELECT id, year, name FROM seasons ORDER BY year DESC').all(),
  ]);

  const events = (eventsRes.results as Array<{ id: number; event_type: string }>) ?? [];
  const defaultMatchEvent = events.find((e) => e.event_type !== 'training') ?? events[0];
  const selectedEventId = eventIdParam ? Number(eventIdParam) : defaultMatchEvent?.id ?? null;

  const statsMap = new Map<number, { games: number; bench_starts: number; avg: number; obp: number }>();
  for (const s of (statsRes.results as Array<{ player_id: number; games: number; bench_starts: number; avg: number; obp: number }>) ?? []) {
    statsMap.set(s.player_id, s);
  }

  const players = ((playersRes.results as Array<{ id: number; display_name: string; jersey_number: string; gender: '' | 'M' | 'F'; ball_size: '' | '11' | '12'; preferred_positions: string }>) ?? []).map((p) => {
    const st = statsMap.get(p.id);
    return {
      ...p,
      games: st?.games ?? 0,
      bench_starts: st?.bench_starts ?? 0,
      avg: st?.avg ?? 0,
      obp: st?.obp ?? 0,
    };
  });

  let rsvps: unknown[] = [];
  let savedLineup: unknown = null;

  if (selectedEventId) {
    const rsvpRes = await db
      .prepare('SELECT player_id, status, note FROM rsvps WHERE event_id = ?1')
      .bind(selectedEventId)
      .all();
    rsvps = rsvpRes.results ?? [];

    const lineupRow = await db
      .prepare('SELECT * FROM lineups WHERE event_id = ?1 LIMIT 1')
      .bind(selectedEventId)
      .first<{ id: number; status: string; small_ball_count: number; big_ball_count: number }>();

    if (lineupRow) {
      const slotsRes = await db
        .prepare('SELECT batting_order, player_id, role, fielding_position, swap_position, sub_inning FROM lineup_slots WHERE lineup_id = ?1 ORDER BY batting_order ASC')
        .bind(lineupRow.id)
        .all();
      savedLineup = { ...lineupRow, slots: slotsRes.results ?? [] };
    }
  }

  return new Response(
    JSON.stringify({
      events,
      selectedEventId,
      players,
      rsvps,
      savedLineup,
      trainingLeaderboard: trainingRes.results ?? [],
      venues: venuesRes.results ?? [],
      seasons: seasonsRes.results ?? [],
    }),
    { headers: { 'Content-Type': 'application/json' } }
  );
};
