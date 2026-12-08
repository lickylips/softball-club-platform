import type { APIRoute } from 'astro';
import { clubConfig } from '../../../lib/clubConfig';
import {
  createInitialScorecard,
  replayScorecard,
  type ScorecardBatter,
  type ScorecardState,
} from '../../../lib/scorekeeperEngine';

export const GET: APIRoute = async ({ locals, params }) => {
  const db = locals.runtime?.env?.DB;
  if (!db) {
    return new Response(JSON.stringify({ error: 'DB unbound' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const eventId = Number(params.eventId);
  if (!eventId || Number.isNaN(eventId)) {
    return new Response(JSON.stringify({ error: 'Invalid eventId' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const [eventRow, scRow] = await Promise.all([
    db
      .prepare(
        `SELECT e.id, e.slug, e.title, e.event_type, e.venue, e.start_time, e.status, e.is_home,
                e.runs_for, e.runs_against,
                t.name AS team_name, t.abbreviation AS team_abbr, t.logo_url AS team_logo_url,
                opp.name AS opponent_name, opp.abbreviation AS opponent_abbr, opp.logo_url AS opponent_logo_url
         FROM events e
         LEFT JOIN teams t ON t.id = e.team_id
         LEFT JOIN teams opp ON opp.id = e.opponent_team_id
         WHERE e.id = ?1 LIMIT 1`
      )
      .bind(eventId)
      .first<{
        id: number;
        slug: string;
        title: string;
        event_type: string;
        venue: string;
        start_time: string;
        status: string;
        is_home: number;
        runs_for: number | null;
        runs_against: number | null;
        team_name: string | null;
        team_abbr: string | null;
        team_logo_url: string | null;
        opponent_name: string | null;
        opponent_abbr: string | null;
        opponent_logo_url: string | null;
      }>(),
    db
      .prepare('SELECT status, state_json, updated_at FROM game_scorecards WHERE event_id = ?1 LIMIT 1')
      .bind(eventId)
      .first<{ status: string; state_json: string; updated_at: string }>(),
  ]);

  if (!eventRow) {
    return new Response(JSON.stringify({ error: 'Event not found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  let state: ScorecardState | null = null;
  let hasScorecard = false;
  if (scRow?.state_json) {
    try {
      state = JSON.parse(scRow.state_json) as ScorecardState;
      hasScorecard = true;
    } catch {
      state = null;
    }
  }

  // Fallback to saved Captain Hub lineup if scorekeeper hasn't started yet
  if (!state) {
    const lineupRow = await db
      .prepare('SELECT id FROM lineups WHERE event_id = ?1 LIMIT 1')
      .bind(eventId)
      .first<{ id: number }>();

    let starters: ScorecardBatter[] = [];
    let bench: ScorecardBatter[] = [];
    if (lineupRow) {
      const slotsRes = await db
        .prepare(
          `SELECT ls.player_id, ls.role, ls.fielding_position, p.display_name, p.jersey_number, p.ball_size
           FROM lineup_slots ls
           JOIN players p ON p.id = ls.player_id
           WHERE ls.lineup_id = ?1
           ORDER BY ls.batting_order ASC`
        )
        .bind(lineupRow.id)
        .all();
      const slots = (slotsRes.results as Array<{
        player_id: number;
        role: string;
        fielding_position: string;
        display_name: string;
        jersey_number: string;
        ball_size: string;
      }>) ?? [];
      starters = slots
        .filter((s) => s.role !== 'bench')
        .map((s) => ({
          player_id: s.player_id,
          display_name: s.display_name,
          jersey_number: s.jersey_number || '',
          ball_size: s.ball_size || '',
          position: s.fielding_position || (s.role === 'eh' ? 'EH' : ''),
          started_on_bench: 0,
        }));
      bench = slots
        .filter((s) => s.role === 'bench')
        .map((s) => ({
          player_id: s.player_id,
          display_name: s.display_name,
          jersey_number: s.jersey_number || '',
          ball_size: s.ball_size || '',
          position: '',
          started_on_bench: 1,
        }));
    }
    state = createInitialScorecard(eventRow.id, eventRow.is_home === 1, starters, bench);
  }

  const replayed = replayScorecard(state);
  const currentLineup = replayed.battingSide === 'us' ? replayed.activeOurLineup : state.oppLineup;
  const currentIdx = replayed.battingSide === 'us' ? replayed.ourBatterIdx : replayed.oppBatterIdx;
  const currentBatter = currentLineup[currentIdx] || null;
  const onDeckBatter =
    currentLineup.length > 1 ? currentLineup[(currentIdx + 1) % currentLineup.length] : null;
  const currentBatterStats =
    currentBatter && replayed.battingSide === 'us'
      ? replayed.ourBoxRows.find((r) => r.player_id === currentBatter.player_id) || null
      : null;

  const lastPlay = state.plays.length > 0 ? state.plays[state.plays.length - 1] : null;
  let lastPlayText = '';
  if (lastPlay) {
    if (lastPlay.kind === 'pa') {
      lastPlayText = `${lastPlay.batterName || 'Batter'}: ${lastPlay.outcome === 'BB2' ? 'BB (2B)' : lastPlay.outcome}`;
    } else if (lastPlay.kind === 'runner') {
      const verb =
        lastPlay.runnerAction === 'score'
          ? lastPlay.creditRbi
            ? 'scored (+RBI)'
            : 'scored'
          : lastPlay.runnerAction === 'out'
            ? 'out on base'
            : 'advanced';
      lastPlayText = `${lastPlay.batterName || 'Runner'} ${verb}`;
    } else if (lastPlay.kind === 'sub') {
      lastPlayText = `Sub: ${lastPlay.newPlayerName} enters #${(lastPlay.slotIdx ?? 0) + 1}`;
    } else if (lastPlay.kind === 'end_half') {
      lastPlayText = 'End of half-inning';
    }
  }

  const defensivePositions = replayed.activeOurLineup
    .filter((p) => p.position && !['EH', 'DH', 'EP'].includes(p.position.toUpperCase()))
    .map((p) => ({
      position: p.position!.toUpperCase(),
      display_name: p.display_name,
      jersey_number: p.jersey_number || '',
    }));

  const payload = {
    club: {
      name: clubConfig.club.shortName,
      primary: clubConfig.theme.primary,
      dark: clubConfig.theme.dark,
      accent: clubConfig.theme.accent,
      logoPath: clubConfig.club.logoPath,
    },
    event: {
      id: eventRow.id,
      slug: eventRow.slug,
      title: eventRow.title,
      venue: eventRow.venue,
      start_time: eventRow.start_time,
      status: eventRow.status,
      is_home: state.isHome,
      team_name: eventRow.team_name || clubConfig.club.shortName,
      team_abbr: eventRow.team_abbr || clubConfig.club.shortName.slice(0, 3).toUpperCase(),
      team_logo_url: eventRow.team_logo_url || clubConfig.club.logoPath,
      opponent_name: eventRow.opponent_name || 'Opponent',
      opponent_abbr: eventRow.opponent_abbr || (eventRow.opponent_name || 'OPP').slice(0, 3).toUpperCase(),
      opponent_logo_url: eventRow.opponent_logo_url || '',
    },
    live: {
      hasScorecard,
      status: hasScorecard ? state.status : eventRow.status === 'completed' ? 'final' : 'pregame',
      inning: replayed.inning,
      half: replayed.half,
      battingSide: replayed.battingSide,
      outs: replayed.outs,
      balls: state.balls ?? 0,
      strikes: state.strikes ?? 0,
      runsFor: hasScorecard ? replayed.ourTotalRuns : eventRow.runs_for ?? 0,
      runsAgainst: hasScorecard ? replayed.oppTotalRuns : eventRow.runs_against ?? 0,
      hitsFor: replayed.ourTotalHits,
      hitsAgainst: replayed.oppTotalHits,
      bases: [
        replayed.bases[0] ? { name: replayed.bases[0].name } : null,
        replayed.bases[1] ? { name: replayed.bases[1].name } : null,
        replayed.bases[2] ? { name: replayed.bases[2].name } : null,
      ],
      nowBatting: currentBatter
        ? {
            slot: currentIdx + 1,
            display_name: currentBatter.display_name,
            jersey_number: currentBatter.jersey_number || '',
            ball_size: currentBatter.ball_size || '',
            position: currentBatter.position || '',
            today: currentBatterStats
              ? {
                  ab: currentBatterStats.ab,
                  h: currentBatterStats.h,
                  hr: currentBatterStats.hr,
                  rbi: currentBatterStats.rbi,
                  bb: currentBatterStats.bb,
                }
              : null,
          }
        : null,
      onDeck: onDeckBatter
        ? {
            slot: ((currentIdx + 1) % currentLineup.length) + 1,
            display_name: onDeckBatter.display_name,
            jersey_number: onDeckBatter.jersey_number || '',
            ball_size: onDeckBatter.ball_size || '',
          }
        : null,
      defensivePositions,
      lastPlayText,
      updatedAt: scRow?.updated_at || null,
    },
  };

  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store, max-age=0',
      'Access-Control-Allow-Origin': '*',
    },
  });
};
