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
  'EH',
] as const;

export function validateSoftballLeinsterLineup(
  battingOrder: LineupPlayerInput[]
): LineupValidationResult {
  const rules = clubConfig.league;
  const activeBatters = battingOrder.filter((p) => p.role !== 'bench');
  const issues: ValidationIssue[] = [];

  const maleCount = activeBatters.filter((p) => p.gender === 'M').length;
  const femaleCount = activeBatters.filter((p) => p.gender === 'F').length;
  const unknownGenderCount = activeBatters.filter((p) => p.gender !== 'M' && p.gender !== 'F').length;

  const smallBallCount = activeBatters.filter(
    (p) => p.ball_size === '11' || (!p.ball_size && p.gender === 'F')
  ).length;
  const bigBallCount = activeBatters.filter(
    (p) => p.ball_size === '12' || (!p.ball_size && p.gender === 'M')
  ).length;

  // 1. Minimum starters check
  if (activeBatters.length < rules.minStarters) {
    issues.push({
      severity: 'error',
      code: 'MIN_STARTERS',
      message: `Need at least ${rules.minStarters} batters in the lineup (currently ${activeBatters.length}).`,
    });
  }

  // 2. Co-ed gender split check
  if (unknownGenderCount > 0) {
    issues.push({
      severity: 'warning',
      code: 'MISSING_GENDER',
      message: `${unknownGenderCount} player(s) are missing M/F metadata. Set gender in /admin -> Roster for full rule validation.`,
    });
  } else {
    if (maleCount < rules.minMale) {
      issues.push({
        severity: 'error',
        code: 'MIN_MALE',
        message: `Need at least ${rules.minMale} male players (currently ${maleCount}M / ${femaleCount}F).`,
      });
    }
    if (femaleCount < rules.minFemale) {
      issues.push({
        severity: 'error',
        code: 'MIN_FEMALE',
        message: `Need at least ${rules.minFemale} female players (currently ${maleCount}M / ${femaleCount}F).`,
      });
    }
  }

  // 3. Consecutive same-gender batters check (including wrap-around from bottom to top!)
  if (activeBatters.length >= 3 && unknownGenderCount === 0) {
    const maxRun = rules.maxConsecutiveSameGender || 2;
    const n = activeBatters.length;
    const doubled = [...activeBatters, ...activeBatters.slice(0, maxRun)];
    let runGender = '';
    let runLen = 0;
    let flaggedWrap = false;

    for (let i = 0; i < doubled.length; i++) {
      const g = doubled[i].gender;
      if (g && g === runGender) {
        runLen++;
      } else {
        runGender = g;
        runLen = 1;
      }
      if (runLen > maxRun && !flaggedWrap) {
        const isWrap = i >= n;
        issues.push({
          severity: 'error',
          code: 'CONSECUTIVE_GENDER',
          message: isWrap
            ? `More than ${maxRun} consecutive ${g} batters when wrapping from bottom of order back to #1.`
            : `More than ${maxRun} consecutive ${g} batters around batting slot #${i + 1} (${doubled[i].display_name}).`,
        });
        flaggedWrap = true;
      }
    }
  }

  // 4. Defensive position duplicates / missing positions (excluding EH)
  const defensiveSlots = activeBatters.filter(
    (p) => p.fielding_position && p.fielding_position !== 'EH'
  );
  const posCounts = new Map<string, string[]>();
  for (const p of defensiveSlots) {
    const arr = posCounts.get(p.fielding_position) || [];
    arr.push(p.display_name);
    posCounts.set(p.fielding_position, arr);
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
