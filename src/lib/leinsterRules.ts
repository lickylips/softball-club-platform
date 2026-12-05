import { clubConfig } from './clubConfig';

export interface LineupPlayerInput {
  player_id: number;
  display_name: string;
  jersey_number: string;
  gender: '' | 'M' | 'F';
  ball_size: '' | '11' | '12';
  role: 'starter' | 'eh' | 'bench';
  fielding_position: string;
}

export interface ValidationIssue {
  severity: 'error' | 'warning';
  code: string;
  message: string;
}

export interface LineupValidationResult {
  status: 'valid' | 'warning' | 'error';
  starterCount: number;
  maleCount: number;
  femaleCount: number;
  smallBallCount: number;
  bigBallCount: number;
  issues: ValidationIssue[];
}

export const FIELDING_POSITIONS = [
  'P',
  'C',
  '1B',
  '2B',
  '3B',
  'SS',
  'LF',
  'LCF',
  'RCF',
  'RF',
  'DH',
  'EH',
] as const;

export function validateSoftballLeinsterLineup(
  battingOrder: LineupPlayerInput[]
): LineupValidationResult {
  const rules = clubConfig.league;
  const activeBatters = battingOrder.filter((p) => p.role !== 'bench');
  const issues: ValidationIssue[] = [];

  const getEffectiveBall = (p: LineupPlayerInput): '' | '11' | '12' => {
    if (p.ball_size === '11' || p.ball_size === '12') return p.ball_size;
    if (p.gender === 'F') return '11';
    if (p.gender === 'M') return '12';
    return '';
  };

  const smallBallCount = activeBatters.filter((p) => getEffectiveBall(p) === '11').length;
  const bigBallCount = activeBatters.filter((p) => getEffectiveBall(p) === '12').length;
  const unknownBallCount = activeBatters.filter((p) => !getEffectiveBall(p)).length;

  // Keep maleCount / femaleCount aliases synced to 12" / 11" for backwards compatibility
  const maleCount = bigBallCount;
  const femaleCount = smallBallCount;

  // 1. Minimum starters check
  if (activeBatters.length < rules.minStarters) {
    issues.push({
      severity: 'error',
      code: 'MIN_STARTERS',
      message: `Need at least ${rules.minStarters} batters in the lineup (currently ${activeBatters.length}).`,
    });
  }

  // 2. Co-ed ball-size split check (12" / 11")
  if (unknownBallCount > 0) {
    issues.push({
      severity: 'warning',
      code: 'MISSING_BALL_SIZE',
      message: `${unknownBallCount} player(s) are missing a ball size (11" / 12"). Set ball size in /admin -> Roster for full rule validation.`,
    });
  } else {
    if (bigBallCount < rules.minMale) {
      issues.push({
        severity: 'error',
        code: 'MIN_12_BALL',
        message: `Need at least ${rules.minMale} 12" batters (currently ${bigBallCount}x12" / ${smallBallCount}x11").`,
      });
    }
    if (smallBallCount < rules.minFemale) {
      issues.push({
        severity: 'error',
        code: 'MIN_11_BALL',
        message: `Need at least ${rules.minFemale} 11" batters (currently ${bigBallCount}x12" / ${smallBallCount}x11").`,
      });
    }
  }

  // 3. Consecutive same-ball-size batters check (including wrap-around from bottom to top!)
  if (activeBatters.length >= 3 && unknownBallCount === 0) {
    const maxRun = rules.maxConsecutiveSameGender || 2;
    const n = activeBatters.length;
    const doubled = [...activeBatters, ...activeBatters.slice(0, maxRun)];
    let runBall = '';
    let runLen = 0;
    let flaggedWrap = false;

    for (let i = 0; i < doubled.length; i++) {
      const b = getEffectiveBall(doubled[i]);
      if (b && b === runBall) {
        runLen++;
      } else {
        runBall = b;
        runLen = 1;
      }
      if (runLen > maxRun && !flaggedWrap) {
        const isWrap = i >= n;
        issues.push({
          severity: 'error',
          code: 'CONSECUTIVE_BALL_SIZE',
          message: isWrap
            ? `More than ${maxRun} consecutive ${b}" batters when wrapping from bottom of order back to #1.`
            : `More than ${maxRun} consecutive ${b}" batters around batting slot #${i + 1} (${doubled[i].display_name}).`,
        });
        flaggedWrap = true;
      }
    }
  }

  // 4. Defensive position duplicates / missing positions (up to 2 DH/EH/EP allowed)
  const EXTRA_HITTER_POS = new Set(['DH', 'EH', 'EP']);
  const extraHitters = activeBatters.filter((p) =>
    EXTRA_HITTER_POS.has((p.fielding_position || '').trim().toUpperCase())
  );
  if (extraHitters.length > 2) {
    issues.push({
      severity: 'error',
      code: 'MAX_DH',
      message: `Too many DH/EH players (${extraHitters.length}). Maximum 2 allowed in a lineup.`,
    });
  }

  const defensiveSlots = activeBatters.filter((p) => {
    const pos = (p.fielding_position || '').trim().toUpperCase();
    return pos && !EXTRA_HITTER_POS.has(pos);
  });
  const posCounts = new Map<string, string[]>();
  for (const p of defensiveSlots) {
    const pos = p.fielding_position.trim().toUpperCase();
    const arr = posCounts.get(pos) || [];
    arr.push(p.display_name);
    posCounts.set(pos, arr);
  }
  for (const [pos, names] of posCounts.entries()) {
    if (names.length > 1) {
      issues.push({
        severity: 'error',
        code: 'DUPLICATE_POSITION',
        message: `Duplicate fielding position ${pos}: ${names.join(', ')}.`,
      });
    }
  }

  const unassigned = activeBatters.filter((p) => !p.fielding_position);
  if (unassigned.length > 0) {
    issues.push({
      severity: 'warning',
      code: 'MISSING_POSITION',
      message: `${unassigned.length} batter(s) do not have a fielding position or EH assigned yet.`,
    });
  }

  const hasError = issues.some((i) => i.severity === 'error');
  const hasWarning = issues.some((i) => i.severity === 'warning');

  return {
    status: hasError ? 'error' : hasWarning ? 'warning' : 'valid',
    starterCount: activeBatters.length,
    maleCount,
    femaleCount,
    smallBallCount,
    bigBallCount,
    issues,
  };
}
