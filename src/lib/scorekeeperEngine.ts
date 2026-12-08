export type PlayOutcome =
  | '1B'
  | '2B'
  | '3B'
  | 'HR'
  | 'BB'
  | 'BB2' // Softball Leinster 2-base walk (12" walked before 11")
  | 'K'
  | 'GO'
  | 'FO'
  | 'FC'
  | 'E'
  | 'SAC'
  | 'DP'
  | 'AO'; // Shorthanded Auto Out

export interface ScorecardBatter {
  player_id: number;
  display_name: string;
  jersey_number?: string;
  ball_size?: string;
  position?: string;
  started_on_bench?: number;
}

export interface PlayEvent {
  id: string;
  kind: 'pa' | 'runner' | 'end_half' | 'sub';
  side: 'us' | 'opp';
  inning: number;
  // For 'pa'
  batterSlotIdx?: number;
  playerId?: number;
  batterName?: string;
  outcome?: PlayOutcome;
  notation?: string;
  // For 'runner'
  fromBase?: 1 | 2 | 3;
  runnerAction?: 'advance' | 'score' | 'out';
  creditRbi?: boolean;
  // For 'sub'
  slotIdx?: number;
  newPlayerId?: number;
  newPlayerName?: string;
  newPosition?: string;
}

export interface ScorecardState {
  eventId: number;
  isHome: boolean;
  status: 'in_progress' | 'final';
  balls?: number;
  strikes?: number;
  ourLineup: ScorecardBatter[];
  ourBench: ScorecardBatter[];
  oppLineup: ScorecardBatter[];
  plays: PlayEvent[];
}

export interface BaseRunner {
  playerId: number;
  name: string;
  cellRef?: System17Cell;
}

export interface System17Cell {
  playId: string;
  inning: number;
  slotIdx: number;
  playerId: number;
  batterName: string;
  outcome: PlayOutcome;
  notation: string;
  basesReached: 0 | 1 | 2 | 3 | 4; // 4 = scored
  scored: boolean;
  outNumber: 1 | 2 | 3 | null;
}

export interface PlayerBoxLine {
  player_id: number;
  display_name: string;
  position: string;
  started_on_bench: number;
  ab: number;
  r: number;
  h: number;
  singles: number;
  doubles: number;
  triples: number;
  hr: number;
  rbi: number;
  bb: number;
  k: number;
  ip: number;
  p_k: number;
  p_bb: number;
}

export interface OpponentBoxTotals {
  ab: number;
  r: number;
  h: number;
  singles: number;
  doubles: number;
  triples: number;
  hr: number;
  rbi: number;
  bb: number;
  k: number;
}

export interface ReplayedGame {
  inning: number;
  half: 'top' | 'bottom';
  battingSide: 'us' | 'opp';
  outs: number;
  bases: [BaseRunner | null, BaseRunner | null, BaseRunner | null]; // [1B, 2B, 3B]
  ourBatterIdx: number;
  oppBatterIdx: number;
  activeOurLineup: ScorecardBatter[];
  ourInningRuns: Record<number, number>;
  oppInningRuns: Record<number, number>;
  ourTotalRuns: number;
  oppTotalRuns: number;
  ourTotalHits: number;
  oppTotalHits: number;
  maxInning: number;
  ourCells: System17Cell[];
  oppCells: System17Cell[];
  ourBoxRows: PlayerBoxLine[];
  oppTotals: OpponentBoxTotals;
}

export function createDefaultOppLineup(count = 10): ScorecardBatter[] {
  return Array.from({ length: count }, (_, i) => ({
    player_id: -(i + 1),
    display_name: `Player ${i + 1}`,
    position: '',
  }));
}

export function createInitialScorecard(
  eventId: number,
  isHome: boolean,
  ourLineup: ScorecardBatter[],
  ourBench: ScorecardBatter[] = []
): ScorecardState {
  return {
    eventId,
    isHome,
    status: 'in_progress',
    balls: 0,
    strikes: 0,
    ourLineup,
    ourBench,
    oppLineup: createDefaultOppLineup(10),
    plays: [],
  };
}

