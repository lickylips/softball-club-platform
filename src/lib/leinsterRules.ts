import { clubConfig } from './clubConfig';

export interface LineupPlayerInput {
  player_id: number;
  display_name: string;
  jersey_number: string;
  gender: '' | 'M' | 'F';
  ball_size: '' | '11' | '12';
  role: 'starter' | 'eh' | 'bench';
  fielding_position: string;
  swap_position?: string;
  sub_inning?: number | null;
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
  'CF',
  'RCF',
  'RF',
  'ROV',
  'DH',
  'EH',
] as const;

const POSITION_ALIASES: Record<string, string> = {
  p: 'P',
  pitcher: 'P',
  c: 'C',
  catcher: 'C',
  '1b': '1B',
  '1st': '1B',
  '1st base': '1B',
  'first base': '1B',
  first: '1B',
  '2b': '2B',
  '2nd': '2B',
  '2nd base': '2B',
  'second base': '2B',
  second: '2B',
  '3b': '3B',
  '3rd': '3B',
  '3rd base': '3B',
  'third base': '3B',
  third: '3B',
  ss: 'SS',
  shortstop: 'SS',
  'short stop': 'SS',
  lf: 'LF',
  'left field': 'LF',
  left: 'LF',
  lcf: 'LCF',
  'left center': 'LCF',
  'left centre': 'LCF',
  'center left': 'LCF',
  'centre left': 'LCF',
  'left center field': 'LCF',
  cf: 'CF',
  'center field': 'CF',
  'centre field': 'CF',
  center: 'CF',
  rcf: 'RCF',
  'right center': 'RCF',
  'right centre': 'RCF',
  'center right': 'RCF',
  'centre right': 'RCF',
  'right center field': 'RCF',
  rf: 'RF',
  'right field': 'RF',
  right: 'RF',
  rov: 'ROV',
  rover: 'ROV',
  'short fielder': 'ROV',
  sf: 'ROV',
  dh: 'DH',
  'designated hitter': 'DH',
  eh: 'EH',
  'extra hitter': 'EH',
  ep: 'EH',
  'extra player': 'EH',
};

