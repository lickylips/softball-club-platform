import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  CloudOff,
  FileSpreadsheet,
  Flag,
  Music,
  Play,
  RefreshCw,
  RotateCcw,
  SkipForward,
  Square,
  Trash2,
  Tv,
  UserPlus,
  Users,
  Volume2,
  Zap,
} from 'lucide-react';
import {
  createInitialScorecard,
  replayScorecard,
  type PlayEvent,
  type PlayOutcome,
  type ScorecardBatter,
  type ScorecardState,
} from '../lib/scorekeeperEngine';
import { clubConfig } from '../lib/clubConfig';
import { buildYouTubeEmbedUrl, extractYouTubeVideoId, formatStartTime } from '../lib/youtube';
import System17ScorecardSvg from './System17ScorecardSvg';

interface ScorekeeperEvent {
  id: number;
  slug: string;
  title: string;
  event_type: string;
  venue: string;
  start_time: string;
  status: string;
  is_home: number;
  team_id: number | null;
  team_name?: string;
  opponent_name?: string;
}

interface RosterPlayer {
  id: number;
  display_name: string;
  jersey_number: string;
  ball_size: string;
  walkup_song_url?: string;
  walkup_song_start?: number;
}

interface Props {
  initialEventId?: string;
  userEmail: string;
}

const STORAGE_PREFIX = 'scp_scorecard_v1_';

