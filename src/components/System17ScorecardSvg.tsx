import React from 'react';
import { Printer } from 'lucide-react';
import type {
  OpponentBoxTotals,
  PlayerBoxLine,
  ScorecardBatter,
  System17Cell,
} from '../lib/scorekeeperEngine';

interface Props {
  teamLabel: string;
  subtitle?: string;
  lineup: ScorecardBatter[];
  initialLineup?: ScorecardBatter[];
  cells: System17Cell[];
  maxInning: number;
  inningRuns: Record<number, number>;
  boxRows?: PlayerBoxLine[];
  oppTotals?: OpponentBoxTotals;
  primaryColor?: string;
  accentColor?: string;
}

function DiamondCell({
  cell,
  primaryColor,
  accentColor,
}: {
  cell?: System17Cell;
  primaryColor: string;
  accentColor: string;
}) {
  if (!cell) {
    return (
      <svg viewBox="0 0 64 56" className="w-16 h-14 block mx-auto">
        <polygon
          points="32,8 52,28 32,48 12,28"
          fill="none"
          stroke="#D4D4D8"
          strokeWidth="1.2"
          strokeDasharray="2 2"
        />
      </svg>
    );
  }

  const b = cell.basesReached;
  const scored = cell.scored || b >= 4;

  return (
    <svg viewBox="0 0 64 56" className="w-16 h-14 block mx-auto">
      {/* Base diamond outline */}
      <polygon
        points="32,8 52,28 32,48 12,28"
        fill={scored ? accentColor : 'none'}
        fillOpacity={scored ? 0.45 : 0}
        stroke="#D4D4D8"
        strokeWidth="1.2"
      />
      {/* Drawn base paths (Home -> 1B -> 2B -> 3B -> Home) */}
      {b >= 1 && (
        <line x1="32" y1="48" x2="52" y2="28" stroke={primaryColor} strokeWidth="3" strokeLinecap="round" />
      )}
      {b >= 2 && (
        <line x1="52" y1="28" x2="32" y2="8" stroke={primaryColor} strokeWidth="3" strokeLinecap="round" />
      )}
      {b >= 3 && (
        <line x1="32" y1="8" x2="12" y2="28" stroke={primaryColor} strokeWidth="3" strokeLinecap="round" />
      )}
      {b >= 4 && (
        <line x1="12" y1="28" x2="32" y2="48" stroke={primaryColor} strokeWidth="3" strokeLinecap="round" />
      )}

      {/* Center notation */}
      <text
        x="32"
        y="31"
        textAnchor="middle"
        fill={scored ? '#111827' : '#1F2937'}
        fontSize={cell.notation.length > 4 ? '9' : '11'}
        fontWeight="900"
        fontFamily="system-ui, -apple-system, sans-serif"
      >
        {cell.notation}
      </text>

      {/* Circled Out Number in bottom-right corner */}
      {cell.outNumber && (
        <g transform="translate(52, 44)">
          <circle cx="0" cy="0" r="8" fill="#FFFFFF" stroke="#B91C1C" strokeWidth="1.6" />
          <text
            x="0"
            y="3.5"
            textAnchor="middle"
            fill="#B91C1C"
            fontSize="10"
            fontWeight="900"
            fontFamily="system-ui, -apple-system, sans-serif"
          >
            {cell.outNumber}
          </text>
        </g>
      )}
    </svg>
  );
}

