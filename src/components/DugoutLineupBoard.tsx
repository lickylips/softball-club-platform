import React, { useRef, useState } from 'react';
import { Download } from 'lucide-react';
import { normalizePosition } from '../lib/leinsterRules';

export interface BoardSlot {
  batting_order?: number;
  player_id: number;
  display_name: string;
  jersey_number?: string;
  ball_size?: string;
  role: 'starter' | 'eh' | 'bench' | string;
  fielding_position?: string;
  swap_position?: string;
  sub_inning?: number | null;
}

interface Props {
  title?: string;
  subtitle?: string;
  battingOrder: BoardSlot[];
  bench?: BoardSlot[];
  primaryColor?: string;
  darkColor?: string;
  accentColor?: string;
}

// Coordinates inside the 960x700 SVG dugout board (right field area x: 290..940, y: 70..670)
const POS_COORDS: Record<string, { x: number; y: number; label: string }> = {
  // Outfield (supports both 4-OF and 3-OF + ROV cleanly)
  LF: { x: 405, y: 215, label: 'LF' },
  LCF: { x: 525, y: 145, label: 'LCF' },
  CF: { x: 615, y: 128, label: 'CF' },
  RCF: { x: 705, y: 145, label: 'RCF' },
  RF: { x: 825, y: 215, label: 'RF' },
  ROV: { x: 615, y: 245, label: 'ROV' },
  // Infield
  SS: { x: 505, y: 315, label: 'SS' },
  '2B': { x: 725, y: 315, label: '2B' },
  '3B': { x: 445, y: 415, label: '3B' },
  '1B': { x: 785, y: 415, label: '1B' },
  P: { x: 615, y: 430, label: 'P' },
  C: { x: 615, y: 585, label: 'C' },
};

const EXTRA_HITTER_SET = new Set(['DH', 'EH', 'EP']);

function truncateName(name: string, max = 14): string {
  return name.length > max ? `${name.slice(0, max - 1)}…` : name;
}

