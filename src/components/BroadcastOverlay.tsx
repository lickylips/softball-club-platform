import React, { useEffect, useState } from 'react';

interface LiveOverlayPayload {
  club: {
    name: string;
    primary: string;
    dark: string;
    accent: string;
    logoPath: string;
  };
  event: {
    id: number;
    slug: string;
    title: string;
    venue: string;
    start_time: string;
    status: string;
    is_home: boolean;
    team_name: string;
    team_abbr: string;
    team_logo_url: string;
    opponent_name: string;
    opponent_abbr: string;
    opponent_logo_url: string;
  };
  live: {
    hasScorecard: boolean;
    status: 'pregame' | 'in_progress' | 'final';
    inning: number;
    half: 'top' | 'bottom';
    battingSide: 'us' | 'opp';
    outs: number;
    balls: number;
    strikes: number;
    runsFor: number;
    runsAgainst: number;
    hitsFor: number;
    hitsAgainst: number;
    bases: [
      { name: string } | null,
      { name: string } | null,
      { name: string } | null,
    ];
    nowBatting: {
      slot: number;
      display_name: string;
      jersey_number: string;
      ball_size: string;
      position: string;
      today: { ab: number; h: number; hr: number; rbi: number; bb: number } | null;
    } | null;
    onDeck: {
      slot: number;
      display_name: string;
      jersey_number: string;
      ball_size: string;
    } | null;
    defensivePositions: Array<{ position: string; display_name: string; jersey_number: string }>;
    lastPlayText: string;
    updatedAt: string | null;
  };
}

interface Props {
  eventId: string;
  initialLayout: 'bug' | 'bar';
  initialPos: 'bottom-left' | 'top-left' | 'top-right' | 'bottom-right';
  initialDefense: boolean;
  isPreview: boolean;
}

const DEFENSE_COORDS: Record<string, { x: number; y: number }> = {
  P: { x: 110, y: 112 },
  C: { x: 110, y: 158 },
  '1B': { x: 158, y: 110 },
  '2B': { x: 138, y: 78 },
  SS: { x: 82, y: 78 },
  '3B': { x: 62, y: 110 },
  LF: { x: 42, y: 52 },
  LCF: { x: 82, y: 30 },
  CF: { x: 110, y: 24 },
  RCF: { x: 138, y: 30 },
  RF: { x: 178, y: 52 },
  ROV: { x: 110, y: 56 },
};

function shortName(full: string): string {
  const parts = full.trim().split(/\s+/);
  if (parts.length <= 1) return full.slice(0, 10);
  return `${parts[0].slice(0, 8)} ${parts[1][0]}.`;
}