export function replayScorecard(state: ScorecardState): ReplayedGame {
  let inning = 1;
  let half: 'top' | 'bottom' = 'top';
  let outs = 0;
  let bases: [BaseRunner | null, BaseRunner | null, BaseRunner | null] = [null, null, null];
  let ourBatterIdx = 0;
  let oppBatterIdx = 0;

  const activeOurLineup: ScorecardBatter[] = state.ourLineup.map((b) => ({ ...b }));
  const ourInningRuns: Record<number, number> = {};
  const oppInningRuns: Record<number, number> = {};
  const ourCells: System17Cell[] = [];
  const oppCells: System17Cell[] = [];

  // Initialize box lines for all our starting lineup + bench players who enter
  const ourBoxMap = new Map<number, PlayerBoxLine>();
  const ensureOurBox = (b: ScorecardBatter, startedOnBench = 0): PlayerBoxLine => {
    let line = ourBoxMap.get(b.player_id);
    if (!line) {
      line = {
        player_id: b.player_id,
        display_name: b.display_name,
        position: b.position || '',
        started_on_bench: startedOnBench,
        ab: 0,
        r: 0,
        h: 0,
        singles: 0,
        doubles: 0,
        triples: 0,
        hr: 0,
        rbi: 0,
        bb: 0,
        k: 0,
        ip: 0,
        p_k: 0,
        p_bb: 0,
      };
      ourBoxMap.set(b.player_id, line);
    }
    return line;
  };
  for (const b of state.ourLineup) {
    ensureOurBox(b, b.started_on_bench ? 1 : 0);
  }

  const oppTotals: OpponentBoxTotals = {
    ab: 0,
    r: 0,
    h: 0,
    singles: 0,
    doubles: 0,
    triples: 0,
    hr: 0,
    rbi: 0,
    bb: 0,
    k: 0,
  };

  let ourTotalRuns = 0;
  let oppTotalRuns = 0;
  let ourTotalHits = 0;
  let oppTotalHits = 0;
  let lastPaBatterId: number | null = null;
  let lastPaSide: 'us' | 'opp' | null = null;

  const sideForHalf = (h: 'top' | 'bottom'): 'us' | 'opp' => {
    if (state.isHome) return h === 'bottom' ? 'us' : 'opp';
    return h === 'top' ? 'us' : 'opp';
  };

  const scoreRunner = (runner: BaseRunner, side: 'us' | 'opp', inn: number) => {
    if (runner.cellRef) {
      runner.cellRef.basesReached = 4;
      runner.cellRef.scored = true;
    }
    if (side === 'us') {
      ourTotalRuns++;
      ourInningRuns[inn] = (ourInningRuns[inn] || 0) + 1;
      const b = ourBoxMap.get(runner.playerId);
      if (b) b.r++;
    } else {
      oppTotalRuns++;
      oppInningRuns[inn] = (oppInningRuns[inn] || 0) + 1;
      oppTotals.r++;
    }
  };

  const advanceHalf = () => {
    outs = 0;
    bases = [null, null, null];
    if (half === 'top') {
      half = 'bottom';
    } else {
      half = 'top';
      inning++;
    }
  };

  for (const play of state.plays) {
    if (play.kind === 'sub' && play.side === 'us' && play.slotIdx !== undefined && play.newPlayerId) {
      const benchPlayer = state.ourBench.find((b) => b.player_id === play.newPlayerId);
      const subBatter: ScorecardBatter = {
        player_id: play.newPlayerId,
        display_name: play.newPlayerName || benchPlayer?.display_name || 'Sub',
        jersey_number: benchPlayer?.jersey_number || '',
        ball_size: benchPlayer?.ball_size || '',
        position: play.newPosition || benchPlayer?.position || activeOurLineup[play.slotIdx]?.position || '',
        started_on_bench: 1,
      };
      activeOurLineup[play.slotIdx] = subBatter;
      ensureOurBox(subBatter, 1);
      continue;
    }

    if (play.kind === 'end_half') {
      advanceHalf();
      continue;
    }

    const activeSide = sideForHalf(half);

    if (play.kind === 'runner' && play.fromBase) {
      const idx = play.fromBase - 1;
      const runner = bases[idx];
      if (!runner) continue;
      bases[idx] = null;

      if (play.runnerAction === 'score') {
        scoreRunner(runner, activeSide, inning);
        if (play.creditRbi) {
          if (activeSide === 'us' && lastPaSide === 'us' && lastPaBatterId) {
            const lb = ourBoxMap.get(lastPaBatterId);
            if (lb) lb.rbi++;
          } else if (activeSide === 'opp') {
            oppTotals.rbi++;
          }
        }
      } else if (play.runnerAction === 'advance') {
        if (play.fromBase === 3) {
          scoreRunner(runner, activeSide, inning);
          if (play.creditRbi) {
            if (activeSide === 'us' && lastPaSide === 'us' && lastPaBatterId) {
              const lb = ourBoxMap.get(lastPaBatterId);
              if (lb) lb.rbi++;
            } else if (activeSide === 'opp') {
              oppTotals.rbi++;
            }
          }
        } else {
          const nextIdx = idx + 1;
          // If next base occupied, push that runner forward recursively
          if (bases[nextIdx]) {
            if (nextIdx === 2) {
              scoreRunner(bases[2]!, activeSide, inning);
              bases[2] = null;
            } else if (nextIdx === 1) {
              if (bases[2]) {
                scoreRunner(bases[2]!, activeSide, inning);
              }
              bases[2] = bases[1];
              if (bases[2]?.cellRef && bases[2]!.cellRef!.basesReached < 3) {
                bases[2]!.cellRef!.basesReached = 3;
              }
              bases[1] = null;
            }
          }
          bases[nextIdx] = runner;
          if (runner.cellRef && runner.cellRef.basesReached < nextIdx + 1) {
            runner.cellRef.basesReached = (nextIdx + 1) as 1 | 2 | 3;
          }
        }
      } else if (play.runnerAction === 'out') {
        outs++;
        if (runner.cellRef && !runner.cellRef.outNumber) {
          runner.cellRef.outNumber = Math.min(3, outs) as 1 | 2 | 3;
        }
        if (outs >= 3) {
          advanceHalf();
        }
      }
      continue;
    }

    if (play.kind === 'pa' && play.outcome) {
      const lineupArr = activeSide === 'us' ? activeOurLineup : state.oppLineup;
      const slotIdx =
        play.batterSlotIdx !== undefined
          ? play.batterSlotIdx
          : activeSide === 'us'
            ? ourBatterIdx % Math.max(1, lineupArr.length)
            : oppBatterIdx % Math.max(1, lineupArr.length);
      const batter = lineupArr[slotIdx] || {
        player_id: play.playerId || 0,
        display_name: play.batterName || `Batter ${slotIdx + 1}`,
      };

      const cell: System17Cell = {
        playId: play.id,
        inning,
        slotIdx,
        playerId: batter.player_id,
        batterName: batter.display_name,
        outcome: play.outcome,
        notation: play.notation || (play.outcome === 'BB2' ? 'BB (2B)' : play.outcome),
        basesReached: 0,
        scored: false,
        outNumber: null,
      };

      if (activeSide === 'us') ourCells.push(cell);
      else oppCells.push(cell);
      lastPaBatterId = batter.player_id;
      lastPaSide = activeSide;

      const ourLine = activeSide === 'us' ? ensureOurBox(batter, batter.started_on_bench ? 1 : 0) : null;
      const outcome = play.outcome;
      let runsOnPlay = 0;
      const countRbi = outcome !== 'E' && outcome !== 'DP';

      const pushRunners = (steps: number, batterRunner: BaseRunner | null, forceOnly = false) => {
        if (forceOnly) {
          // Walk: only advance forced runners
          if (bases[0]) {
            if (bases[1]) {
              if (bases[2]) {
                scoreRunner(bases[2]!, activeSide, inning);
                runsOnPlay++;
              }
              bases[2] = bases[1];
              if (bases[2]?.cellRef) bases[2]!.cellRef!.basesReached = 3;
            }
            bases[1] = bases[0];
            if (bases[1]?.cellRef) bases[1]!.cellRef!.basesReached = 2;
          }
          bases[0] = batterRunner;
          if (batterRunner?.cellRef) batterRunner.cellRef.basesReached = 1;
          return;
        }

        const nextBases: [BaseRunner | null, BaseRunner | null, BaseRunner | null] = [null, null, null];
        for (let bIdx = 2; bIdx >= 0; bIdx--) {
          const r = bases[bIdx];
          if (!r) continue;
          const dest = bIdx + steps;
          if (dest >= 3) {
            scoreRunner(r, activeSide, inning);
            runsOnPlay++;
          } else {
            nextBases[dest] = r;
            if (r.cellRef && r.cellRef.basesReached < dest + 1) {
              r.cellRef.basesReached = (dest + 1) as 1 | 2 | 3;
            }
          }
        }
        if (batterRunner) {
          if (steps >= 4) {
            scoreRunner(batterRunner, activeSide, inning);
            runsOnPlay++;
          } else {
            nextBases[steps - 1] = batterRunner;
            if (batterRunner.cellRef) {
              batterRunner.cellRef.basesReached = steps as 1 | 2 | 3;
            }
          }
        }
        bases = nextBases;
      };

      const runnerObj: BaseRunner = { playerId: batter.player_id, name: batter.display_name, cellRef: cell };

      switch (outcome) {
        case '1B':
          if (ourLine) {
            ourLine.ab++;
            ourLine.h++;
            ourLine.singles++;
            ourTotalHits++;
          } else {
            oppTotals.ab++;
            oppTotals.h++;
            oppTotals.singles++;
            oppTotalHits++;
          }
          pushRunners(1, runnerObj);
          break;
        case '2B':
          if (ourLine) {
            ourLine.ab++;
            ourLine.h++;
            ourLine.doubles++;
            ourTotalHits++;
          } else {
            oppTotals.ab++;
            oppTotals.h++;
            oppTotals.doubles++;
            oppTotalHits++;
          }
          pushRunners(2, runnerObj);
          break;
        case '3B':
          if (ourLine) {
            ourLine.ab++;
            ourLine.h++;
            ourLine.triples++;
            ourTotalHits++;
          } else {
            oppTotals.ab++;
            oppTotals.h++;
            oppTotals.triples++;
            oppTotalHits++;
          }
          pushRunners(3, runnerObj);
          break;
        case 'HR':
          if (ourLine) {
            ourLine.ab++;
            ourLine.h++;
            ourLine.hr++;
            ourTotalHits++;
          } else {
            oppTotals.ab++;
            oppTotals.h++;
            oppTotals.hr++;
            oppTotalHits++;
          }
          pushRunners(4, runnerObj);
          break;
        case 'BB':
          if (ourLine) ourLine.bb++;
          else oppTotals.bb++;
          pushRunners(1, runnerObj, true);
          break;
        case 'BB2':
          // Softball Leinster 2-base walk (12" walked before 11"): only forced runners advance
          if (ourLine) ourLine.bb++;
          else oppTotals.bb++;
          // Step 1: Batter takes 1B (forces any chain starting at 1B)
          pushRunners(1, runnerObj, true);
          // Step 2: Batter takes 2B (forces runner on 2B -> 3B, and 3B -> Home if forced)
          if (bases[1]) {
            if (bases[2]) {
              scoreRunner(bases[2]!, activeSide, inning);
              runsOnPlay++;
            }
            bases[2] = bases[1];
            if (bases[2]?.cellRef && bases[2]!.cellRef!.basesReached < 3) {
              bases[2]!.cellRef!.basesReached = 3;
            }
          }
          bases[1] = runnerObj;
          bases[0] = null;
          if (runnerObj.cellRef) runnerObj.cellRef.basesReached = 2;
          break;
        case 'E':
          if (ourLine) ourLine.ab++;
          else oppTotals.ab++;
          pushRunners(1, runnerObj);
          break;
        case 'FC':
          if (ourLine) ourLine.ab++;
          else oppTotals.ab++;
          // Put out the forced/occupied runner (1B first, then 2B, then 3B), batter reaches 1B
          if (bases[0]) {
            const outRunner = bases[0];
            outs++;
            if (outRunner.cellRef && !outRunner.cellRef.outNumber) {
              outRunner.cellRef.outNumber = Math.min(3, outs) as 1 | 2 | 3;
            }
            bases[0] = runnerObj;
            cell.basesReached = 1;
          } else if (bases[1]) {
            const outRunner = bases[1];
            outs++;
            if (outRunner.cellRef && !outRunner.cellRef.outNumber) {
              outRunner.cellRef.outNumber = Math.min(3, outs) as 1 | 2 | 3;
            }
            bases[1] = null;
            bases[0] = runnerObj;
            cell.basesReached = 1;
          } else if (bases[2]) {
            const outRunner = bases[2];
            outs++;
            if (outRunner.cellRef && !outRunner.cellRef.outNumber) {
              outRunner.cellRef.outNumber = Math.min(3, outs) as 1 | 2 | 3;
            }
            bases[2] = null;
            bases[0] = runnerObj;
            cell.basesReached = 1;
          } else {
            outs++;
            cell.outNumber = Math.min(3, outs) as 1 | 2 | 3;
          }
          break;
        case 'SAC':
          // Sac fly: no AB, 1 out, runner on 3B scores
          outs++;
          cell.outNumber = Math.min(3, outs) as 1 | 2 | 3;
          if (bases[2] && outs < 3) {
            scoreRunner(bases[2]!, activeSide, inning);
            bases[2] = null;
            runsOnPlay++;
          }
          break;
        case 'K':
          if (ourLine) {
            ourLine.ab++;
            ourLine.k++;
          } else {
            oppTotals.ab++;
            oppTotals.k++;
          }
          outs++;
          cell.outNumber = Math.min(3, outs) as 1 | 2 | 3;
          break;
        case 'GO':
        case 'FO':
        case 'AO':
          if (outcome !== 'AO') {
            if (ourLine) ourLine.ab++;
            else oppTotals.ab++;
          }
          outs++;
          cell.outNumber = Math.min(3, outs) as 1 | 2 | 3;
          break;
        case 'DP':
          if (ourLine) ourLine.ab++;
          else oppTotals.ab++;
          // Remove closest base runner + batter
          for (let bIdx = 0; bIdx <= 2; bIdx++) {
            if (bases[bIdx]) {
              outs++;
              if (bases[bIdx]!.cellRef && !bases[bIdx]!.cellRef!.outNumber) {
                bases[bIdx]!.cellRef!.outNumber = Math.min(3, outs) as 1 | 2 | 3;
              }
              bases[bIdx] = null;
              break;
            }
          }
          outs++;
          cell.outNumber = Math.min(3, outs) as 1 | 2 | 3;
          break;
      }

      if (countRbi && runsOnPlay > 0) {
        if (ourLine) ourLine.rbi += runsOnPlay;
        else oppTotals.rbi += runsOnPlay;
      }

      // Advance batting order pointer
      if (activeSide === 'us') {
        ourBatterIdx = (slotIdx + 1) % Math.max(1, activeOurLineup.length);
      } else {
        oppBatterIdx = (slotIdx + 1) % Math.max(1, state.oppLineup.length);
      }

      if (outs >= 3) {
        advanceHalf();
      }
    }
  }

  const maxInning = Math.max(
    7,
    inning,
    ...Object.keys(ourInningRuns).map(Number),
    ...Object.keys(oppInningRuns).map(Number)
  );

  return {
    inning,
    half,
    battingSide: sideForHalf(half),
    outs,
    bases,
    ourBatterIdx,
    oppBatterIdx,
    activeOurLineup,
    ourInningRuns,
    oppInningRuns,
    ourTotalRuns,
    oppTotalRuns,
    ourTotalHits,
    oppTotalHits,
    maxInning,
    ourCells,
    oppCells,
    ourBoxRows: Array.from(ourBoxMap.values()),
    oppTotals,
  };
}
