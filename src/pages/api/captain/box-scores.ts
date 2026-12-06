import type { APIRoute } from 'astro';

export const GET: APIRoute = async ({ locals, url }) => {
  const db = locals.runtime?.env?.DB;
  const eventId = Number(url.searchParams.get('event_id'));
  if (!db || !eventId) {
    return new Response(JSON.stringify({ error: 'event_id is required' }), { status: 400 });
  }

  const [eventRow, boxRes, lineupRow] = await Promise.all([
    db
      .prepare(
        `SELECT id, title, event_type, team_id, status, runs_for, runs_against, start_time
         FROM events WHERE id = ?1 LIMIT 1`
      )
      .bind(eventId)
      .first<{
        id: number;
        title: string;
        event_type: string;
        team_id: number | null;
        status: string;
        runs_for: number | null;
        runs_against: number | null;
        start_time: string;
      }>(),
    db.prepare('SELECT * FROM box_scores WHERE event_id = ?1 ORDER BY id ASC').bind(eventId).all(),
    db.prepare('SELECT id FROM lineups WHERE event_id = ?1 LIMIT 1').bind(eventId).first<{ id: number }>(),
  ]);

  let lineupSlots: Array<{
    batting_order: number;
    player_id: number;
    role: string;
    fielding_position: string;
    swap_position: string;
  }> = [];

  if (lineupRow) {
    const slotsRes = await db
      .prepare(
        `SELECT batting_order, player_id, role, fielding_position, swap_position
         FROM lineup_slots
         WHERE lineup_id = ?1
         ORDER BY batting_order ASC`
      )
      .bind(lineupRow.id)
      .all();
    lineupSlots = (slotsRes.results as typeof lineupSlots) ?? [];
  }

  return new Response(
    JSON.stringify({
      event: eventRow ?? null,
      rows: boxRes.results ?? [],
      lineupSlots,
    }),
    { headers: { 'Content-Type': 'application/json' } }
  );
};

export const POST: APIRoute = async ({ locals, request }) => {
  const db = locals.runtime?.env?.DB;
  if (!db) return new Response(JSON.stringify({ error: 'DB unbound' }), { status: 500 });

  const body = (await request.json()) as {
    event_id: number;
    team_id?: number | null;
    status?: string;
    runs_for?: number | null;
    runs_against?: number | null;
    update_score?: boolean;
    replace_all?: boolean;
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

  if (!body.event_id || !Array.isArray(body.rows)) {
    return new Response(JSON.stringify({ error: 'event_id and rows[] required' }), {
      status: 400,
    });
  }

  let teamId = body.team_id ? Number(body.team_id) : null;
  if (!teamId) {
    const ev = await db
      .prepare('SELECT team_id FROM events WHERE id = ?1 LIMIT 1')
      .bind(body.event_id)
      .first<{ team_id: number | null }>();
    teamId = ev?.team_id ?? null;
  }
  if (!teamId) {
    const firstClubTeam = await db
      .prepare('SELECT id FROM teams WHERE is_club_team = 1 ORDER BY id ASC LIMIT 1')
      .first<{ id: number }>();
    teamId = firstClubTeam?.id ?? null;
  }
  if (!teamId) {
    return new Response(JSON.stringify({ error: 'Could not determine team_id for this event' }), {
      status: 400,
    });
  }

  const stmts: D1PreparedStatement[] = [];

  if (body.update_score) {
    const validStatuses = new Set(['scheduled', 'completed', 'postponed', 'cancelled']);
    const nextStatus = body.status && validStatuses.has(body.status) ? body.status : 'completed';
    const runsFor = body.runs_for === null || body.runs_for === undefined || body.runs_for === ('' as unknown)
      ? null
      : Number(body.runs_for);
    const runsAgainst = body.runs_against === null || body.runs_against === undefined || body.runs_against === ('' as unknown)
      ? null
      : Number(body.runs_against);

    stmts.push(
      db
        .prepare('UPDATE events SET status = ?1, runs_for = ?2, runs_against = ?3 WHERE id = ?4')
        .bind(nextStatus, runsFor, runsAgainst, body.event_id)
    );
  }

  if (body.replace_all) {
    stmts.push(
      db
        .prepare('DELETE FROM box_scores WHERE event_id = ?1 AND team_id = ?2')
        .bind(body.event_id, teamId)
    );
  }

  // Deduplicate by player_id (keep last entry if accidentally duplicated in UI)
  const deduped = new Map<number, (typeof body.rows)[number]>();
  for (const row of body.rows) {
    if (!row.player_id) continue;
    deduped.set(Number(row.player_id), row);
  }

  for (const row of deduped.values()) {
    stmts.push(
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
          teamId,
          Number(row.player_id),
          row.started_on_bench ? 0 : 1,
          row.started_on_bench ? 1 : 0,
          (row.position || '').trim(),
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
  }

  if (stmts.length > 0) {
    await db.batch(stmts);
  }

  return new Response(
    JSON.stringify({ ok: true, saved: deduped.size, updatedScore: Boolean(body.update_score) }),
    { headers: { 'Content-Type': 'application/json' } }
  );
};