export default function BroadcastOverlay({
  eventId,
  initialLayout,
  initialPos,
  initialDefense,
  isPreview,
}: Props) {
  const [data, setData] = useState<LiveOverlayPayload | null>(null);
  const [layout, setLayout] = useState<'bug' | 'bar'>(initialLayout);
  const [pos, setPos] = useState<'bottom-left' | 'top-left' | 'top-right' | 'bottom-right'>(initialPos);
  const [showDefense, setShowDefense] = useState(initialDefense);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    const poll = async () => {
      try {
        const res = await fetch(`/api/live/${eventId}.json`, { cache: 'no-store' });
        if (!res.ok) return;
        const json = (await res.json()) as LiveOverlayPayload;
        if (active) setData(json);
      } catch {
        // retry on next tick
      }
    };
    poll();
    const timer = setInterval(poll, 2500);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [eventId]);

  const buildCleanStreamUrl = () => {
    if (typeof window === 'undefined') return '';
    const u = new URL(`/overlay/${eventId}`, window.location.origin);
    if (layout !== 'bug') u.searchParams.set('layout', layout);
    if (pos !== 'bottom-left') u.searchParams.set('pos', pos);
    if (showDefense) u.searchParams.set('defense', '1');
    return u.toString();
  };

  const copyStreamUrl = async () => {
    const url = buildCleanStreamUrl();
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // ignore
    }
  };

  if (!data) {
    return isPreview ? (
      <div className="min-h-screen flex items-center justify-center bg-neutral-900 text-white text-sm font-semibold">
        Loading live broadcast overlay...
      </div>
    ) : null;
  }

  const { club, event, live } = data;
  const awayTeam = event.is_home
    ? { name: event.opponent_name, abbr: event.opponent_abbr, logo: event.opponent_logo_url, runs: live.runsAgainst, batting: live.battingSide === 'opp' }
    : { name: event.team_name, abbr: event.team_abbr, logo: event.team_logo_url, runs: live.runsFor, batting: live.battingSide === 'us' };
  const homeTeam = event.is_home
    ? { name: event.team_name, abbr: event.team_abbr, logo: event.team_logo_url, runs: live.runsFor, batting: live.battingSide === 'us' }
    : { name: event.opponent_name, abbr: event.opponent_abbr, logo: event.opponent_logo_url, runs: live.runsAgainst, batting: live.battingSide === 'opp' };

  const posClasses: Record<typeof pos, string> = {
    'bottom-left': 'bottom-5 left-5',
    'top-left': 'top-5 left-5',
    'top-right': 'top-5 right-5',
    'bottom-right': 'bottom-5 right-5',
  };

  const defenseCorner = pos.endsWith('left') ? 'bottom-5 right-5' : 'bottom-5 left-5';
  const shouldRenderDefense =
    showDefense &&
    live.defensivePositions.length > 0 &&
    (isPreview || live.battingSide === 'opp');

  const todayLine = live.nowBatting?.today
    ? `${live.nowBatting.today.h}-${live.nowBatting.today.ab}${
        live.nowBatting.today.hr > 0 ? `, ${live.nowBatting.today.hr} HR` : ''
      }${live.nowBatting.today.rbi > 0 ? `, ${live.nowBatting.today.rbi} RBI` : ''}`
    : '';

  const MiniDiamond = ({ size = 56 }: { size?: number }) => (
    <svg viewBox="0 0 68 56" style={{ width: size, height: Math.round((size * 56) / 68) }} className="shrink-0">
      {/* 2B */}
      <rect
        x="27"
        y="6"
        width="14"
        height="14"
        transform="rotate(45 34 13)"
        fill={live.bases[1] ? club.accent : 'rgba(255,255,255,0.18)'}
        stroke={live.bases[1] ? '#FFFFFF' : 'rgba(255,255,255,0.45)'}
        strokeWidth="1.5"
      />
      {/* 3B */}
      <rect
        x="11"
        y="22"
        width="14"
        height="14"
        transform="rotate(45 18 29)"
        fill={live.bases[2] ? club.accent : 'rgba(255,255,255,0.18)'}
        stroke={live.bases[2] ? '#FFFFFF' : 'rgba(255,255,255,0.45)'}
        strokeWidth="1.5"
      />
      {/* 1B */}
      <rect
        x="43"
        y="22"
        width="14"
        height="14"
        transform="rotate(45 50 29)"
        fill={live.bases[0] ? club.accent : 'rgba(255,255,255,0.18)'}
        stroke={live.bases[0] ? '#FFFFFF' : 'rgba(255,255,255,0.45)'}
        strokeWidth="1.5"
      />
    </svg>
  );

  return (
    <div
      className="relative w-screen h-screen overflow-hidden select-none"
      style={
        isPreview
          ? {
              background:
                'radial-gradient(circle at 50% 60%, #1b5e38 0%, #0b2e1b 70%, #05180e 100%)',
            }
          : { background: 'transparent' }
      }
    >
      {/* Preview Mode Toolbar (Hidden in clean streaming URL) */}
      {isPreview && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-neutral-950/90 backdrop-blur-md text-white border border-white/15 rounded-2xl px-4 py-3 shadow-2xl flex flex-wrap items-center gap-3 max-w-[95vw]">
          <div className="text-xs font-extrabold uppercase tracking-wider text-amber-400">
            Overlay Preview
          </div>
          <div className="flex items-center gap-1 text-xs">
            <button
              type="button"
              onClick={() => setLayout('bug')}
              className={`px-2.5 py-1 rounded-lg font-bold ${
                layout === 'bug' ? 'bg-amber-400 text-neutral-950' : 'bg-white/10 hover:bg-white/20'
              }`}
            >
              Scorebug
            </button>
            <button
              type="button"
              onClick={() => setLayout('bar')}
              className={`px-2.5 py-1 rounded-lg font-bold ${
                layout === 'bar' ? 'bg-amber-400 text-neutral-950' : 'bg-white/10 hover:bg-white/20'
              }`}
            >
              Bottom Bar
            </button>
          </div>
          {layout === 'bug' && (
            <select
              value={pos}
              onChange={(e) => setPos(e.target.value as typeof pos)}
              className="bg-white/10 border border-white/20 rounded-lg px-2 py-1 text-xs font-semibold text-white"
            >
              <option value="bottom-left" className="text-black">Bottom Left</option>
              <option value="top-left" className="text-black">Top Left</option>
              <option value="top-right" className="text-black">Top Right</option>
              <option value="bottom-right" className="text-black">Bottom Right</option>
            </select>
          )}
          <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={showDefense}
              onChange={(e) => setShowDefense(e.target.checked)}
              className="rounded"
            />
            Show Defense Diamond
          </label>
          <button
            type="button"
            onClick={copyStreamUrl}
            className="px-3 py-1.5 rounded-lg text-xs font-extrabold text-neutral-950"
            style={{ backgroundColor: club.accent }}
          >
            {copied ? 'Copied Transparent URL!' : 'Copy Stream URL'}
          </button>
        </div>
      )}

      {/* Main Broadcast Scorebug (Corner Layout) */}
      {layout === 'bug' ? (
        <div className={`fixed ${posClasses[pos]} z-20 flex flex-col gap-1.5 max-w-[440px]`}>
          {live.lastPlayText && (
            <div
              className="self-start px-3 py-1 rounded-full text-[11px] font-extrabold tracking-wide shadow-lg border border-white/15"
              style={{ backgroundColor: 'rgba(6, 43, 25, 0.92)', color: club.accent }}
            >
              LAST: <span className="text-white font-bold">{live.lastPlayText}</span>
            </div>
          )}

          <div
            className="rounded-xl overflow-hidden shadow-2xl border border-white/20 text-white"
            style={{ backgroundColor: 'rgba(10, 24, 17, 0.92)' }}
          >
            {/* Top accent bar */}
            <div className="h-1 w-full" style={{ backgroundColor: club.accent }} />

            <div className="flex items-stretch divide-x divide-white/10">
              {/* Away & Home Scores */}
              <div className="min-w-[175px] divide-y divide-white/10">
                {[awayTeam, homeTeam].map((tm, i) => (
                  <div
                    key={i}
                    className="px-3 py-1.5 flex items-center justify-between gap-2.5"
                    style={
                      tm.batting && live.status === 'in_progress'
                        ? { backgroundColor: 'rgba(255, 215, 0, 0.12)' }
                        : undefined
                    }
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {tm.logo ? (
                        <img
                          src={tm.logo}
                          alt={tm.abbr}
                          className="w-5 h-5 rounded-full bg-white object-contain p-0.5 shrink-0"
                        />
                      ) : (
                        <span
                          className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-black shrink-0"
                          style={{ backgroundColor: club.primary }}
                        >
                          {tm.abbr.slice(0, 2)}
                        </span>
                      )}
                      <span className="font-bold text-xs uppercase tracking-wide truncate max-w-[105px]">
                        {tm.name}
                      </span>
                    </div>
                    <span
                      className="font-black text-lg tabular-nums leading-none"
                      style={{
                        fontFamily: "'Oswald', sans-serif",
                        color: tm.batting && live.status === 'in_progress' ? club.accent : '#FFFFFF',
                      }}
                    >
                      {tm.runs}
                    </span>
                  </div>
                ))}
              </div>

              {/* Inning, Count & Outs */}
              <div className="px-3 py-1.5 flex flex-col justify-center items-center min-w-[82px]">
                <div
                  className="text-xs font-extrabold uppercase tracking-wider"
                  style={{ color: club.accent }}
                >
                  {live.status === 'final'
                    ? 'FINAL'
                    : live.status === 'pregame'
                      ? 'PRE-GAME'
                      : `${live.half === 'top' ? '▲' : '▼'} ${live.inning}`}
                </div>
                {live.status === 'in_progress' && (
                  <>
                    <div className="font-mono text-sm font-black tracking-tight leading-tight mt-0.5">
                      {live.balls}-{live.strikes}
                    </div>
                    <div className="flex items-center gap-1 mt-1" title="Outs">
                      {[1, 2, 3].map((n) => (
                        <span
                          key={n}
                          className={`w-2.5 h-2.5 rounded-full border ${
                            live.outs >= n
                              ? 'bg-red-500 border-red-300'
                              : 'bg-white/10 border-white/35'
                          }`}
                        />
                      ))}
                    </div>
                  </>
                )}
              </div>

              {/* Mini Diamond */}
              <div className="px-2.5 py-1.5 flex items-center justify-center">
                <MiniDiamond size={54} />
              </div>
            </div>

            {/* Batter & On-Deck Strip */}
            {live.nowBatting && live.status !== 'final' && (
              <div
                className="px-3 py-1.5 border-t border-white/15 flex items-center justify-between gap-3 text-[11px]"
                style={{ backgroundColor: 'rgba(6, 59, 34, 0.95)' }}
              >
                <div className="min-w-0 truncate">
                  <span className="font-extrabold uppercase mr-1.5" style={{ color: club.accent }}>
                    AB
                  </span>
                  <span className="font-bold text-white">{live.nowBatting.display_name}</span>
                  {live.nowBatting.ball_size && (
                    <span className="ml-1 text-[10px] text-white/75">
                      ({live.nowBatting.ball_size}&quot;)
                    </span>
                  )}
                  {todayLine && <span className="ml-1.5 text-white/80 font-mono">{todayLine}</span>}
                </div>
                {live.onDeck && (
                  <div className="shrink-0 text-white/75 truncate max-w-[130px]">
                    <span className="uppercase text-[10px] font-bold mr-1">Next:</span>
                    <span className="font-semibold text-white/95">
                      {shortName(live.onDeck.display_name)}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Full-Width Bottom Broadcast Bar */
        <div className="fixed bottom-4 left-4 right-4 z-20">
          <div
            className="rounded-xl overflow-hidden shadow-2xl border border-white/20 text-white"
            style={{ backgroundColor: 'rgba(10, 24, 17, 0.93)' }}
          >
            <div className="h-1 w-full" style={{ backgroundColor: club.accent }} />
            <div className="px-4 py-2 flex items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  {awayTeam.logo && (
                    <img src={awayTeam.logo} alt={awayTeam.abbr} className="w-6 h-6 rounded-full bg-white p-0.5 object-contain" />
                  )}
                  <span className="font-bold text-sm uppercase">{awayTeam.name}</span>
                  <span className="text-2xl font-black tabular-nums" style={{ fontFamily: "'Oswald', sans-serif", color: awayTeam.batting ? club.accent : '#fff' }}>
                    {awayTeam.runs}
                  </span>
                </div>
                <span className="text-white/30 font-bold">vs</span>
                <div className="flex items-center gap-2">
                  {homeTeam.logo && (
                    <img src={homeTeam.logo} alt={homeTeam.abbr} className="w-6 h-6 rounded-full bg-white p-0.5 object-contain" />
                  )}
                  <span className="font-bold text-sm uppercase">{homeTeam.name}</span>
                  <span className="text-2xl font-black tabular-nums" style={{ fontFamily: "'Oswald', sans-serif", color: homeTeam.batting ? club.accent : '#fff' }}>
                    {homeTeam.runs}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <div className="text-center">
                  <div className="text-xs font-extrabold uppercase" style={{ color: club.accent }}>
                    {live.status === 'final'
                      ? 'FINAL'
                      : live.status === 'pregame'
                        ? 'PRE-GAME'
                        : `${live.half === 'top' ? '▲' : '▼'} ${live.inning}`}
                  </div>
                  {live.status === 'in_progress' && (
                    <div className="font-mono text-xs font-black">
                      {live.balls}-{live.strikes} · {live.outs} Out{live.outs === 1 ? '' : 's'}
                    </div>
                  )}
                </div>
                <MiniDiamond size={46} />
              </div>

              {live.nowBatting && live.status !== 'final' && (
                <div className="hidden sm:flex items-center gap-4 text-xs">
                  <div>
                    <span className="font-extrabold uppercase mr-1" style={{ color: club.accent }}>At Bat:</span>
                    <span className="font-bold">{live.nowBatting.display_name}</span>
                    {todayLine && <span className="ml-1.5 font-mono text-white/80">({todayLine})</span>}
                  </div>
                  {live.onDeck && (
                    <div className="text-white/80">
                      <span className="uppercase text-[10px] font-bold mr-1">On Deck:</span>
                      <span className="font-semibold text-white">{shortName(live.onDeck.display_name)}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Optional Defensive Positions Diamond Card (when fielding or in preview) */}
      {shouldRenderDefense && (
        <div
          className={`fixed ${defenseCorner} z-20 rounded-xl overflow-hidden shadow-2xl border border-white/20 text-white w-[230px]`}
          style={{ backgroundColor: 'rgba(10, 24, 17, 0.90)' }}
        >
          <div
            className="px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider flex items-center justify-between"
            style={{ backgroundColor: club.primary, color: club.accent }}
          >
            <span>On Defense</span>
            <span className="text-white/90">{event.team_abbr}</span>
          </div>
          <svg viewBox="0 0 220 175" className="w-full h-auto block">
            {/* Outfield arc */}
            <path d="M 18 110 Q 110 -10 202 110 L 110 162 Z" fill="rgba(16, 185, 129, 0.16)" stroke="rgba(255,255,255,0.22)" strokeWidth="1.2" />
            {/* Infield diamond */}
            <polygon points="110,72 152,114 110,156 68,114" fill="rgba(217, 119, 6, 0.18)" stroke="rgba(255,255,255,0.35)" strokeWidth="1.2" />
            {live.defensivePositions.map((f) => {
              const coord = DEFENSE_COORDS[f.position];
              if (!coord) return null;
              return (
                <g key={`${f.position}-${f.display_name}`} transform={`translate(${coord.x}, ${coord.y})`}>
                  <rect
                    x="-28"
                    y="-10"
                    width="56"
                    height="19"
                    rx="4"
                    fill="rgba(6, 59, 34, 0.94)"
                    stroke={club.accent}
                    strokeWidth="1"
                  />
                  <text
                    x="0"
                    y="2.5"
                    textAnchor="middle"
                    fontSize="7.5"
                    fontWeight="800"
                    fill="#FFFFFF"
                    fontFamily="Inter, system-ui, sans-serif"
                  >
                    {f.position} {shortName(f.display_name).split(' ')[0]}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      )}
    </div>
  );
}
