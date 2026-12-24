import type { APIRoute } from 'astro';
import { canAccessCaptain } from '../../../lib/auth';
import { replayScorecard, type ScorecardState } from '../../../lib/scorekeeperEngine';

export const GET: APIRoute = async ({ locals, url }) => {
  const db = locals.runtime?.env?.DB;
  if (!db) return new Response(JSON.stringify({ error: 'DB unbound' }), { status: 500 });

  const eventIdParam = url.searchParams.get('event_id');

  const [eventsRes, playersRes] = await Promise.all([
    db
      .prepare(
        `SELECT e.id, e.slug, e.title, e.event_type, e.venue, e.start_time, e.status, e.is_home,
                e.team_id, e.runs_for, e.runs_against,
                t.name AS team_name, opp.name AS opponent_name
         FROM events e
         LEFT JOIN teams t ON t.id = e.team_id
         LEFT JOIN teams opp ON opp.id = e.opponent_team_id
         WHERE e.event_type != 'training'
         ORDER BY
           CASE WHEN e.status = 'scheduled' AND date(e.start_time) >= date('now') THEN 0 ELSE 1 END ASC,
           CASE WHEN e.status = 'scheduled' AND date(e.start_time) >= date('now') THEN e.start_time END ASC,
           e.start_time DESC
         LIMIT 50`
      )
      .all(),
    db
      .prepare(
        'SELECT id, display_name, jersey_number, ball_size, gender, walkup_song_url, walkup_song_start FROM players WHERE is_active = 1 ORDER BY display_name ASC'
      )
      .all(),
  ]);

  const events = (eventsRes.results as Array<{ id: number }>) ?? [];
  const selectedEventId = eventIdParam ? Number(eventIdParam) : events[0]?.id ?? null;

  let savedLineup: unknown[] = [];
  let scorecard: {
    status: string;
    state_json: string;
    updated_by: string;
    updated_at: string;
  } | null = null;

  if (selectedEventId) {
    const [lineupRow, scRow] = await Promise.all([
      db.prepare('SELECT id FROM lineups WHERE event_id = ?1 LIMIT 1').bind(selectedEventId).first<{ id: number }>(),
      db
        .prepare('SELECT status, state_json, updated_by, updated_at FROM game_scorecards WHERE event_id = ?1 LIMIT 1')
        .bind(selectedEventId)
        .first<{ status: string; state_json: string; updated_by: string; updated_at: string }>(),
    ]);

    if (lineupRow) {
      const slotsRes = await db
        .prepare(
          `SELECT ls.batting_order, ls.player_id, ls.role, ls.fielding_position, ls.swap_position, ls.sub_inning,
                  p.display_name, p.jersey_number, p.ball_size, p.walkup_song_url, p.walkup_song_start
           FROM lineup_slots ls
           JOIN players p ON p.id = ls.player_id
           WHERE ls.lineup_id = ?1
           ORDER BY ls.batting_order ASC`
        )
        .bind(lineupRow.id)
        .all();
      savedLineup = slotsRes.results ?? [];
    }

    scorecard = scRow ?? null;
  }

  return new Response(
    JSON.stringify({
      events,
      selectedEventId,
      players: playersRes.results ?? [],
      savedLineup,
      scorecard,
      currentUserEmail: locals.user?.email || '',
    }),
    { headers: { 'Content-Type': 'application/json' } }
  );
};