function makePlayId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export default function LiveScorekeeperApp({ initialEventId, userEmail }: Props) {
  const [events, setEvents] = useState<ScorekeeperEvent[]>([]);
  const [selectedEventId, setSelectedEventId] = useState(initialEventId || '');
  const [players, setPlayers] = useState<RosterPlayer[]>([]);
  const [loading, setLoading] = useState(true);

  const [state, setState] = useState<ScorecardState | null>(null);
  const [view, setView] = useState<'pad' | 'sheet' | 'lineups'>('pad');
  const [sheetSide, setSheetSide] = useState<'us' | 'opp'>('us');
  const [selectedBase, setSelectedBase] = useState<1 | 2 | 3 | null>(null);

  const [syncStatus, setSyncStatus] = useState<'synced' | 'syncing' | 'offline'>('synced');
  const [lastUpdatedBy, setLastUpdatedBy] = useState('');
  const [notice, setNotice] = useState('');
  const [finishing, setFinishing] = useState(false);
  const [savedLineupSlots, setSavedLineupSlots] = useState<
    Array<{
      player_id: number;
      display_name: string;
      jersey_number: string;
      ball_size: string;
      role: string;
      fielding_position: string;
    }>
  >([]);
  const lastTapRef = useRef(0);

  // Quick sub modal state
  const [showSubBox, setShowSubBox] = useState(false);
  const [subSlotIdx, setSubSlotIdx] = useState(0);
  const [subPlayerId, setSubPlayerId] = useState('');

  // Walk-up song playback state (20s auto-stop)
  const [walkupPlaying, setWalkupPlaying] = useState<{
    playerId: number;
    displayName: string;
    videoId: string;
    startSec: number;
    nonce: number;
  } | null>(null);
  const [walkupRemaining, setWalkupRemaining] = useState<number | null>(null);
  const walkupTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopWalkup = () => {
    if (walkupTimerRef.current) {
      clearInterval(walkupTimerRef.current);
      walkupTimerRef.current = null;
    }
    setWalkupPlaying(null);
    setWalkupRemaining(null);
  };

  useEffect(() => {
    return () => {
      if (walkupTimerRef.current) clearInterval(walkupTimerRef.current);
    };
  }, []);

  const playWalkupForBatter = (playerId: number, displayName: string, videoId: string, startSec: number) => {
    if (walkupTimerRef.current) {
      clearInterval(walkupTimerRef.current);
      walkupTimerRef.current = null;
    }
    setWalkupPlaying((prev) => ({
      playerId,
      displayName,
      videoId,
      startSec,
      nonce: (prev?.nonce ?? 0) + 1,
    }));
    let left = 20;
    setWalkupRemaining(left);
    walkupTimerRef.current = setInterval(() => {
      left -= 1;
      if (left <= 0) {
        stopWalkup();
      } else {
        setWalkupRemaining(left);
      }
    }, 1000);
  };

  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 4500);
  };

  const selectedEvent = useMemo(
    () => events.find((e) => String(e.id) === selectedEventId) || null,
    [events, selectedEventId]
  );

  const loadGame = async (evId?: string, preferServer = false) => {
    setLoading(true);
    try {
      const qs = evId ? `?event_id=${evId}` : '';
      const res = await fetch(`/api/scorekeeper/state${qs}`);
      if (!res.ok) throw new Error('Failed to load scorekeeper data');
      const data = await res.json();

      const loadedEvents: ScorekeeperEvent[] = data.events || [];
      setEvents(loadedEvents);
      setPlayers(data.players || []);
      setSavedLineupSlots(data.savedLineup || []);

      const activeId = evId || (data.selectedEventId ? String(data.selectedEventId) : '');
      if (!evId && activeId) setSelectedEventId(activeId);

      const ev = loadedEvents.find((e) => String(e.id) === activeId);
      if (!ev) {
        setState(null);
        return;
      }

      const localKey = `${STORAGE_PREFIX}${ev.id}`;
      let localState: ScorecardState | null = null;
      try {
        const raw = localStorage.getItem(localKey);
        if (raw) localState = JSON.parse(raw);
      } catch {
        // ignore bad localStorage
      }

      let serverState: ScorecardState | null = null;
      if (data.scorecard?.state_json) {
        try {
          serverState = JSON.parse(data.scorecard.state_json);
          setLastUpdatedBy(data.scorecard.updated_by || '');
        } catch {
          // ignore
        }
      } else {
        setLastUpdatedBy('');
      }

      if (serverState && (preferServer || !localState || serverState.plays.length >= localState.plays.length)) {
        setState(serverState);
        try {
          localStorage.setItem(localKey, JSON.stringify(serverState));
        } catch {
          // ignore
        }
      } else if (localState) {
        setState(localState);
      } else {
        // Initialize from saved lineup in Captain Hub!
        const slots = (data.savedLineup || []) as Array<{
          player_id: number;
          display_name: string;
          jersey_number: string;
          ball_size: string;
          role: string;
          fielding_position: string;
        }>;
        const starters: ScorecardBatter[] = slots
          .filter((s) => s.role !== 'bench')
          .map((s) => ({
            player_id: s.player_id,
            display_name: s.display_name,
            jersey_number: s.jersey_number || '',
            ball_size: s.ball_size || '',
            position: s.fielding_position || (s.role === 'eh' ? 'EH' : ''),
            started_on_bench: 0,
          }));
        const bench: ScorecardBatter[] = slots
          .filter((s) => s.role === 'bench')
          .map((s) => ({
            player_id: s.player_id,
            display_name: s.display_name,
            jersey_number: s.jersey_number || '',
            ball_size: s.ball_size || '',
            position: '',
            started_on_bench: 1,
          }));
        const initial = createInitialScorecard(ev.id, ev.is_home === 1, starters, bench);
        setState(initial);
      }
      setSyncStatus('synced');
    } catch {
      setSyncStatus('offline');
      flash('Offline mode: changes will save locally until reconnected.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGame(selectedEventId || undefined);
  }, [selectedEventId]);

  const replayed = useMemo(() => (state ? replayScorecard(state) : null), [state]);

  const commitState = async (next: ScorecardState, action: 'sync' | 'finish' = 'sync') => {
    setState(next);
    setSelectedBase(null);
    try {
      localStorage.setItem(`${STORAGE_PREFIX}${next.eventId}`, JSON.stringify(next));
    } catch {
      // ignore storage quota
    }
    setSyncStatus('syncing');
    try {
      const res = await fetch('/api/scorekeeper/state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event_id: next.eventId, action, state: next }),
      });
      if (!res.ok) throw new Error('Sync failed');
      const data = await res.json();
      setSyncStatus('synced');
      if (data.updated_by) setLastUpdatedBy(data.updated_by);
      if (action === 'finish') {
        flash('Game finished! Box scores, opposing totals, and final score published to the site.');
      }
    } catch {
      setSyncStatus('offline');
      if (action === 'finish') {
        flash('Could not publish while offline. Your plays are saved locally; retry when online.');
      }
    }
  };

  const recordPA = (outcome: PlayOutcome) => {
    if (!state || !replayed) return;
    const now = Date.now();
    if (now - lastTapRef.current < 250) return;
    lastTapRef.current = now;
    const isUs = replayed.battingSide === 'us';
    const lineupArr = isUs ? replayed.activeOurLineup : state.oppLineup;
    if (lineupArr.length === 0) {
      flash('Add batters to the lineup first (in Lineups & Subs tab or Captain Hub).');
      return;
    }
    const slotIdx = isUs ? replayed.ourBatterIdx : replayed.oppBatterIdx;
    const batter = lineupArr[slotIdx];
    const play: PlayEvent = {
      id: makePlayId(),
      kind: 'pa',
      side: replayed.battingSide,
      inning: replayed.inning,
      batterSlotIdx: slotIdx,
      playerId: batter.player_id,
      batterName: batter.display_name,
      outcome,
    };
    commitState({ ...state, balls: 0, strikes: 0, plays: [...state.plays, play] });
  };

  const addBall = () => {
    if (!state) return;
    const nextBalls = ((state.balls ?? 0) + 1) % 4;
    commitState({ ...state, balls: nextBalls });
  };

  const addStrike = () => {
    if (!state) return;
    const nextStrikes = ((state.strikes ?? 0) + 1) % 3;
    commitState({ ...state, strikes: nextStrikes });
  };

  const resetCount = () => {
    if (!state) return;
    commitState({ ...state, balls: 0, strikes: 0 });
  };

  const adjustRunner = (
    fromBase: 1 | 2 | 3,
    action: 'advance' | 'score' | 'out',
    creditRbi = false
  ) => {
    if (!state || !replayed) return;
    const now = Date.now();
    if (now - lastTapRef.current < 250) return;
    lastTapRef.current = now;
    const runner = replayed.bases[fromBase - 1];
    if (!runner) return;
    const play: PlayEvent = {
      id: makePlayId(),
      kind: 'runner',
      side: replayed.battingSide,
      inning: replayed.inning,
      fromBase,
      runnerAction: action,
      creditRbi,
      playerId: runner.playerId,
      batterName: runner.name,
    };
    commitState({ ...state, plays: [...state.plays, play] });
  };

  const endHalfInning = () => {
    if (!state || !replayed) return;
    const play: PlayEvent = {
      id: makePlayId(),
      kind: 'end_half',
      side: replayed.battingSide,
      inning: replayed.inning,
    };
    commitState({ ...state, balls: 0, strikes: 0, plays: [...state.plays, play] });
  };

  const undoLastPlay = () => {
    if (!state || state.plays.length === 0) return;
    commitState({ ...state, balls: 0, strikes: 0, plays: state.plays.slice(0, -1) });
  };

  const applySub = () => {
    if (!state || !replayed || !subPlayerId) return;
    const p = players.find((pl) => String(pl.id) === subPlayerId);
    if (!p) return;
    const play: PlayEvent = {
      id: makePlayId(),
      kind: 'sub',
      side: 'us',
      inning: replayed.inning,
      slotIdx: subSlotIdx,
      newPlayerId: p.id,
      newPlayerName: p.display_name,
      newPosition: replayed.activeOurLineup[subSlotIdx]?.position || '',
    };
    const nextBench = state.ourBench.some((b) => b.player_id === p.id)
      ? state.ourBench
      : [
          ...state.ourBench,
          {
            player_id: p.id,
            display_name: p.display_name,
            jersey_number: p.jersey_number,
            ball_size: p.ball_size,
            started_on_bench: 1,
          },
        ];
    commitState({ ...state, ourBench: nextBench, plays: [...state.plays, play] });
    setShowSubBox(false);
    setSubPlayerId('');
    flash(`Subbed ${p.display_name} into batting slot #${subSlotIdx + 1} (Inn ${replayed.inning}).`);
  };

  const renameOppBatter = (idx: number, name: string) => {
    if (!state) return;
    const nextOpp = state.oppLineup.map((b, i) => (i === idx ? { ...b, display_name: name } : b));
    commitState({ ...state, oppLineup: nextOpp });
  };

  const addOppBatter = () => {
    if (!state) return;
    const n = state.oppLineup.length + 1;
    commitState({
      ...state,
      oppLineup: [...state.oppLineup, { player_id: -n, display_name: `Player ${n}`, position: '' }],
    });
  };

  const removeOppBatter = () => {
    if (!state || state.oppLineup.length <= 9) return;
    commitState({
      ...state,
      oppLineup: state.oppLineup.slice(0, -1),
    });
  };

  const reimportCaptainLineup = () => {
    if (!state) return;
    if (savedLineupSlots.length === 0) {
      flash('No saved lineup found in Captain Hub for this fixture.');
      return;
    }
    if (
      state.plays.length > 0 &&
      !window.confirm('Replace the starting lineup with the latest saved Captain Hub lineup?')
    ) {
      return;
    }
    const starters: ScorecardBatter[] = savedLineupSlots
      .filter((s) => s.role !== 'bench')
      .map((s) => ({
        player_id: s.player_id,
        display_name: s.display_name,
        jersey_number: s.jersey_number || '',
        ball_size: s.ball_size || '',
        position: s.fielding_position || (s.role === 'eh' ? 'EH' : ''),
        started_on_bench: 0,
      }));
    const bench: ScorecardBatter[] = savedLineupSlots
      .filter((s) => s.role === 'bench')
      .map((s) => ({
        player_id: s.player_id,
        display_name: s.display_name,
        jersey_number: s.jersey_number || '',
        ball_size: s.ball_size || '',
        position: '',
        started_on_bench: 1,
      }));
    commitState({ ...state, ourLineup: starters, ourBench: bench });
    flash(`Re-imported ${starters.length} starter(s) and ${bench.length} sub(s) from Captain Hub.`);
  };

  const handleResetGame = async () => {
    if (!state || !selectedEvent) return;
    const confirmed = window.confirm(
      `Reset the live scorecard for "${selectedEvent.title}"?\n\nThis clears all recorded plays from this device and the live scorecard table (existing published box scores are untouched until you finish a new game).`
    );
    if (!confirmed) return;
    try {
      localStorage.removeItem(`${STORAGE_PREFIX}${selectedEvent.id}`);
    } catch {
      // ignore
    }
    await fetch(`/api/scorekeeper/state?event_id=${selectedEvent.id}`, { method: 'DELETE' });
    await loadGame(String(selectedEvent.id), true);
    flash('Scorecard reset to inning 1.');
  };

  const addOurBatter = (playerId: number) => {
    if (!state || !playerId) return;
    if (state.ourLineup.some((b) => b.player_id === playerId)) return;
    const p = players.find((pl) => pl.id === playerId);
    if (!p) return;
    commitState({
      ...state,
      ourLineup: [
        ...state.ourLineup,
        {
          player_id: p.id,
          display_name: p.display_name,
          jersey_number: p.jersey_number,
          ball_size: p.ball_size,
          position: '',
          started_on_bench: 0,
        },
      ],
    });
  };

  const handleFinishGame = async () => {
    if (!state || !replayed) return;
    const confirmed = window.confirm(
      `Finish game with final score ${ourTeamName} ${replayed.ourTotalRuns} - ${replayed.oppTotalRuns} ${oppTeamName}?\n\nThis will publish all individual box scores and opposing team totals to the website.`
    );
    if (!confirmed) return;
    setFinishing(true);
    await commitState(state, 'finish');
    setFinishing(false);
  };

  const ourTeamName = selectedEvent?.team_name || clubConfig.club.shortName;
  const oppTeamName = selectedEvent?.opponent_name || 'Opponent';

  const currentLineup =
    state && replayed
      ? replayed.battingSide === 'us'
        ? replayed.activeOurLineup
        : state.oppLineup
      : [];
  const currentIdx =
    replayed ? (replayed.battingSide === 'us' ? replayed.ourBatterIdx : replayed.oppBatterIdx) : 0;
  const currentBatter = currentLineup[currentIdx] || null;
  const onDeckBatter =
    currentLineup.length > 1 ? currentLineup[(currentIdx + 1) % currentLineup.length] : null;
  const currentBatterStats =
    replayed && currentBatter && replayed.battingSide === 'us'
      ? replayed.ourBoxRows.find((r) => r.player_id === currentBatter.player_id)
      : null;

  const currentBatterPlayer =
    replayed?.battingSide === 'us' && currentBatter?.player_id
      ? players.find((p) => p.id === currentBatter.player_id) || null
      : null;
  const currentBatterWalkupId = extractYouTubeVideoId(currentBatterPlayer?.walkup_song_url || '');
  const currentBatterWalkupStart = Math.max(
    0,
    Math.floor(Number(currentBatterPlayer?.walkup_song_start) || 0)
  );
  const isCurrentBatterWalkupPlaying = Boolean(
    walkupPlaying && currentBatter?.player_id && walkupPlaying.playerId === currentBatter.player_id
  );

  return (
    <div className="space-y-4">
      {/* Top Match Bar */}
      <div className="print:hidden bg-white rounded-xl border border-neutral-200 p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex-1 min-w-[220px]">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-500">
              Live Digital System 17 Scorekeeper
            </span>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                syncStatus === 'synced'
                  ? 'bg-emerald-100 text-emerald-800'
                  : syncStatus === 'syncing'
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-red-100 text-red-800'
              }`}
            >
              {syncStatus === 'offline' ? <CloudOff size={11} /> : <Cloud size={11} />}
              {syncStatus === 'synced' ? 'Synced' : syncStatus === 'syncing' ? 'Syncing...' : 'Offline'}
            </span>
          </div>
          <select
            value={selectedEventId}
            onChange={(e) => setSelectedEventId(e.target.value)}
            className="w-full rounded-lg border border-neutral-300 px-3 py-1.5 text-sm font-semibold"
          >
            {events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.start_time.slice(0, 10)} - {ev.title}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => loadGame(selectedEventId, true)}
            title="Pull latest plays from server (use when handing off scorekeeping mid-game)"
            className="px-3 py-2 rounded-lg border border-neutral-300 bg-white text-xs font-bold inline-flex items-center gap-1.5 hover:bg-neutral-50"
          >
            <RefreshCw size={14} /> Sync / Hand-Off
          </button>
          {selectedEventId && (
            <a
              href={`/overlay/${selectedEventId}?preview=1`}
              target="_blank"
              rel="noopener noreferrer"
              title="Open transparent live broadcast overlay preview & copy URL for phone streaming"
              className="px-3 py-2 rounded-lg border border-neutral-300 bg-white text-xs font-bold inline-flex items-center gap-1.5 hover:bg-neutral-50"
            >
              <Tv size={14} /> Stream Overlay
            </a>
          )}
          <a
            href="/captain"
            className="px-3 py-2 rounded-lg border border-neutral-300 bg-white text-xs font-bold hover:bg-neutral-50"
          >
            Captain Hub
          </a>
        </div>
      </div>

      {lastUpdatedBy && (
        <div className="print:hidden text-[11px] text-neutral-500 px-1">
          Signed in as <strong>{userEmail}</strong> · Last play synced by <strong>{lastUpdatedBy}</strong>
        </div>
      )}

      {notice && (
        <div className="print:hidden rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-900">
          {notice}
        </div>
      )}

      {loading || !state || !replayed ? (
        <div className="bg-white rounded-xl border border-neutral-200 p-8 text-center text-sm text-neutral-500">
          Loading match scorecard...
        </div>
      ) : (
        <>
          {/* Live Scoreboard Banner */}
          <div
            className="print:hidden rounded-2xl p-4 text-white shadow-md"
            style={{ background: 'linear-gradient(135deg, var(--club-dark), var(--club-primary))' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="text-center">
                  <div className="text-[10px] uppercase tracking-wider opacity-80">
                    {state.isHome ? 'Away' : 'Away (Us)'}
                  </div>
                  <div className="text-xs font-bold truncate max-w-[110px]">
                    {state.isHome ? oppTeamName : ourTeamName}
                  </div>
                  <div className="text-3xl font-black" style={{ color: !state.isHome ? 'var(--club-accent)' : '#fff' }}>
                    {state.isHome ? replayed.oppTotalRuns : replayed.ourTotalRuns}
                  </div>
                </div>
                <div className="text-xl font-black opacity-50">-</div>
                <div className="text-center">
                  <div className="text-[10px] uppercase tracking-wider opacity-80">
                    {state.isHome ? 'Home (Us)' : 'Home'}
                  </div>
                  <div className="text-xs font-bold truncate max-w-[110px]">
                    {state.isHome ? ourTeamName : oppTeamName}
                  </div>
                  <div className="text-3xl font-black" style={{ color: state.isHome ? 'var(--club-accent)' : '#fff' }}>
                    {state.isHome ? replayed.ourTotalRuns : replayed.oppTotalRuns}
                  </div>
                </div>
              </div>

              <div className="text-right">
                <div className="text-sm font-extrabold uppercase" style={{ color: 'var(--club-accent)' }}>
                  {state.status === 'final'
                    ? 'FINAL'
                    : `${replayed.half === 'top' ? '▲ Top' : '▼ Bot'} ${replayed.inning}`}
                </div>
                <div className="text-xs font-semibold opacity-90 mt-0.5">
                  Batting: {replayed.battingSide === 'us' ? ourTeamName : oppTeamName}
                </div>
                <div className="flex items-center justify-end gap-1.5 mt-1.5">
                  <span className="text-[10px] uppercase font-bold opacity-80 mr-1">Outs</span>
                  {[1, 2, 3].map((n) => (
                    <span
                      key={n}
                      className={`w-3.5 h-3.5 rounded-full border border-white ${
                        replayed.outs >= n ? 'bg-amber-400' : 'bg-transparent'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* View Switcher */}
          <div className="print:hidden flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setView('pad')}
              className={`touch-target px-4 py-2 rounded-lg text-sm font-bold inline-flex items-center gap-1.5 ${
                view === 'pad' ? 'text-neutral-900 shadow-sm' : 'bg-white border border-neutral-200'
              }`}
              style={view === 'pad' ? { backgroundColor: 'var(--club-accent)' } : undefined}
            >
              <Zap size={16} /> Quick-Pad
            </button>
            <button
              type="button"
              onClick={() => setView('sheet')}
              className={`touch-target px-4 py-2 rounded-lg text-sm font-bold inline-flex items-center gap-1.5 ${
                view === 'sheet' ? 'text-neutral-900 shadow-sm' : 'bg-white border border-neutral-200'
              }`}
              style={view === 'sheet' ? { backgroundColor: 'var(--club-accent)' } : undefined}
            >
              <FileSpreadsheet size={16} /> System 17 Sheet
            </button>
            <button
              type="button"
              onClick={() => setView('lineups')}
              className={`touch-target px-4 py-2 rounded-lg text-sm font-bold inline-flex items-center gap-1.5 ${
                view === 'lineups' ? 'text-neutral-900 shadow-sm' : 'bg-white border border-neutral-200'
              }`}
              style={view === 'lineups' ? { backgroundColor: 'var(--club-accent)' } : undefined}
            >
              <Users size={16} /> Lineups &amp; Subs
            </button>
          </div>

          {view === 'pad' && (
            <div className="grid gap-4 lg:grid-cols-12">
              {/* Left: Live Diamond + Current Batter */}
              <div className="lg:col-span-5 bg-white rounded-xl border border-neutral-200 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-neutral-500">
                      Now Batting (#{currentIdx + 1})
                    </div>
                    <div className="text-xl font-black text-neutral-900">
                      {currentBatter ? currentBatter.display_name : 'No Lineup Set'}
                      {currentBatter?.ball_size && (
                        <span className="ml-2 px-1.5 py-0.5 rounded bg-neutral-100 text-xs font-bold text-neutral-700">
                          {currentBatter.ball_size}&quot;
                        </span>
                      )}
                    </div>
                    {currentBatterStats && (
                      <div className="text-xs text-neutral-500">
                        Today: {currentBatterStats.h}-for-{currentBatterStats.ab}
                        {currentBatterStats.hr > 0 ? ` · ${currentBatterStats.hr} HR` : ''}
                        {currentBatterStats.rbi > 0 ? ` · ${currentBatterStats.rbi} RBI` : ''}
                      </div>
                    )}
                  </div>
                  {onDeckBatter && (
                    <div className="text-right">
                      <div className="text-[10px] font-bold uppercase text-neutral-400">On Deck</div>
                      <div className="text-xs font-bold text-neutral-700">{onDeckBatter.display_name}</div>
                    </div>
                  )}
                </div>

                {/* Play Walk-Up Song Button & Mini Player */}
                {(currentBatterWalkupId || walkupPlaying) && (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {currentBatterWalkupId && currentBatter && (
                        <button
                          type="button"
                          onClick={() =>
                            isCurrentBatterWalkupPlaying
                              ? stopWalkup()
                              : playWalkupForBatter(
                                  currentBatter.player_id,
                                  currentBatter.display_name,
                                  currentBatterWalkupId,
                                  currentBatterWalkupStart
                                )
                          }
                          className={`touch-target flex-1 px-3 py-2 rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-sm transition ${
                            isCurrentBatterWalkupPlaying
                              ? 'bg-red-600 text-white hover:bg-red-700'
                              : 'text-white hover:opacity-95'
                          }`}
                          style={
                            !isCurrentBatterWalkupPlaying
                              ? { backgroundColor: 'var(--club-primary)' }
                              : undefined
                          }
                        >
                          {isCurrentBatterWalkupPlaying ? (
                            <>
                              <Square size={13} fill="currentColor" /> Stop Walk-Up
                              {walkupRemaining !== null ? ` (${walkupRemaining}s)` : ''}
                            </>
                          ) : (
                            <>
                              <Music size={14} />
                              <Play size={12} fill="currentColor" /> Play Walk-Up
                              {currentBatterWalkupStart > 0
                                ? ` (${formatStartTime(currentBatterWalkupStart)})`
                                : ''}
                            </>
                          )}
                        </button>
                      )}
                      {walkupPlaying && !isCurrentBatterWalkupPlaying && (
                        <button
                          type="button"
                          onClick={stopWalkup}
                          className="touch-target px-3 py-2 rounded-lg bg-red-600 text-white text-xs font-extrabold inline-flex items-center gap-1.5 hover:bg-red-700"
                        >
                          <Square size={12} fill="currentColor" /> Stop {walkupPlaying.displayName}
                          {walkupRemaining !== null ? ` (${walkupRemaining}s)` : ''}
                        </button>
                      )}
                    </div>

                    {walkupPlaying && (
                      <div
                        className="rounded-lg border-2 bg-neutral-950 p-2 text-white space-y-1.5"
                        style={{ borderColor: 'var(--club-accent)' }}
                      >
                        <div className="flex items-center justify-between text-[11px] font-bold">
                          <span className="inline-flex items-center gap-1.5 truncate">
                            <Volume2 size={13} style={{ color: 'var(--club-accent)' }} />
                            Now Playing: {walkupPlaying.displayName}
                          </span>
                          <button
                            type="button"
                            onClick={stopWalkup}
                            className="px-2 py-0.5 rounded bg-red-600 text-white text-[10px] font-bold hover:bg-red-700"
                          >
                            Stop
                          </button>
                        </div>
                        <div className="aspect-video max-h-36 w-full overflow-hidden rounded bg-black">
                          <iframe
                            key={`${walkupPlaying.playerId}-${walkupPlaying.nonce}`}
                            src={buildYouTubeEmbedUrl(
                              walkupPlaying.videoId,
                              walkupPlaying.startSec,
                              true
                            )}
                            title={`Walk-up song for ${walkupPlaying.displayName}`}
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            allowFullScreen
                            className="w-full h-full border-0"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Interactive Mini-Diamond (Tap occupied base to override/advance/score/out) */}
                <div className="relative">
                  <svg viewBox="0 0 280 210" className="w-full max-w-[280px] mx-auto block">
                    <polygon
                      points="140,26 225,105 140,184 55,105"
                      fill="#ECFDF5"
                      stroke="#0A5C36"
                      strokeWidth="3"
                    />
                    {/* 2B */}
                    <g
                      onClick={() => replayed.bases[1] && setSelectedBase(selectedBase === 2 ? null : 2)}
                      className={replayed.bases[1] ? 'cursor-pointer' : ''}
                    >
                      <rect
                        x="128"
                        y="14"
                        width="24"
                        height="24"
                        transform="rotate(45 140 26)"
                        fill={replayed.bases[1] ? '#FFD700' : '#FFFFFF'}
                        stroke={selectedBase === 2 ? '#B91C1C' : '#0A5C36'}
                        strokeWidth={selectedBase === 2 ? '3.5' : '2'}
                      />
                      <text x="140" y="30" textAnchor="middle" fontSize="10" fontWeight="900" fill="#111827">
                        2B
                      </text>
                      {replayed.bases[1] && (
                        <text x="140" y="10" textAnchor="middle" fontSize="11" fontWeight="800" fill="#063B22">
                          {replayed.bases[1].name}
                        </text>
                      )}
                    </g>
                    {/* 1B */}
                    <g
                      onClick={() => replayed.bases[0] && setSelectedBase(selectedBase === 1 ? null : 1)}
                      className={replayed.bases[0] ? 'cursor-pointer' : ''}
                    >
                      <rect
                        x="213"
                        y="93"
                        width="24"
                        height="24"
                        transform="rotate(45 225 105)"
                        fill={replayed.bases[0] ? '#FFD700' : '#FFFFFF'}
                        stroke={selectedBase === 1 ? '#B91C1C' : '#0A5C36'}
                        strokeWidth={selectedBase === 1 ? '3.5' : '2'}
                      />
                      <text x="225" y="109" textAnchor="middle" fontSize="10" fontWeight="900" fill="#111827">
                        1B
                      </text>
                      {replayed.bases[0] && (
                        <text x="225" y="136" textAnchor="middle" fontSize="11" fontWeight="800" fill="#063B22">
                          {replayed.bases[0].name}
                        </text>
                      )}
                    </g>
                    {/* 3B */}
                    <g
                      onClick={() => replayed.bases[2] && setSelectedBase(selectedBase === 3 ? null : 3)}
                      className={replayed.bases[2] ? 'cursor-pointer' : ''}
                    >
                      <rect
                        x="43"
                        y="93"
                        width="24"
                        height="24"
                        transform="rotate(45 55 105)"
                        fill={replayed.bases[2] ? '#FFD700' : '#FFFFFF'}
                        stroke={selectedBase === 3 ? '#B91C1C' : '#0A5C36'}
                        strokeWidth={selectedBase === 3 ? '3.5' : '2'}
                      />
                      <text x="55" y="109" textAnchor="middle" fontSize="10" fontWeight="900" fill="#111827">
                        3B
                      </text>
                      {replayed.bases[2] && (
                        <text x="55" y="136" textAnchor="middle" fontSize="11" fontWeight="800" fill="#063B22">
                          {replayed.bases[2].name}
                        </text>
                      )}
                    </g>
                    {/* Home */}
                    <polygon points="132,178 148,178 148,187 140,195 132,187" fill="#0A5C36" />
                  </svg>
                  {/* Big Thumb-Friendly On-Base Runner Pills */}
                  {replayed.bases.some(Boolean) ? (
                    <div className="mt-2 space-y-2">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 text-center">
                        On Base (Tap Runner to Update)
                      </div>
                      <div className="flex flex-wrap justify-center gap-2">
                        {([3, 2, 1] as const).map((baseNum) => {
                          const runner = replayed.bases[baseNum - 1];
                          if (!runner) return null;
                          const isSelected = selectedBase === baseNum;
                          return (
                            <button
                              key={baseNum}
                              type="button"
                              onClick={() => setSelectedBase(isSelected ? null : baseNum)}
                              className={`touch-target px-3 py-1.5 rounded-full text-xs font-extrabold border-2 transition ${
                                isSelected
                                  ? 'border-red-600 bg-amber-300 text-neutral-950 shadow-sm'
                                  : 'border-amber-400 bg-amber-50 text-amber-950 hover:bg-amber-100'
                              }`}
                            >
                              {baseNum}B: {runner.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <p className="text-center text-[10px] text-neutral-400 mt-1">
                      Bases empty. Tap any runner pill or base once runners reach.
                    </p>
                  )}
                </div>

                {selectedBase && replayed.bases[selectedBase - 1] && (
                  <div className="rounded-xl border-2 border-amber-400 bg-amber-50 p-3 space-y-2">
                    <div className="text-xs font-extrabold text-amber-950">
                      Update {replayed.bases[selectedBase - 1]!.name} (currently on {selectedBase}B):
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedBase < 3 && (
                        <button
                          type="button"
                          onClick={() => adjustRunner(selectedBase, 'advance')}
                          className="touch-target px-3 py-1.5 rounded-lg bg-white border border-amber-400 text-xs font-bold text-neutral-900 hover:bg-amber-100"
                        >
                          +1 Base (to {selectedBase + 1}B)
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => adjustRunner(selectedBase, 'score', true)}
                        className="touch-target px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-bold hover:opacity-90"
                      >
                        Score (+RBI)
                      </button>
                      <button
                        type="button"
                        onClick={() => adjustRunner(selectedBase, 'score', false)}
                        title="Scored on overthrow, error, or wild play (no RBI credited)"
                        className="touch-target px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-bold hover:opacity-90"
                      >
                        Score (No RBI)
                      </button>
                      <button
                        type="button"
                        onClick={() => adjustRunner(selectedBase, 'out')}
                        className="touch-target px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-bold hover:opacity-90"
                      >
                        Out on Base
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Right: Thumb-Friendly Quick-Pad */}
              <div className="lg:col-span-7 bg-white rounded-xl border border-neutral-200 p-4 space-y-4">
                {/* Optional Pitch Count (Balls & Strikes) */}
                <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-extrabold uppercase text-neutral-500">B</span>
                      {[1, 2, 3].map((n) => (
                        <span
                          key={n}
                          className={`w-3.5 h-3.5 rounded-full border-2 ${
                            (state.balls ?? 0) >= n
                              ? 'bg-emerald-600 border-emerald-700'
                              : 'bg-white border-neutral-300'
                          }`}
                        />
                      ))}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-extrabold uppercase text-neutral-500">S</span>
                      {[1, 2].map((n) => (
                        <span
                          key={n}
                          className={`w-3.5 h-3.5 rounded-full border-2 ${
                            (state.strikes ?? 0) >= n
                              ? 'bg-amber-500 border-amber-600'
                              : 'bg-white border-neutral-300'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="font-mono text-sm font-black text-neutral-800">
                      {state.balls ?? 0}-{state.strikes ?? 0}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={addBall}
                      className="touch-target px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-extrabold active:scale-95 hover:opacity-95"
                    >
                      + Ball
                    </button>
                    <button
                      type="button"
                      onClick={addStrike}
                      className="touch-target px-3 py-1.5 rounded-lg bg-amber-500 text-neutral-950 text-xs font-extrabold active:scale-95 hover:opacity-95"
                    >
                      + Strike
                    </button>
                    <button
                      type="button"
                      onClick={resetCount}
                      disabled={(state.balls ?? 0) === 0 && (state.strikes ?? 0) === 0}
                      className="px-2.5 py-1.5 rounded-lg border border-neutral-300 bg-white text-xs font-bold text-neutral-600 disabled:opacity-40 hover:bg-neutral-100"
                    >
                      0-0
                    </button>
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-500 mb-2">
                    Hits
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {(['1B', '2B', '3B', 'HR'] as PlayOutcome[]).map((o) => (
                      <button
                        key={o}
                        type="button"
                        onClick={() => recordPA(o)}
                        className={`h-14 rounded-xl font-black text-lg shadow-sm active:scale-95 transition ${
                          o === 'HR'
                            ? 'text-neutral-950'
                            : 'text-white'
                        }`}
                        style={{
                          backgroundColor: o === 'HR' ? 'var(--club-accent)' : 'var(--club-primary)',
                        }}
                      >
                        {o}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-500 mb-2">
                    Walk / Reach Base
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    <button
                      type="button"
                      onClick={() => recordPA('BB')}
                      className="h-12 rounded-xl bg-sky-600 text-white font-bold text-sm active:scale-95"
                    >
                      BB (Walk)
                    </button>
                    <button
                      type="button"
                      onClick={() => recordPA('BB2')}
                      title="Softball Leinster Rule III.2.2: 12-inch batter walked before 11-inch batter gets 2 bases"
                      className="h-12 rounded-xl bg-sky-700 text-white font-bold text-xs active:scale-95"
                    >
                      BB (2 Base)
                    </button>
                    <button
                      type="button"
                      onClick={() => recordPA('E')}
                      className="h-12 rounded-xl bg-amber-500 text-neutral-950 font-bold text-sm active:scale-95"
                    >
                      Error (E)
                    </button>
                    <button
                      type="button"
                      onClick={() => recordPA('FC')}
                      className="h-12 rounded-xl bg-amber-600 text-white font-bold text-xs active:scale-95"
                    >
                      Fielder Ch.
                    </button>
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-500 mb-2">
                    Outs
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {(
                      [
                        ['GO', 'Ground Out'],
                        ['FO', 'Fly Out'],
                        ['K', 'Strikeout'],
                        ['SAC', 'Sac Fly'],
                        ['DP', 'Double Play'],
                        ['AO', 'Auto Out'],
                      ] as Array<[PlayOutcome, string]>
                    ).map(([code, label]) => (
                      <button
                        key={code}
                        type="button"
                        onClick={() => recordPA(code)}
                        className="h-12 rounded-xl bg-red-50 border border-red-300 text-red-900 font-bold text-xs px-1 active:scale-95 hover:bg-red-100"
                      >
                        <div className="text-sm font-black">{code}</div>
                        <div className="text-[9px] font-semibold opacity-75">{label}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Action Strip */}
                <div className="pt-2 border-t border-neutral-200 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={state.plays.length === 0}
                      onClick={undoLastPlay}
                      className="px-3 py-2 rounded-lg border border-neutral-300 bg-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-40"
                    >
                      <RotateCcw size={14} /> Undo
                    </button>
                    <button
                      type="button"
                      onClick={endHalfInning}
                      className="px-3 py-2 rounded-lg border border-neutral-300 bg-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <SkipForward size={14} /> End Half
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowSubBox((v) => !v)}
                      className="px-3 py-2 rounded-lg border border-neutral-300 bg-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <UserPlus size={14} /> Sub Batter
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={finishing}
                    onClick={handleFinishGame}
                    className="px-4 py-2 rounded-lg text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm"
                    style={{ backgroundColor: 'var(--club-primary)' }}
                  >
                    {state.status === 'final' ? <CheckCircle2 size={15} /> : <Flag size={15} />}
                    {finishing
                      ? 'Publishing...'
                      : state.status === 'final'
                        ? 'Re-Publish Final Box Score'
                        : 'Finish Game & Publish Box Score'}
                  </button>
                </div>

                {showSubBox && (
                  <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 flex flex-wrap items-end gap-2">
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-emerald-900 mb-1">
                        Batting Slot
                      </label>
                      <select
                        value={subSlotIdx}
                        onChange={(e) => setSubSlotIdx(Number(e.target.value))}
                        className="rounded border border-emerald-400 bg-white px-2 py-1.5 text-xs font-bold"
                      >
                        {replayed.activeOurLineup.map((b, i) => (
                          <option key={i} value={i}>
                            #{i + 1} {b.display_name} ({b.position || '-'})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-emerald-900 mb-1">
                        Substitute Entering
                      </label>
                      <select
                        value={subPlayerId}
                        onChange={(e) => setSubPlayerId(e.target.value)}
                        className="rounded border border-emerald-400 bg-white px-2 py-1.5 text-xs font-bold"
                      >
                        <option value="">Pick player...</option>
                        {players.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.display_name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <button
                      type="button"
                      onClick={applySub}
                      className="px-3 py-1.5 rounded bg-emerald-700 text-white text-xs font-bold"
                    >
                      Confirm Sub
                    </button>
                  </div>
                )}

                {/* Recent Plays Ticker */}
                {state.plays.length > 0 && (
                  <div className="pt-2 border-t border-neutral-100">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1">
                      Recent Plays ({state.plays.length} total)
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {state.plays.slice(-5).reverse().map((pl) => (
                        <span
                          key={pl.id}
                          className="px-2 py-0.5 rounded bg-neutral-100 text-[11px] font-medium text-neutral-700"
                        >
                          I{pl.inning}:{' '}
                          {pl.kind === 'pa'
                            ? `${pl.batterName} (${pl.outcome})`
                            : pl.kind === 'runner'
                              ? `${pl.batterName} ${pl.runnerAction}`
                              : pl.kind === 'sub'
                                ? `Sub ${pl.newPlayerName} -> #${(pl.slotIdx ?? 0) + 1}`
                                : 'End Half'}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {view === 'sheet' && (
            <div className="space-y-3">
              <div className="print:hidden flex gap-2">
                <button
                  type="button"
                  onClick={() => setSheetSide('us')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold ${
                    sheetSide === 'us' ? 'text-white' : 'bg-white border border-neutral-300'
                  }`}
                  style={sheetSide === 'us' ? { backgroundColor: 'var(--club-primary)' } : undefined}
                >
                  {ourTeamName} ({replayed.ourTotalRuns})
                </button>
                <button
                  type="button"
                  onClick={() => setSheetSide('opp')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold ${
                    sheetSide === 'opp' ? 'text-white' : 'bg-white border border-neutral-300'
                  }`}
                  style={sheetSide === 'opp' ? { backgroundColor: 'var(--club-primary)' } : undefined}
                >
                  {oppTeamName} ({replayed.oppTotalRuns})
                </button>
              </div>
              <System17ScorecardSvg
                teamLabel={sheetSide === 'us' ? ourTeamName : oppTeamName}
                subtitle={`${selectedEvent?.start_time.slice(0, 10) || ''} · ${selectedEvent?.title || ''}`}
                lineup={sheetSide === 'us' ? replayed.activeOurLineup : state.oppLineup}
                initialLineup={sheetSide === 'us' ? state.ourLineup : undefined}
                cells={sheetSide === 'us' ? replayed.ourCells : replayed.oppCells}
                maxInning={replayed.maxInning}
                inningRuns={sheetSide === 'us' ? replayed.ourInningRuns : replayed.oppInningRuns}
                boxRows={sheetSide === 'us' ? replayed.ourBoxRows : undefined}
                oppTotals={sheetSide === 'opp' ? replayed.oppTotals : undefined}
                primaryColor={clubConfig.theme.primary}
                accentColor={clubConfig.theme.accent}
              />
            </div>
          )}

          {view === 'lineups' && (
            <div className="grid gap-6 md:grid-cols-2">
              <div className="bg-white rounded-xl border border-neutral-200 p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="club-heading text-lg font-bold" style={{ color: 'var(--club-primary)' }}>
                    {ourTeamName} Lineup ({replayed.activeOurLineup.length})
                  </h3>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {savedLineupSlots.length > 0 && (
                      <button
                        type="button"
                        onClick={reimportCaptainLineup}
                        className="px-2.5 py-1 rounded border border-neutral-300 text-xs font-bold hover:bg-neutral-50"
                      >
                        Re-import Lineup
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleResetGame}
                      className="px-2.5 py-1 rounded border border-red-200 text-xs font-bold text-red-700 hover:bg-red-50 inline-flex items-center gap-1"
                    >
                      <Trash2 size={12} /> Reset Game
                    </button>
                    <select
                      defaultValue=""
                      onChange={(e) => {
                        addOurBatter(Number(e.target.value));
                        e.target.value = '';
                      }}
                      className="rounded border border-neutral-300 px-2 py-1 text-xs font-semibold"
                    >
                      <option value="">+ Add batter...</option>
                      {players.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.display_name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                {replayed.activeOurLineup.length === 0 ? (
                  <p className="text-xs text-neutral-500">
                    No saved lineup found in Captain Hub yet. Add batters above or set the lineup in `/captain`.
                  </p>
                ) : (
                  <ol className="divide-y divide-neutral-100 text-sm">
                    {replayed.activeOurLineup.map((b, i) => (
                      <li key={`${b.player_id}-${i}`} className="py-1.5 flex items-center justify-between">
                        <span className="font-semibold">
                          <span className="font-mono text-neutral-400 mr-2">{i + 1}.</span>
                          {b.display_name}
                        </span>
                        <span className="text-xs font-bold text-neutral-500">{b.position || '-'}</span>
                      </li>
                    ))}
                  </ol>
                )}
              </div>

              <div className="bg-white rounded-xl border border-neutral-200 p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="club-heading text-lg font-bold" style={{ color: 'var(--club-primary)' }}>
                      {oppTeamName} Lineup ({state.oppLineup.length})
                    </h3>
                    <p className="text-[11px] text-neutral-500">
                      Leave as Player 1, 2... or tap any name to type their real name.
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={state.oppLineup.length <= 9}
                      onClick={removeOppBatter}
                      title="Remove last opponent batter (down to 9 for shorthanded teams)"
                      className="px-2.5 py-1.5 rounded-lg border border-neutral-300 text-xs font-bold hover:bg-neutral-50 disabled:opacity-40"
                    >
                      - Remove
                    </button>
                    <button
                      type="button"
                      onClick={addOppBatter}
                      className="px-2.5 py-1.5 rounded-lg border border-neutral-300 text-xs font-bold hover:bg-neutral-50"
                    >
                      + Add Batter
                    </button>
                  </div>
                </div>
                <ol className="space-y-1.5">
                  {state.oppLineup.map((b, i) => (
                    <li key={b.player_id} className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-neutral-400 w-6">{i + 1}.</span>
                      <input
                        value={b.display_name}
                        onChange={(e) => renameOppBatter(i, e.target.value)}
                        className="flex-1 rounded border border-neutral-300 px-2.5 py-1 text-sm font-medium"
                      />
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
