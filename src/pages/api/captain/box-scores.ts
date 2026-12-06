import type { APIRoute } from 'astro';

export const GET: APIRoute = async ({ locals, url }) => {
  const db = locals.runtime?.env?.DB;
  const eventId = Number(url.searchParams.get('event_id'));
  if (!db || !eventId) {
    return new Response(JSON.stringify({ error: 'event_id is required' }), { status: 400 });
  }

  const [eventRow, boxRes, lineupRow, oppTotals] = await Promise.all([
    db
      .prepare(
        `SELECT e.id, e.title, e.event_type, e.team_id, e.status, e.runs_for, e.runs_against, e.start_time,
                opp.name AS opponent_name
         FROM events e
         LEFT JOIN teams opp ON opp.id = e.opponent_team_id
         WHERE e.id = ?1 LIMIT 1`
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
        opponent_name: string | null;
      }>(),
    db.prepare('SELECT * FROM box_scores WHERE event_id = ?1 ORDER BY id ASC').bind(eventId).all(),
    db.prepare('SELECT id FROM lineups WHERE event_id = ?1 LIMIT 1').bind(eventId).first<{ id: number }>(),
    db.prepare('SELECT * FROM opponent_box_scores WHERE event_id = ?1 LIMIT 1').bind(eventId).first(),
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
        `SELECT batting_order, player_id, role, fielding_position, swap_position, sub_inning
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
      opponentTotals: oppTotals ?? null,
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
    opponent_totals?: {
      ab?: number;
      r?: number;
      h?: number;
      singles?: number;
      doubles?: number;
      triples?: number;
      hr?: number;
      rbi?: number;
      bb?: number;
      k?: number;
    } | null;
    rows: Array<{
      player_id: number;
      position?: string;
      started_on_bench?: number;
      ab?: number;
      r?: number;
      h?: number;
      singles?: number;
      doubles?: number;
      triples?: number;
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
    const runsFor =
      body.runs_for === null || body.runs_for === undefined || body.runs_for === ('' as unknown)
        ? null
        : Number(body.runs_for);
    const runsAgainst =
      body.runs_against === null || body.runs_against === undefined || body.runs_against === ('' as unknown)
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
             ab, r, h, singles, doubles, triples, rbi, hr, bb, k, ip, p_k, p_bb
           ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19)
           ON CONFLICT(event_id, team_id, player_id) DO UPDATE SET
             is_starter = excluded.is_starter,
             started_on_bench = excluded.started_on_bench,
             position = excluded.position,
             ab = excluded.ab,
             r = excluded.r,
             h = excluded.h,
             singles = excluded.singles,
             doubles = excluded.doubles,
             triples = excluded.triples,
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
          Number(row.singles || 0),
          Number(row.doubles || 0),
          Number(row.triples || 0),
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

  if (body.opponent_totals) {
    const opp = body.opponent_totals;
    const hasAnyOppStat =
      Number(opp.ab || 0) > 0 ||
      Number(opp.r || 0) > 0 ||
      Number(opp.h || 0) > 0 ||
      Number(opp.singles || 0) > 0 ||
      Number(opp.doubles || 0) > 0 ||
      Number(opp.triples || 0) > 0 ||
      Number(opp.hr || 0) > 0 ||
      Number(opp.rbi || 0) > 0 ||
      Number(opp.bb || 0) > 0 ||
      Number(opp.k || 0) > 0;

    if (hasAnyOppStat) {
      stmts.push(
        db
          .prepare(
            `INSERT INTO opponent_box_scores (
               event_id, ab, r, h, singles, doubles, triples, hr, rbi, bb, k, updated_at
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, datetime('now'))
             ON CONFLICT(event_id) DO UPDATE SET
               ab = excluded.ab,
               r = excluded.r,
               h = excluded.h,
               singles = excluded.singles,
               doubles = excluded.doubles,
               triples = excluded.triples,
               hr = excluded.hr,
               rbi = excluded.rbi,
               bb = excluded.bb,
               k = excluded.k,
               updated_at = datetime('now')`
          )
          .bind(
            body.event_id,
            Number(opp.ab || 0),
            Number(opp.r || 0),
            Number(opp.h || 0),
            Number(opp.singles || 0),
            Number(opp.doubles || 0),
            Number(opp.triples || 0),
            Number(opp.hr || 0),
            Number(opp.rbi || 0),
            Number(opp.bb || 0),
            Number(opp.k || 0)
          )
      );
    } else if (body.replace_all) {
      stmts.push(db.prepare('DELETE FROM opponent_box_scores WHERE event_id = ?1').bind(body.event_id));
    }
  }

  if (stmts.length > 0) {
    await db.batch(stmts);
  }

  return new Response(
    JSON.stringify({ ok: true, saved: deduped.size, updatedScore: Boolean(body.update_score) }),
    { headers: { 'Content-Type': 'application/json' } }
  );
};