export const POST: APIRoute = async ({ locals, request }) => {
  const db = locals.runtime?.env?.DB;
  if (!db) return new Response(JSON.stringify({ error: 'DB unbound' }), { status: 500 });

  const body = (await request.json()) as {
    event_id: number;
    action?: 'sync' | 'finish';
    state: ScorecardState;
  };

  if (!body.event_id || !body.state) {
    return new Response(JSON.stringify({ error: 'event_id and state required' }), { status: 400 });
  }

  const eventRow = await db
    .prepare('SELECT id, team_id, status FROM events WHERE id = ?1 LIMIT 1')
    .bind(body.event_id)
    .first<{ id: number; team_id: number | null; status: string }>();

  if (!eventRow) {
    return new Response(JSON.stringify({ error: 'Event not found' }), { status: 404 });
  }

  const isFinish = body.action === 'finish';
  if (isFinish && eventRow.status === 'completed' && !canAccessCaptain(locals.user?.role)) {
    return new Response(
      JSON.stringify({ error: 'Forbidden: Only captains or admins can overwrite an already completed match.' }),
      { status: 403, headers: { 'Content-Type': 'application/json' } }
    );
  }
  const nextState: ScorecardState = {
    ...body.state,
    status: isFinish ? 'final' : 'in_progress',
  };

  const replayed = replayScorecard(nextState);
  const updatedBy = locals.user?.email || 'scorekeeper';
  const inningScoresJson = JSON.stringify({
    isHome: nextState.isHome,
    our: replayed.ourInningRuns,
    opp: replayed.oppInningRuns,
    maxInning: replayed.maxInning,
  });

  const stmts: D1PreparedStatement[] = [
    db
      .prepare(
        `INSERT INTO game_scorecards (
           event_id, status, current_inning, current_half, outs,
           runs_for, runs_against, hits_for, hits_against,
           inning_scores_json, state_json, updated_by, updated_at
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, datetime('now'))
         ON CONFLICT(event_id) DO UPDATE SET
           status = excluded.status,
           current_inning = excluded.current_inning,
           current_half = excluded.current_half,
           outs = excluded.outs,
           runs_for = excluded.runs_for,
           runs_against = excluded.runs_against,
           hits_for = excluded.hits_for,
           hits_against = excluded.hits_against,
           inning_scores_json = excluded.inning_scores_json,
           state_json = excluded.state_json,
           updated_by = excluded.updated_by,
           updated_at = datetime('now')`
      )
      .bind(
        body.event_id,
        nextState.status,
        replayed.inning,
        replayed.half,
        replayed.outs,
        replayed.ourTotalRuns,
        replayed.oppTotalRuns,
        replayed.ourTotalHits,
        replayed.oppTotalHits,
        inningScoresJson,
        JSON.stringify(nextState),
        updatedBy
      ),
  ];

  // Keep event live score synced (mark completed on finish)
  stmts.push(
    db
      .prepare('UPDATE events SET runs_for = ?1, runs_against = ?2, status = ?3 WHERE id = ?4')
      .bind(
        replayed.ourTotalRuns,
        replayed.oppTotalRuns,
        isFinish ? 'completed' : eventRow.status,
        body.event_id
      )
  );

  // On Finish Game, publish derived individual box_scores + opponent_box_scores!
  if (isFinish) {
    let teamId = eventRow.team_id;
    if (!teamId) {
      const firstClubTeam = await db
        .prepare('SELECT id FROM teams WHERE is_club_team = 1 ORDER BY id ASC LIMIT 1')
        .first<{ id: number }>();
      teamId = firstClubTeam?.id ?? null;
    }

    if (teamId) {
      // Preserve manually entered pitching stats (ip, p_k, p_bb) if box_scores already exist
      const existingPitchRes = await db
        .prepare('SELECT player_id, ip, p_k, p_bb FROM box_scores WHERE event_id = ?1 AND team_id = ?2')
        .bind(body.event_id, teamId)
        .all();
      const pitchMap = new Map<number, { ip: number; p_k: number; p_bb: number }>();
      for (const r of (existingPitchRes.results as Array<{ player_id: number; ip: number; p_k: number; p_bb: number }>) ?? []) {
        pitchMap.set(Number(r.player_id), {
          ip: Number(r.ip || 0),
          p_k: Number(r.p_k || 0),
          p_bb: Number(r.p_bb || 0),
        });
      }

      stmts.push(
        db
          .prepare('DELETE FROM box_scores WHERE event_id = ?1 AND team_id = ?2')
          .bind(body.event_id, teamId)
      );
      for (const row of replayed.ourBoxRows) {
        if (!row.player_id || row.player_id < 0) continue;
        const prevPitch = pitchMap.get(row.player_id);
        stmts.push(
          db
            .prepare(
              `INSERT INTO box_scores (
                 event_id, team_id, player_id, is_starter, started_on_bench, position,
                 ab, r, h, singles, doubles, triples, rbi, hr, bb, k, ip, p_k, p_bb
               ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19)`
            )
            .bind(
              body.event_id,
              teamId,
              row.player_id,
              row.started_on_bench ? 0 : 1,
              row.started_on_bench ? 1 : 0,
              row.position || '',
              row.ab,
              row.r,
              row.h,
              row.singles,
              row.doubles,
              row.triples,
              row.rbi,
              row.hr,
              row.bb,
              row.k,
              prevPitch && prevPitch.ip > 0 ? prevPitch.ip : row.ip,
              prevPitch && prevPitch.p_k > 0 ? prevPitch.p_k : row.p_k,
              prevPitch && prevPitch.p_bb > 0 ? prevPitch.p_bb : row.p_bb
            )
        );
      }
    }

    const opp = replayed.oppTotals;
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
          opp.ab,
          opp.r,
          opp.h,
          opp.singles,
          opp.doubles,
          opp.triples,
          opp.hr,
          opp.rbi,
          opp.bb,
          opp.k
        )
    );
  }

  await db.batch(stmts);

  return new Response(
    JSON.stringify({
      ok: true,
      status: nextState.status,
      runs_for: replayed.ourTotalRuns,
      runs_against: replayed.oppTotalRuns,
      updated_by: updatedBy,
    }),
    { headers: { 'Content-Type': 'application/json' } }
  );
};

export const DELETE: APIRoute = async ({ locals, url }) => {
  const db = locals.runtime?.env?.DB;
  if (!db) return new Response(JSON.stringify({ error: 'DB unbound' }), { status: 500 });

  if (!canAccessCaptain(locals.user?.role)) {
    return new Response(JSON.stringify({ error: 'Forbidden: Captain or Admin role required to reset a game' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const eventId = Number(url.searchParams.get('event_id'));
  if (!eventId) {
    return new Response(JSON.stringify({ error: 'event_id required' }), { status: 400 });
  }

  await db.prepare('DELETE FROM game_scorecards WHERE event_id = ?1').bind(eventId).run();
  return new Response(JSON.stringify({ ok: true }), {
    headers: { 'Content-Type': 'application/json' },
  });
};