export default function System17ScorecardSvg({
  teamLabel,
  subtitle = '',
  lineup,
  initialLineup,
  cells,
  maxInning,
  inningRuns,
  boxRows,
  oppTotals,
  primaryColor = '#0A5C36',
  accentColor = '#FFD700',
}: Props) {
  const innings = Array.from({ length: Math.max(7, maxInning) }, (_, i) => i + 1);

  // Map (slotIdx, playerId, inning) -> list of cells, plus fallback (slotIdx, inning)
  const cellMap = new Map<string, System17Cell[]>();
  for (const c of cells) {
    const key = `${c.slotIdx}-${c.playerId}-${c.inning}`;
    const arr = cellMap.get(key) || [];
    arr.push(c);
    cellMap.set(key, arr);
  }

  const boxByPlayer = new Map<number, PlayerBoxLine>();
  if (boxRows) {
    for (const r of boxRows) boxByPlayer.set(r.player_id, r);
  }

  // Build display rows per batting slot, preserving subbed-out starters AND showing mid-game subs underneath
  const displayRows: Array<{ slotIdx: number; batter: ScorecardBatter; isSubRow: boolean }> = [];
  const slotCount = Math.max(lineup.length, initialLineup?.length || 0);
  for (let slotIdx = 0; slotIdx < slotCount; slotIdx++) {
    const starter = initialLineup?.[slotIdx] || lineup[slotIdx];
    const current = lineup[slotIdx];
    const seenIds = new Set<number>();

    if (starter) {
      displayRows.push({ slotIdx, batter: starter, isSubRow: false });
      seenIds.add(starter.player_id);
    }

    // Any other player who batted in this slot (mid-game subs)
    for (const c of cells) {
      if (c.slotIdx === slotIdx && !seenIds.has(c.playerId)) {
        seenIds.add(c.playerId);
        const boxInfo = boxByPlayer.get(c.playerId);
        displayRows.push({
          slotIdx,
          batter: {
            player_id: c.playerId,
            display_name: boxInfo?.display_name || c.batterName,
            position: boxInfo?.position || '',
            started_on_bench: 1,
          },
          isSubRow: true,
        });
      }
    }

    if (current && !seenIds.has(current.player_id)) {
      seenIds.add(current.player_id);
      displayRows.push({ slotIdx, batter: current, isSubRow: true });
    }
  }

  const teamTotals = boxRows
    ? boxRows.reduce(
        (acc, r) => ({
          ab: acc.ab + r.ab,
          r: acc.r + r.r,
          h: acc.h + r.h,
          singles: acc.singles + r.singles,
          doubles: acc.doubles + r.doubles,
          triples: acc.triples + r.triples,
          hr: acc.hr + r.hr,
          rbi: acc.rbi + r.rbi,
          bb: acc.bb + r.bb,
          k: acc.k + r.k,
        }),
        { ab: 0, r: 0, h: 0, singles: 0, doubles: 0, triples: 0, hr: 0, rbi: 0, bb: 0, k: 0 }
      )
    : oppTotals || { ab: 0, r: 0, h: 0, singles: 0, doubles: 0, triples: 0, hr: 0, rbi: 0, bb: 0, k: 0 };

  return (
    <div className="bg-white rounded-xl border border-neutral-200 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="club-heading text-lg font-bold" style={{ color: primaryColor }}>
            System 17 Scorecard · {teamLabel}
          </h3>
          {subtitle && <p className="text-xs text-neutral-500">{subtitle}</p>}
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="print:hidden px-3 py-1.5 rounded-lg border border-neutral-300 bg-white text-xs font-bold inline-flex items-center gap-1.5 hover:bg-neutral-50"
        >
          <Printer size={14} /> Print / Save PDF
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse border border-neutral-300 text-xs">
          <thead>
            <tr className="bg-neutral-100 text-neutral-700 uppercase">
              <th className="border border-neutral-300 px-2 py-1.5 text-left min-w-[140px]">Batter</th>
              <th className="border border-neutral-300 px-1.5 py-1.5 text-center w-10">Pos</th>
              {innings.map((inn) => (
                <th key={inn} className="border border-neutral-300 px-1 py-1.5 text-center w-16">
                  {inn}
                </th>
              ))}
              {boxRows && (
                <>
                  <th className="border border-neutral-300 px-1.5 py-1.5 text-center">AB</th>
                  <th className="border border-neutral-300 px-1.5 py-1.5 text-center">R</th>
                  <th className="border border-neutral-300 px-1.5 py-1.5 text-center">H</th>
                  <th className="border border-neutral-300 px-1.5 py-1.5 text-center">HR</th>
                  <th className="border border-neutral-300 px-1.5 py-1.5 text-center">RBI</th>
                  <th className="border border-neutral-300 px-1.5 py-1.5 text-center">BB</th>
                </>
              )}
            </tr>
          </thead>
          <tbody>
            {displayRows.map(({ slotIdx, batter, isSubRow }) => {
              const line = boxByPlayer.get(batter.player_id);
              return (
                <tr
                  key={`${slotIdx}-${batter.player_id}`}
                  className={isSubRow ? 'bg-amber-50/40 hover:bg-amber-50/70' : 'hover:bg-neutral-50/50'}
                >
                  <td className="border border-neutral-300 px-2 py-1 font-bold text-neutral-900">
                    {isSubRow ? (
                      <span className="text-amber-700 font-mono mr-1.5 text-[10px]">↳ SUB</span>
                    ) : (
                      <span className="text-neutral-400 font-mono mr-1.5">{slotIdx + 1}.</span>
                    )}
                    {batter.display_name}
                    {batter.ball_size && (
                      <span className="ml-1 text-[10px] font-normal text-neutral-500">
                        ({batter.ball_size}&quot;)
                      </span>
                    )}
                  </td>
                  <td className="border border-neutral-300 px-1.5 py-1 text-center font-semibold text-neutral-600">
                    {batter.position || '-'}
                  </td>
                  {innings.map((inn) => {
                    const list = cellMap.get(`${slotIdx}-${batter.player_id}-${inn}`) || [];
                    return (
                      <td key={inn} className="border border-neutral-300 p-0.5 align-middle">
                        {list.length <= 1 ? (
                          <DiamondCell
                            cell={list[0]}
                            primaryColor={primaryColor}
                            accentColor={accentColor}
                          />
                        ) : (
                          <div className="flex items-center justify-center gap-0.5">
                            {list.map((c) => (
                              <DiamondCell
                                key={c.playId}
                                cell={c}
                                primaryColor={primaryColor}
                                accentColor={accentColor}
                              />
                            ))}
                          </div>
                        )}
                      </td>
                    );
                  })}
                  {boxRows && (
                    <>
                      <td className="border border-neutral-300 px-1.5 py-1 text-center">{line?.ab ?? 0}</td>
                      <td className="border border-neutral-300 px-1.5 py-1 text-center font-bold">{line?.r ?? 0}</td>
                      <td className="border border-neutral-300 px-1.5 py-1 text-center font-bold">{line?.h ?? 0}</td>
                      <td className="border border-neutral-300 px-1.5 py-1 text-center">{line?.hr ?? 0}</td>
                      <td className="border border-neutral-300 px-1.5 py-1 text-center">{line?.rbi ?? 0}</td>
                      <td className="border border-neutral-300 px-1.5 py-1 text-center">{line?.bb ?? 0}</td>
                    </>
                  )}
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="bg-neutral-100 font-extrabold text-neutral-900">
              <td colSpan={2} className="border border-neutral-300 px-2 py-1.5">
                Inning Runs
              </td>
              {innings.map((inn) => (
                <td key={inn} className="border border-neutral-300 px-1 py-1.5 text-center">
                  {inningRuns[inn] ?? 0}
                </td>
              ))}
              {boxRows && (
                <>
                  <td className="border border-neutral-300 px-1.5 py-1.5 text-center">{teamTotals.ab}</td>
                  <td className="border border-neutral-300 px-1.5 py-1.5 text-center">{teamTotals.r}</td>
                  <td className="border border-neutral-300 px-1.5 py-1.5 text-center">{teamTotals.h}</td>
                  <td className="border border-neutral-300 px-1.5 py-1.5 text-center">{teamTotals.hr}</td>
                  <td className="border border-neutral-300 px-1.5 py-1.5 text-center">{teamTotals.rbi}</td>
                  <td className="border border-neutral-300 px-1.5 py-1.5 text-center">{teamTotals.bb}</td>
                </>
              )}
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