export default function DugoutLineupBoard({
  title = 'Matchday Lineup',
  subtitle = '',
  battingOrder,
  bench = [],
  primaryColor = '#0A5C36',
  darkColor = '#063B22',
  accentColor = '#FFD700',
}: Props) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [phase, setPhase] = useState<'start' | 'swap'>('start');

  const activeBatters = battingOrder.filter((s) => s.role !== 'bench');
  const benchPlayers = [
    ...battingOrder.filter((s) => s.role === 'bench'),
    ...bench,
  ];

  const hasSwaps =
    activeBatters.some((s) => Boolean(normalizePosition(s.swap_position))) ||
    benchPlayers.some((s) => Boolean(normalizePosition(s.swap_position)));
  const activePhase = hasSwaps ? phase : 'start';
  const getActivePos = (slot: BoardSlot) => {
    if (activePhase === 'swap') {
      return normalizePosition(slot.swap_position) || normalizePosition(slot.fielding_position);
    }
    return normalizePosition(slot.fielding_position);
  };

  // Map defensive positions -> player(s)
  const fieldMap = new Map<string, BoardSlot>();
  const extraHitters: BoardSlot[] = [];

  for (const slot of activeBatters) {
    const pos = getActivePos(slot);
    if (!pos) continue;
    if (EXTRA_HITTER_SET.has(pos)) {
      extraHitters.push(slot);
    } else if (POS_COORDS[pos] && !fieldMap.has(pos)) {
      fieldMap.set(pos, slot);
    }
  }

  // In Swap phase, bench subs with a target position move onto the diamond (or EH)
  if (activePhase === 'swap') {
    for (const sub of benchPlayers) {
      const targetPos = normalizePosition(sub.swap_position);
      if (!targetPos) continue;
      if (EXTRA_HITTER_SET.has(targetPos)) {
        extraHitters.push(sub);
      } else if (POS_COORDS[targetPos]) {
        fieldMap.set(targetPos, sub);
      }
    }
  }

  // Decide which outfield slots to render as placeholders so the diamond stays uncluttered
  const usesFourOF = fieldMap.has('LCF') || fieldMap.has('RCF');
  const usesRoverOrCF = fieldMap.has('CF') || fieldMap.has('ROV');
  const visiblePositions = [
    'P',
    'C',
    '1B',
    '2B',
    '3B',
    'SS',
    'LF',
    'RF',
    ...(usesFourOF ? ['LCF', 'RCF'] : []),
    ...(usesRoverOrCF || !usesFourOF ? ['CF', 'ROV'] : []),
  ];

  const handleDownloadPng = () => {
    const svgEl = svgRef.current;
    if (!svgEl) return;
    const serializer = new XMLSerializer();
    const svgStr = serializer.serializeToString(svgEl);
    const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 1920;
      canvas.height = 1400;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const pngUrl = canvas.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = pngUrl;
        const suffix = activePhase === 'swap' ? '-2nd-half-swap' : '';
        a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}${suffix}-lineup-board.png`;
        a.click();
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  const displaySubtitle =
    activePhase === 'swap'
      ? `${subtitle ? `${subtitle} · ` : ''}2ND HALF / SWAP DEFENSE`
      : hasSwaps
        ? `${subtitle ? `${subtitle} · ` : ''}STARTING DEFENSE`
        : subtitle;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="club-heading text-lg font-bold" style={{ color: 'var(--club-primary)' }}>
            Dugout Diamond Board
          </h3>
          <p className="text-xs text-neutral-500">
            Live visual clipboard of batting order, defensive positions, Extra Hitters (DH/EH), and Bench.
          </p>
        </div>
        <div className="print:hidden flex flex-wrap items-center gap-2">
          {hasSwaps && (
            <div className="inline-flex rounded-lg border border-neutral-300 bg-neutral-100 p-0.5 text-xs font-bold">
              <button
                type="button"
                onClick={() => setPhase('start')}
                className={`px-2.5 py-1.5 rounded-md transition ${
                  activePhase === 'start' ? 'bg-white text-neutral-900 shadow-sm' : 'text-neutral-600 hover:text-neutral-900'
                }`}
              >
                Start (Inn 1-3)
              </button>
              <button
                type="button"
                onClick={() => setPhase('swap')}
                className={`px-2.5 py-1.5 rounded-md transition ${
                  activePhase === 'swap' ? 'bg-amber-400 text-neutral-950 shadow-sm' : 'text-neutral-600 hover:text-neutral-900'
                }`}
              >
                Swap (Inn 4-7)
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={handleDownloadPng}
            className="touch-target px-3.5 py-2 rounded-lg text-xs font-bold text-white inline-flex items-center gap-1.5 hover:opacity-90"
            style={{ backgroundColor: 'var(--club-primary)' }}
          >
            <Download size={14} /> Download PNG (WhatsApp)
          </button>
        </div>
      </div>

      <div className="w-full overflow-x-auto rounded-2xl shadow-md border border-neutral-200 bg-neutral-900/5">
        <svg
          ref={svgRef}
          viewBox="0 0 960 700"
          className="w-full h-auto min-w-[640px] block rounded-2xl"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            {/* Classic mowed grass checkerboard pattern */}
            <pattern id="grass-stripes" width="60" height="60" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="60" height="60" fill={primaryColor} />
              <rect width="30" height="30" fill={darkColor} fillOpacity="0.28" />
              <rect x="30" y="30" width="30" height="30" fill={darkColor} fillOpacity="0.28" />
            </pattern>
            <filter id="plate-shadow" x="-10%" y="-10%" width="120%" height="130%">
              <feDropShadow dx="0" dy="2" stdDeviation="2" floodColor="#000000" floodOpacity="0.3" />
            </filter>
          </defs>

          {/* Board Background */}
          <rect x="0" y="0" width="960" height="700" rx="22" fill="url(#grass-stripes)" />
          <rect x="6" y="6" width="948" height="688" rx="18" fill="none" stroke={accentColor} strokeWidth="3" strokeOpacity="0.55" />

          {/* Header Bar */}
          <rect x="285" y="18" width="645" height="52" rx="12" fill={darkColor} fillOpacity="0.72" />
          <text
            x="607"
            y="42"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="20"
            fontWeight="800"
            fontFamily="system-ui, -apple-system, sans-serif"
          >
            {title}
          </text>
          {displaySubtitle && (
            <text
              x="607"
              y="60"
              textAnchor="middle"
              fill={accentColor}
              fontSize="12"
              fontWeight="700"
              fontFamily="system-ui, -apple-system, sans-serif"
            >
              {displaySubtitle}
            </text>
          )}

          {/* Softbal Field Arc & Infield Dirt */}
          {/* Outfield Warning Arc */}
          <path
            d="M 335 375 A 285 285 0 0 1 895 375 L 615 570 Z"
            fill={darkColor}
            fillOpacity="0.22"
          />
          {/* Infield Dirt Cutout */}
          <path
            d="M 410 410 A 210 210 0 0 1 820 410 L 615 568 Z"
            fill="#E8A938"
            stroke="#FFFFFF"
            strokeWidth="3"
          />
          {/* Inner Grass Diamond */}
          <polygon
            points="615,275 745,405 615,535 485,405"
            fill={primaryColor}
            stroke="#FFFFFF"
            strokeWidth="3"
          />
          {/* Foul Lines */}
          <line x1="615" y1="565" x2="315" y2="330" stroke="#FFFFFF" strokeWidth="3.5" />
          <line x1="615" y1="565" x2="915" y2="330" stroke="#FFFFFF" strokeWidth="3.5" />

          {/* Pitcher's Circle & Rubber */}
          <circle cx="615" cy="405" r="24" fill="#E8A938" stroke="#FFFFFF" strokeWidth="2" />
          <rect x="605" y="402" width="20" height="5" rx="1" fill="#FFFFFF" />

          {/* Bases (1B, 2B, 3B, Home) */}
          <rect x="608" y="268" width="14" height="14" transform="rotate(45 615 275)" fill="#FFFFFF" />
          <rect x="738" y="398" width="14" height="14" transform="rotate(45 745 405)" fill="#FFFFFF" />
          <rect x="478" y="398" width="14" height="14" transform="rotate(45 485 405)" fill="#FFFFFF" />
          {/* Home Plate Circle */}
          <circle cx="615" cy="555" r="22" fill="#E8A938" stroke="#FFFFFF" strokeWidth="2.5" />
          <polygon points="608,548 622,548 622,556 615,563 608,556" fill="#FFFFFF" />

          {/* Left Column: Batting Order */}
          <text
            x="140"
            y="42"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="20"
            fontWeight="800"
            fontFamily="system-ui, -apple-system, sans-serif"
          >
            Batting Order
          </text>

          {Array.from({ length: Math.max(12, activeBatters.length) }).map((_, idx) => {
            const slot = activeBatters[idx];
            const y = 58 + idx * 42;
            const pos = slot ? getActivePos(slot) : '';
            return (
              <g key={idx} transform={`translate(22, ${y})`}>
                {/* Gold Order Pill */}
                <rect x="0" y="0" width="32" height="34" rx="7" fill={accentColor} />
                <text
                  x="16"
                  y="23"
                  textAnchor="middle"
                  fill="#111827"
                  fontSize="15"
                  fontWeight="900"
                  fontFamily="system-ui, -apple-system, sans-serif"
                >
                  {idx + 1}
                </text>
                {/* White Magnetic Nameplate */}
                <rect
                  x="38"
                  y="0"
                  width="200"
                  height="34"
                  rx="7"
                  fill={slot ? '#FFFFFF' : 'rgba(255,255,255,0.22)'}
                  filter={slot ? 'url(#plate-shadow)' : undefined}
                />
                {slot && (
                  <>
                    <text
                      x="48"
                      y="22"
                      fill="#111827"
                      fontSize="14"
                      fontWeight="800"
                      fontFamily="system-ui, -apple-system, sans-serif"
                    >
                      {truncateName(slot.display_name, 14)}
                    </text>
                    {slot.ball_size && (
                      <text
                        x="186"
                        y="21"
                        textAnchor="end"
                        fill="#6B7280"
                        fontSize="11"
                        fontWeight="700"
                        fontFamily="system-ui, -apple-system, sans-serif"
                      >
                        {slot.ball_size}&quot;
                      </text>
                    )}
                    {pos && (
                      <>
                        <rect x="193" y="6" width="38" height="22" rx="5" fill={primaryColor} />
                        <text
                          x="212"
                          y="21"
                          textAnchor="middle"
                          fill="#FFFFFF"
                          fontSize="11"
                          fontWeight="800"
                          fontFamily="system-ui, -apple-system, sans-serif"
                        >
                          {pos}
                        </text>
                      </>
                    )}
                  </>
                )}
              </g>
            );
          })}

          {/* Defensive Position Nameplates on the Diamond */}
          {visiblePositions.map((posKey) => {
            const coord = POS_COORDS[posKey];
            if (!coord) return null;
            const player = fieldMap.get(posKey);
            const plateW = 132;
            const plateH = 34;
            const x = coord.x - plateW / 2;
            const y = coord.y - plateH / 2;

            return (
              <g key={posKey} transform={`translate(${x}, ${y})`}>
                {player ? (
                  <>
                    <rect
                      x="0"
                      y="0"
                      width={plateW}
                      height={plateH}
                      rx="7"
                      fill="#FFFFFF"
                      filter="url(#plate-shadow)"
                    />
                    <rect x="0" y="0" width="34" height={plateH} rx="7" fill={accentColor} />
                    <rect x="26" y="0" width="8" height={plateH} fill={accentColor} />
                    <text
                      x="17"
                      y="22"
                      textAnchor="middle"
                      fill="#111827"
                      fontSize="12"
                      fontWeight="900"
                      fontFamily="system-ui, -apple-system, sans-serif"
                    >
                      {coord.label}
                    </text>
                    <text
                      x="83"
                      y="22"
                      textAnchor="middle"
                      fill="#111827"
                      fontSize="13"
                      fontWeight="800"
                      fontFamily="system-ui, -apple-system, sans-serif"
                    >
                      {truncateName(player.display_name, 11)}
                    </text>
                  </>
                ) : (
                  <>
                    <rect
                      x="16"
                      y="3"
                      width={plateW - 32}
                      height={plateH - 6}
                      rx="6"
                      fill={darkColor}
                      fillOpacity="0.45"
                      stroke="#FFFFFF"
                      strokeOpacity="0.45"
                      strokeDasharray="4 3"
                    />
                    <text
                      x={plateW / 2}
                      y="21"
                      textAnchor="middle"
                      fill="#FFFFFF"
                      fillOpacity="0.8"
                      fontSize="12"
                      fontWeight="700"
                      fontFamily="system-ui, -apple-system, sans-serif"
                    >
                      {coord.label}
                    </text>
                  </>
                )}
              </g>
            );
          })}

          {/* Bottom-Left Column: Extra Hitters (DH / EH) */}
          <g transform="translate(295, 520)">
            <text
              x="90"
              y="0"
              textAnchor="middle"
              fill={accentColor}
              fontSize="15"
              fontWeight="800"
              fontFamily="system-ui, -apple-system, sans-serif"
            >
              Extra Hitters (DH / EH)
            </text>
            {[0, 1].map((i) => {
              const eh = extraHitters[i];
              const y = 12 + i * 44;
              return (
                <g key={i} transform={`translate(0, ${y})`}>
                  <rect
                    x="0"
                    y="0"
                    width="180"
                    height="36"
                    rx="7"
                    fill={eh ? '#FFFFFF' : 'rgba(255,255,255,0.2)'}
                    filter={eh ? 'url(#plate-shadow)' : undefined}
                  />
                  {eh ? (
                    <>
                      <rect x="0" y="0" width="38" height="36" rx="7" fill={accentColor} />
                      <text
                        x="19"
                        y="23"
                        textAnchor="middle"
                        fill="#111827"
                        fontSize="12"
                        fontWeight="900"
                        fontFamily="system-ui, -apple-system, sans-serif"
                      >
                        {normalizePosition(eh.fielding_position) || 'DH'}
                      </text>
                      <text
                        x="108"
                        y="23"
                        textAnchor="middle"
                        fill="#111827"
                        fontSize="14"
                        fontWeight="800"
                        fontFamily="system-ui, -apple-system, sans-serif"
                      >
                        {truncateName(eh.display_name, 14)}
                      </text>
                    </>
                  ) : (
                    <text
                      x="90"
                      y="23"
                      textAnchor="middle"
                      fill="#FFFFFF"
                      fillOpacity="0.6"
                      fontSize="12"
                      fontWeight="600"
                      fontFamily="system-ui, -apple-system, sans-serif"
                    >
                      Open DH / EH Slot
                    </text>
                  )}
                </g>
              );
            })}
          </g>

          {/* Bottom-Right Column: Bench / Subs */}
          <g transform="translate(745, 520)">
            <text
              x="90"
              y="0"
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="15"
              fontWeight="800"
              fontFamily="system-ui, -apple-system, sans-serif"
            >
              Bench / Subs
            </text>
            {[0, 1, 2].map((i) => {
              const sub = benchPlayers[i];
              const y = 12 + i * 44;
              return (
                <g key={i} transform={`translate(0, ${y})`}>
                  <rect
                    x="0"
                    y="0"
                    width="180"
                    height="36"
                    rx="7"
                    fill={sub ? '#FFFFFF' : 'rgba(255,255,255,0.2)'}
                    filter={sub ? 'url(#plate-shadow)' : undefined}
                  />
                  {sub ? (
                    (() => {
                      const subPos = normalizePosition(sub.swap_position);
                      const subBadge = [
                        subPos,
                        sub.sub_inning ? `I${sub.sub_inning}` : '',
                      ]
                        .filter(Boolean)
                        .join('·');
                      return subBadge ? (
                        <>
                          <text
                            x="10"
                            y="23"
                            fill="#111827"
                            fontSize="13"
                            fontWeight="800"
                            fontFamily="system-ui, -apple-system, sans-serif"
                          >
                            {truncateName(sub.display_name, 11)}
                          </text>
                          <rect x="116" y="7" width="56" height="22" rx="5" fill={accentColor} />
                          <text
                            x="144"
                            y="22"
                            textAnchor="middle"
                            fill="#111827"
                            fontSize="10"
                            fontWeight="900"
                            fontFamily="system-ui, -apple-system, sans-serif"
                          >
                            {subBadge}
                          </text>
                        </>
                      ) : (
                        <text
                          x="90"
                          y="23"
                          textAnchor="middle"
                          fill="#111827"
                          fontSize="14"
                          fontWeight="800"
                          fontFamily="system-ui, -apple-system, sans-serif"
                        >
                          {truncateName(sub.display_name, 15)}
                          {sub.ball_size ? ` (${sub.ball_size}")` : ''}
                        </text>
                      );
                    })()
                  ) : (
                    <text
                      x="90"
                      y="23"
                      textAnchor="middle"
                      fill="#FFFFFF"
                      fillOpacity="0.55"
                      fontSize="12"
                      fontWeight="600"
                      fontFamily="system-ui, -apple-system, sans-serif"
                    >
                      Bench
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        </svg>
      </div>
    </div>
  );
}