export function normalizePosition(raw?: string | null): string {
  if (!raw) return '';
  const firstToken = raw.split(',')[0].trim();
  if (!firstToken || firstToken === '0' || firstToken === '1') return '';
  const key = firstToken.toLowerCase().replace(/\s+/g, ' ');
  return POSITION_ALIASES[key] ?? firstToken.toUpperCase();
}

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

  // 1. Minimum starters check (allow 9-player shorthanded lineup as warning)
  const isShorthanded = activeBatters.length === rules.minStarters - 1;
  if (activeBatters.length < rules.minStarters - 1) {
    issues.push({
      severity: 'error',
      code: 'MIN_STARTERS',
      message: `Need at least ${rules.minStarters} batters in the lineup (9 minimum shorthanded; currently ${activeBatters.length}).`,
    });
  } else if (isShorthanded) {
    issues.push({
      severity: 'warning',
      code: 'SHORTHANDED_LINEUP',
      message: `Shorthanded lineup (9 batters): Softball Leinster allows starting with 9 players (5+4 split) with an automatic out in the 10th slot.`,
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
    const min12Required = isShorthanded ? Math.max(1, rules.minMale - 1) : rules.minMale;
    const min11Required = isShorthanded ? Math.max(1, rules.minFemale - 1) : rules.minFemale;
    if (bigBallCount < min12Required) {
      issues.push({
        severity: 'error',
        code: 'MIN_12_BALL',
        message: `Need at least ${min12Required} 12" batters (currently ${bigBallCount}x12" / ${smallBallCount}x11").`,
      });
    }
    if (smallBallCount < min11Required) {
      issues.push({
        severity: 'error',
        code: 'MIN_11_BALL',
        message: `Need at least ${min11Required} 11" batters (currently ${bigBallCount}x12" / ${smallBallCount}x11").`,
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

    for (let i = 0; i < doubled.length; i++) {
      const b = getEffectiveBall(doubled[i]);
      if (b && b === runBall) {
        runLen++;
      } else {
        runBall = b;
        runLen = 1;
      }
      if (runLen === maxRun + 1) {
        const isWrap = i >= n;
        const otherBall = b === '11' ? '12' : '11';
        const wrapTip =
          `Tip: In a 7:5 lineup, split the two extra ${b}" batters across two separate gaps instead of stacking both at #11-#12 before a ${b}" leadoff (e.g. ${b}, ${otherBall}, ${b}, ${otherBall}, ${b}, ${otherBall}, ${b}, ${b}, ${otherBall}, ${b}, ${b}, ${otherBall}), or lead off with a ${otherBall}" batter.`;
        const inlineTip = `Tip: Move a ${otherBall}" batter between them so no more than ${maxRun} consecutive ${b}" batters appear in a row.`;
        issues.push({
          severity: 'error',
          code: 'CONSECUTIVE_BALL_SIZE',
          message: isWrap
            ? `More than ${maxRun} consecutive ${b}" batters when wrapping from bottom of order back to #1. ${wrapTip}`
            : `More than ${maxRun} consecutive ${b}" batters around batting slot #${i + 1} (${doubled[i].display_name}). ${inlineTip}`,
        });
      }
    }
  }

  // 4. Defensive position duplicates, Section III.1.3 fielding split, & optional 2nd-half Swap validation
  const EXTRA_HITTER_POS = new Set(['DH', 'EH', 'EP']);
  // Per Softball Leinster 2026 Rules Section III.1.3: Pitcher counts as an infield position; Catcher is battery.
  const INFIELD_POS = new Set(['P', '1B', '2B', '3B', 'SS']);
  const OUTFIELD_POS = new Set(['LF', 'LCF', 'CF', 'RCF', 'RF', 'ROV']);

  const validateDefensePhase = (
    phaseLabel: string,
    getPos: (p: LineupPlayerInput) => string
  ) => {
    const prefix = phaseLabel ? `[${phaseLabel}] ` : '';
    const extraHitters = activeBatters.filter((p) => EXTRA_HITTER_POS.has(getPos(p)));
    if (extraHitters.length > 2) {
      issues.push({
        severity: 'error',
        code: 'MAX_DH',
        message: `${prefix}Too many DH/EH players (${extraHitters.length}). Maximum 2 allowed in a lineup.`,
      });
    }

    const defensiveSlots = activeBatters.filter((p) => {
      const pos = getPos(p);
      return pos && !EXTRA_HITTER_POS.has(pos);
    });

    if (defensiveSlots.length > 10) {
      issues.push({
        severity: 'error',
        code: 'TOO_MANY_FIELDERS',
        message: `${prefix}Too many fielders assigned (${defensiveSlots.length}). Maximum 10 defensive positions allowed; assign extra batters as EH or DH.`,
      });
    }

    const posCounts = new Map<string, string[]>();
    for (const p of defensiveSlots) {
      const pos = getPos(p);
      const arr = posCounts.get(pos) || [];
      arr.push(p.display_name);
      posCounts.set(pos, arr);
    }
    for (const [pos, names] of posCounts.entries()) {
      if (names.length > 1) {
        issues.push({
          severity: 'error',
          code: 'DUPLICATE_POSITION',
          message: `${prefix}Duplicate fielding position ${pos}: ${names.join(', ')}.`,
        });
      }
    }

    // Section III.1.2.1 & III.1.3: Fielding ball-size split (5x12" / 5x11") + min 2x11" infield & 2x11" outfield
    if (defensiveSlots.length >= 9 && unknownBallCount === 0) {
      const field11 = defensiveSlots.filter((p) => getEffectiveBall(p) === '11');
      const field12 = defensiveSlots.filter((p) => getEffectiveBall(p) === '12');

      if (defensiveSlots.length === 10 && (field11.length !== 5 || field12.length !== 5)) {
        issues.push({
          severity: 'error',
          code: 'FIELD_BALL_SPLIT',
          message: `${prefix}Fielding split must be 5x12" / 5x11" (currently ${field12.length}x12" / ${field11.length}x11" in the field).`,
        });
      }

      const infield11 = field11.filter((p) => INFIELD_POS.has(getPos(p))).length;
      const outfield11 = field11.filter((p) => OUTFIELD_POS.has(getPos(p))).length;
      const isShorthanded11 = defensiveSlots.length === 9 && field11.length === 4;

      if (infield11 < 2) {
        issues.push({
          severity: 'error',
          code: 'FIELD_INFIELD_11',
          message: `${prefix}Section III.1.3 requires at least 2x11" players in the infield (P, 1B, 2B, 3B, SS) (currently ${infield11}).`,
        });
      }
      const minOutfield11 = isShorthanded11 ? 1 : 2;
      if (outfield11 < minOutfield11) {
        issues.push({
          severity: 'error',
          code: 'FIELD_OUTFIELD_11',
          message: `${prefix}Section III.1.3 requires at least ${minOutfield11}x11" players in the outfield (currently ${outfield11}).`,
        });
      }
    }
  };

  validateDefensePhase('', (p) => normalizePosition(p.fielding_position));

  const hasAnySwap = activeBatters.some((p) => Boolean(normalizePosition(p.swap_position)));
  if (hasAnySwap) {
    validateDefensePhase('2nd Half / Swap', (p) => {
      const swap = normalizePosition(p.swap_position);
      return swap || normalizePosition(p.fielding_position);
    });
  }

  const unassigned = activeBatters.filter((p) => !normalizePosition(p.fielding_position));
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
