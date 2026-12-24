import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ClipboardCopy,
  ClipboardList,
  ExternalLink,
  Printer,
  Save,
  Send,
  Users,
  Award,
  Phone,
} from 'lucide-react';
import {
  FIELDING_POSITIONS,
  normalizePosition,
  validateSoftballLeinsterLineup,
  type LineupPlayerInput,
} from '../lib/leinsterRules';
import { clubConfig } from '../lib/clubConfig';
import DugoutLineupBoard from './DugoutLineupBoard';
import BoxScoreEditor from './BoxScoreEditor';
import WalkupSoundboard from './WalkupSoundboard';

interface MatchdayEvent {
  id: number;
  slug: string;
  title: string;
  event_type: string;
  venue: string;
  start_time: string;
  status: string;
  is_home?: number;
  team_name?: string;
  opponent_name?: string;
}

interface EnrichedPlayer {
  id: number;
  display_name: string;
  first_name?: string;
  last_name?: string;
  jersey_number: string;
  gender: '' | 'M' | 'F';
  ball_size: '' | '11' | '12';
  preferred_positions: string;
  email?: string;
  phone?: string;
  nok_name?: string;
  nok_relationship?: string;
  nok_phone?: string;
  medical_notes?: string;
  is_captain?: number;
  is_co_captain?: number;
  walkup_song_url?: string;
  walkup_song_start?: number;
  games: number;
  bench_starts: number;
  avg: number;
  obp: number;
}

interface RsvpRecord {
  player_id: number;
  status: 'in' | 'out' | 'maybe';
  note: string;
}

interface TrainingLeader {
  player_id: number;
  display_name: string;
  sessions_attended: number;
}

interface Props {
  userEmail: string;
  clubName: string;
  jotformUrl: string;
}

export default function CaptainDashboard({ userEmail, clubName, jotformUrl }: Props) {
  const [tab, setTab] = useState<'lineup' | 'boxscores' | 'training' | 'contacts'>('lineup');
  const [contactSearch, setContactSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');

  const [events, setEvents] = useState<MatchdayEvent[]>([]);
  const [selectedEventId, setSelectedEventId] = useState('');
  const [players, setPlayers] = useState<EnrichedPlayer[]>([]);
  const [rsvps, setRsvps] = useState<RsvpRecord[]>([]);
  const [trainingLeaderboard, setTrainingLeaderboard] = useState<TrainingLeader[]>([]);
  const [venues, setVenues] = useState<Array<{ id: number; name: string }>>([]);

  // Quick-create training session form
  const [trTitle, setTrTitle] = useState('Club Training');
  const [trDate, setTrDate] = useState(new Date().toISOString().slice(0, 10));
  const [trTime, setTrTime] = useState('19:00');
  const [trVenueId, setTrVenueId] = useState('');
  const [creatingTraining, setCreatingTraining] = useState(false);

  const [lineup, setLineup] = useState<LineupPlayerInput[]>([]);
  const [bench, setBench] = useState<LineupPlayerInput[]>([]);
  const [lineupStatus, setLineupStatus] = useState<'draft' | 'final'>('draft');
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const playerMap = useMemo(() => {
    const m = new Map<number, EnrichedPlayer>();
    players.forEach((p) => m.set(p.id, p));
    return m;
  }, [players]);

  const rsvpMap = useMemo(() => {
    const m = new Map<number, RsvpRecord>();
    rsvps.forEach((r) => m.set(r.player_id, r));
    return m;
  }, [rsvps]);

  const loadMatchday = async (evId?: string) => {
    setLoading(true);
    try {
      const qs = evId ? `?event_id=${evId}` : '';
      const res = await fetch(`/api/captain/matchday${qs}`);
      if (!res.ok) throw new Error('Failed to load matchday data');
      const data = await res.json();
      const loadedEvents: MatchdayEvent[] = data.events || [];
      setEvents(loadedEvents);
      if (!evId) {
        const matchingForTab =
          tab === 'training'
            ? loadedEvents.filter((ev) => ev.event_type === 'training')
            : loadedEvents.filter((ev) => ev.event_type !== 'training');
        const preferredId = matchingForTab[0]?.id ?? data.selectedEventId;
        if (preferredId) {
          setSelectedEventId(String(preferredId));
          if (String(preferredId) !== String(data.selectedEventId || '')) {
            return;
          }
        }
      }

      const loadedPlayers: EnrichedPlayer[] = data.players || [];
      const loadedRsvps: RsvpRecord[] = data.rsvps || [];
      setPlayers(loadedPlayers);
      setRsvps(loadedRsvps);
      setTrainingLeaderboard(data.trainingLeaderboard || []);
      const loadedVenues: Array<{ id: number; name: string }> = data.venues || [];
      setVenues(loadedVenues);
      if (!trVenueId && loadedVenues.length > 0) {
        const bw = loadedVenues.find((v) => v.name.toLowerCase().includes('blackwater'));
        setTrVenueId(String((bw || loadedVenues[0]).id));
      }

      const pById = new Map(loadedPlayers.map((p) => [p.id, p]));
      const toSlot = (
        p: EnrichedPlayer,
        role: 'starter' | 'eh' | 'bench',
        pos = '',
        swapPos = '',
        subInning: number | null = null
      ): LineupPlayerInput => ({
        player_id: p.id,
        display_name: p.display_name,
        jersey_number: p.jersey_number || '',
        gender: p.gender || '',
        ball_size: p.ball_size || '',
        role,
        fielding_position: normalizePosition(pos),
        swap_position: normalizePosition(swapPos),
        sub_inning: subInning ? Number(subInning) : null,
      });

      if (data.savedLineup && data.savedLineup.slots?.length > 0) {
        setLineupStatus(data.savedLineup.status === 'final' ? 'final' : 'draft');
        const starters: LineupPlayerInput[] = [];
        const subs: LineupPlayerInput[] = [];
        for (const sl of data.savedLineup.slots) {
          const p = pById.get(sl.player_id);
          if (!p) continue;
          const item = toSlot(
            p,
            sl.role,
            sl.fielding_position || '',
            sl.swap_position || '',
            sl.sub_inning ?? null
          );
          if (sl.role === 'bench') subs.push(item);
          else starters.push(item);
        }
        setLineup(starters);
        setBench(subs);
      } else {
        setLineupStatus('draft');
        // Seed lineup from players who RSVP'd "in"
        const inIds = new Set(loadedRsvps.filter((r) => r.status === 'in').map((r) => r.player_id));
        const attending = loadedPlayers.filter((p) => inIds.has(p.id));
        setLineup(attending.slice(0, 10).map((p) => toSlot(p, 'starter', '')));
        setBench(attending.slice(10).map((p) => toSlot(p, 'bench', '')));
      }
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Load error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMatchday(selectedEventId || undefined);
  }, [selectedEventId]);

  const validation = useMemo(() => validateSoftballLeinsterLineup(lineup), [lineup]);
  const selectedEvent = events.find((e) => String(e.id) === selectedEventId);

  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 4000);
  };

  const moveSlot = (from: number, to: number) => {
    if (to < 0 || to >= lineup.length || from === to) return;
    const copy = [...lineup];
    const [item] = copy.splice(from, 1);
    copy.splice(to, 0, item);
    setLineup(copy);
  };

  const updatePosition = (playerId: number, pos: string) => {
    setLineup((prev) =>
      prev.map((p) =>
        p.player_id === playerId
          ? { ...p, fielding_position: pos, role: pos === 'EH' || pos === 'DH' ? 'eh' : 'starter' }
          : p
      )
    );
  };

  const updateSwapPosition = (playerId: number, swapPos: string) => {
    setLineup((prev) =>
      prev.map((p) =>
        p.player_id === playerId
          ? { ...p, swap_position: swapPos }
          : p
      )
    );
  };

  const updateBenchSub = (
    playerId: number,
    patch: { swap_position?: string; sub_inning?: number | null }
  ) => {
    setBench((prev) =>
      prev.map((p) => (p.player_id === playerId ? { ...p, ...patch } : p))
    );
  };

  const moveToBench = (playerId: number) => {
    const target = lineup.find((p) => p.player_id === playerId);
    if (!target) return;
    setLineup((prev) => prev.filter((p) => p.player_id !== playerId));
    setBench((prev) => [
      ...prev,
      { ...target, role: 'bench', fielding_position: '', swap_position: '', sub_inning: null },
    ]);
  };

  const moveToLineup = (playerId: number) => {
    const target = bench.find((p) => p.player_id === playerId);
    if (!target) return;
    setBench((prev) => prev.filter((p) => p.player_id !== playerId));
    setLineup((prev) => [
      ...prev,
      { ...target, role: 'starter', fielding_position: target.swap_position || '', swap_position: '', sub_inning: null },
    ]);
  };

  const removeFromBench = (playerId: number) => {
    setBench((prev) => prev.filter((p) => p.player_id !== playerId));
  };

  const addSquadPlayer = (playerId: number) => {
    if (!playerId) return;
    const exists =
      lineup.some((p) => p.player_id === playerId) || bench.some((p) => p.player_id === playerId);
    if (exists) return;
    const p = playerMap.get(playerId);
    if (!p) return;
    setLineup((prev) => [
      ...prev,
      {
        player_id: p.id,
        display_name: p.display_name,
        jersey_number: p.jersey_number || '',
        gender: p.gender || '',
        ball_size: p.ball_size || '',
        role: 'starter',
        fielding_position: '',
        swap_position: '',
      },
    ]);
  };

  const saveLineup = async (status: 'draft' | 'final') => {
    if (!selectedEventId) return;
    setSaving(true);
    const allSlots = [
      ...lineup.map((p, idx) => ({
        batting_order: idx + 1,
        player_id: p.player_id,
        role: p.role,
        fielding_position: p.fielding_position,
        swap_position: p.swap_position || '',
        sub_inning: null,
      })),
      ...bench.map((p, idx) => ({
        batting_order: lineup.length + idx + 1,
        player_id: p.player_id,
        role: 'bench' as const,
        fielding_position: '',
        swap_position: p.swap_position || '',
        sub_inning: p.sub_inning ?? null,
      })),
    ];

    const res = await fetch('/api/captain/lineup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event_id: Number(selectedEventId),
        status,
        small_ball_count: validation.smallBallCount,
        big_ball_count: validation.bigBallCount,
        slots: allSlots,
      }),
    });
    setSaving(false);
    if (res.ok) {
      setLineupStatus(status);
      flash(status === 'final' ? 'Final lineup published to players!' : 'Lineup draft saved!');
    } else {
      flash('Error saving lineup');
    }
  };

  const buildWhatsAppText = () => {
    const header = `${clubName} Lineup\n${selectedEvent?.title || 'Matchday'} (${selectedEvent?.start_time.slice(0, 10) || ''})\nVenue: ${selectedEvent?.venue || 'TBC'}\n`;
    const batting = lineup
      .map(
        (p, idx) =>
          `${idx + 1}. ${p.display_name}${p.jersey_number ? ` #${p.jersey_number}` : ''} (${p.fielding_position || 'TBC'}${p.swap_position ? ` -> ${p.swap_position}` : ''})`
      )
      .join('\n');
    const subs =
      bench.length > 0
        ? `\n\nSubs / Bench:\n${bench
            .map((b) => {
              const details = [
                b.swap_position ? `-> ${b.swap_position}` : '',
                b.sub_inning ? `Inn ${b.sub_inning}` : '',
              ]
                .filter(Boolean)
                .join(', ');
              return `- ${b.display_name}${details ? ` (${details})` : ''}`;
            })
            .join('\n')}`
        : '';
    return `${header}\nBatting Order:\n${batting}${subs}`;
  };

  const copyWhatsApp = async () => {
    await navigator.clipboard.writeText(buildWhatsAppText());
    flash('Copied lineup for WhatsApp!');
  };

  const openJotForm = () => {
    // Open synchronously before async clipboard write so iOS Safari does not block the popup
    window.open(jotformUrl, '_blank', 'noopener,noreferrer');
    navigator.clipboard
      ?.writeText(buildWhatsAppText())
      .then(() => flash('Copied lineup to clipboard and opened Softball Leinster JotForm!'))
      .catch(() => flash('Opened Softball Leinster JotForm!'));
  };

  const toggleTrainingAttendance = async (playerId: number) => {
    if (!selectedEventId) return;
    const prevRsvps = rsvps;
    const isAttending = rsvpMap.get(playerId)?.status === 'in';
    const nextAttended = !isAttending;

    // Optimistic update so tapping 15 players does not flash/scroll-jump
    setRsvps((prev) => {
      const filtered = prev.filter((r) => r.player_id !== playerId);
      return nextAttended
        ? [...filtered, { player_id: playerId, status: 'in', note: '' }]
        : filtered;
    });

    try {
      const res = await fetch('/api/captain/training', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event_id: Number(selectedEventId),
          player_id: playerId,
          attended: nextAttended,
        }),
      });
      if (!res.ok) {
        setRsvps(prevRsvps);
        flash('Could not save attendance change. Please retry.');
      } else {
        // Refresh leaderboard count quietly in background
        const pName = playerMap.get(playerId)?.display_name || '';
        setTrainingLeaderboard((prev) => {
          const exists = prev.some((r) => r.player_id === playerId);
          const updated = exists
            ? prev
                .map((r) =>
                  r.player_id === playerId
                    ? { ...r, sessions_attended: Math.max(0, r.sessions_attended + (nextAttended ? 1 : -1)) }
                    : r
                )
                .filter((r) => r.sessions_attended > 0)
            : nextAttended && pName
              ? [...prev, { player_id: playerId, display_name: pName, sessions_attended: 1 }]
              : prev;
          return [...updated].sort((a, b) => b.sessions_attended - a.sessions_attended);
        });
      }
    } catch {
      setRsvps(prevRsvps);
      flash('Network error saving attendance.');
    }
  };

  const unassignedSquad = players.filter(
    (p) => !lineup.some((l) => l.player_id === p.id) && !bench.some((b) => b.player_id === p.id)
  );

  const visibleEvents = useMemo(
    () =>
      tab === 'training'
        ? events.filter((ev) => ev.event_type === 'training')
        : events.filter((ev) => ev.event_type !== 'training'),
    [events, tab]
  );

  const switchTab = (nextTab: 'lineup' | 'boxscores' | 'training') => {
    setTab(nextTab);
    const matching =
      nextTab === 'training'
        ? events.filter((ev) => ev.event_type === 'training')
        : events.filter((ev) => ev.event_type !== 'training');
    if (matching.length > 0) {
      if (!matching.some((ev) => String(ev.id) === selectedEventId)) {
        setSelectedEventId(String(matching[0].id));
      }
    } else {
      setSelectedEventId('');
      setRsvps([]);
    }
  };

  const handleCreateTraining = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trDate) return;
    setCreatingTraining(true);
    try {
      const res = await fetch('/api/captain/training', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create_session',
          title: trTitle || 'Club Training',
          start_time: `${trDate.trim()}T${(trTime || '19:00').trim()}`,
          venue_id: trVenueId ? Number(trVenueId) : null,
        }),
      });
      const data = await res.json();
      if (res.ok && data.id) {
        flash(`Created training session "${data.title}"! Ready to check players in.`);
        setSelectedEventId(String(data.id));
        await loadMatchday(String(data.id));
      } else {
        flash(data.error || 'Error creating training session');
      }
    } finally {
      setCreatingTraining(false);
    }
  };

  const checkedInCount = rsvps.filter((r) => r.status === 'in').length;

  return (
    <div className="space-y-6">
      {/* Screen-only Header & Tabs */}
      <div className="print:hidden flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="club-heading text-3xl font-bold" style={{ color: 'var(--club-primary)' }}>
            Captain Matchday Hub
          </h1>
          <p className="text-xs text-neutral-500">Signed in as {userEmail}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => switchTab('lineup')}
            className={`touch-target px-4 py-2 rounded-lg font-bold text-sm inline-flex items-center gap-2 ${
              tab === 'lineup' ? 'text-neutral-900 shadow-sm' : 'bg-white border border-neutral-200'
            }`}
            style={tab === 'lineup' ? { backgroundColor: 'var(--club-accent)' } : undefined}
          >
            <Users size={16} /> Lineup Builder
          </button>
          <button
            type="button"
            onClick={() => switchTab('boxscores')}
            className={`touch-target px-4 py-2 rounded-lg font-bold text-sm inline-flex items-center gap-2 ${
              tab === 'boxscores' ? 'text-neutral-900 shadow-sm' : 'bg-white border border-neutral-200'
            }`}
            style={tab === 'boxscores' ? { backgroundColor: 'var(--club-accent)' } : undefined}
          >
            <ClipboardList size={16} /> Box Scores
          </button>
          <button
            type="button"
            onClick={() => switchTab('training')}
            className={`touch-target px-4 py-2 rounded-lg font-bold text-sm inline-flex items-center gap-2 ${
              tab === 'training' ? 'text-neutral-900 shadow-sm' : 'bg-white border border-neutral-200'
            }`}
            style={tab === 'training' ? { backgroundColor: 'var(--club-accent)' } : undefined}
          >
            <Award size={16} /> Training Check-In
          </button>
          <button
            type="button"
            onClick={() => setTab('contacts')}
            className={`touch-target px-4 py-2 rounded-lg font-bold text-sm inline-flex items-center gap-2 ${
              tab === 'contacts' ? 'text-neutral-900 shadow-sm' : 'bg-white border border-neutral-200'
            }`}
            style={tab === 'contacts' ? { backgroundColor: 'var(--club-accent)' } : undefined}
          >
            <Phone size={16} /> Contacts &amp; NOK
          </button>
        </div>
      </div>

      {/* Event Selector (screen only) */}
      <div className="print:hidden bg-white rounded-xl border border-neutral-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex-1">
          <label className="block text-xs font-bold uppercase text-neutral-500 mb-1">
            {tab === 'training' ? 'Select Training Session' : 'Select Match / Tournament'}
          </label>
          <select
            value={selectedEventId}
            onChange={(e) => setSelectedEventId(e.target.value)}
            className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-sm font-semibold"
          >
            {visibleEvents.length === 0 ? (
              <option value="">
                {tab === 'training' ? '-- No training sessions yet (create one below) --' : '-- No fixtures found --'}
              </option>
            ) : (
              visibleEvents.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  [{ev.event_type.toUpperCase()}] {ev.start_time.slice(0, 10)} - {ev.title}
                  {ev.venue ? ` (${ev.venue})` : ''}
                </option>
              ))
            )}
          </select>
        </div>
        {selectedEventId && (
          <div className="flex flex-wrap gap-2">
            {tab !== 'training' && (
              <a
                href={`/scorekeeper?event=${selectedEventId}`}
                className="touch-target px-4 py-2 rounded-lg text-white text-xs font-bold inline-flex items-center justify-center hover:opacity-90"
                style={{ backgroundColor: 'var(--club-primary)' }}
              >
                Open Live Scorekeeper
              </a>
            )}
            <a
              href={`/rsvp?event=${selectedEventId}`}
              className="touch-target px-4 py-2 rounded-lg border border-neutral-300 text-xs font-bold inline-flex items-center justify-center hover:bg-neutral-50"
            >
              Open Player RSVP Link
            </a>
          </div>
        )}
      </div>

      {notice && (
        <div className="print:hidden rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">
          {notice}
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-xl border border-neutral-200 p-6 text-sm text-neutral-500">
          Loading matchday data...
        </div>
      ) : tab === 'boxscores' ? (
        <BoxScoreEditor
          events={events}
          players={players}
          selectedEventId={selectedEventId}
          showEventSelector={false}
          onSaved={(msg) => {
            flash(msg);
            loadMatchday(selectedEventId);
          }}
        />
      ) : tab === 'lineup' ? (
        <>
          {/* Live Softball Leinster Rules Engine Banner */}
          <div
            className={`print:hidden rounded-xl border-2 p-4 ${
              validation.status === 'valid'
                ? 'bg-emerald-50 border-emerald-400 text-emerald-950'
                : validation.status === 'warning'
                  ? 'bg-amber-50 border-amber-400 text-amber-950'
                  : 'bg-red-50 border-red-400 text-red-950'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <div className="font-extrabold text-sm flex items-center gap-2">
                {validation.status === 'valid' ? (
                  <CheckCircle2 size={18} className="text-emerald-700" />
                ) : (
                  <AlertTriangle size={18} />
                )}
                Softball Leinster Rules Validator:{' '}
                <span className="uppercase">{validation.status}</span>
              </div>
              <div className="flex flex-wrap gap-2 text-xs font-bold">
                <span className="px-2 py-0.5 rounded bg-white/80">
                  Batters: {validation.starterCount}
                </span>
                <span className="px-2 py-0.5 rounded bg-white/80">
                  Ball Split: {validation.bigBallCount}x12&quot; / {validation.smallBallCount}x11&quot;
                </span>
                <span className="px-2 py-0.5 rounded bg-white/80 uppercase">
                  Status: {lineupStatus}
                </span>
              </div>
            </div>
            {validation.issues.length > 0 ? (
              <ul className="list-disc pl-5 text-xs space-y-1">
                {validation.issues.map((iss, i) => (
                  <li key={i} className="font-medium">
                    [{iss.severity.toUpperCase()}] {iss.message}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs font-medium">
                Lineup meets co-ed starter count, 11&quot;/12&quot; ball-size alternation (including wrap-around), and defensive position checks.
              </p>
            )}
          </div>

          {/* Action & Export Toolbar */}
          <div className="print:hidden flex flex-wrap gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => saveLineup('draft')}
              className="touch-target px-4 py-2 rounded-lg border border-neutral-300 bg-white font-bold text-sm inline-flex items-center gap-1.5 hover:bg-neutral-50"
            >
              <Save size={16} /> Save Draft
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => saveLineup('final')}
              className="touch-target px-4 py-2 rounded-lg text-white font-bold text-sm inline-flex items-center gap-1.5"
              style={{ backgroundColor: 'var(--club-primary)' }}
            >
              <Send size={16} /> Publish Final
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="touch-target px-4 py-2 rounded-lg font-bold text-sm text-neutral-900 inline-flex items-center gap-1.5"
              style={{ backgroundColor: 'var(--club-accent)' }}
            >
              <Printer size={16} /> Umpire PDF
            </button>
            <button
              type="button"
              onClick={copyWhatsApp}
              className="touch-target px-4 py-2 rounded-lg border border-neutral-300 bg-white font-bold text-sm inline-flex items-center gap-1.5 hover:bg-neutral-50"
            >
              <ClipboardCopy size={16} /> Copy WhatsApp
            </button>
            {jotformUrl && (
              <button
                type="button"
                onClick={openJotForm}
                className="touch-target px-4 py-2 rounded-lg border border-neutral-300 bg-white font-bold text-sm inline-flex items-center gap-1.5 hover:bg-neutral-50"
              >
                <ExternalLink size={16} /> Leinster JotForm
              </button>
            )}
          </div>

          {/* Interactive Lineup Builder (Screen) */}
          <div className="print:hidden grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2 bg-white rounded-xl shadow-sm border border-neutral-200 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="club-heading text-xl font-bold" style={{ color: 'var(--club-primary)' }}>
                  Batting Order ({lineup.length})
                </h2>
                <select
                  defaultValue=""
                  onChange={(e) => {
                    addSquadPlayer(Number(e.target.value));
                    e.target.value = '';
                  }}
                  className="rounded-lg border border-neutral-300 px-2.5 py-1.5 text-xs font-semibold"
                >
                  <option value="">+ Add squad player...</option>
                  {unassignedSquad.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.display_name} {p.ball_size ? `(${p.ball_size}")` : ''}
                    </option>
                  ))}
                </select>
              </div>

              {lineup.length === 0 ? (
                <p className="text-sm text-neutral-500 py-4">
                  No batters added yet. Add players from the dropdown above or wait for RSVPs.
                </p>
              ) : (
                <ul className="space-y-2">
                  {lineup.map((slot, idx) => {
                    const stats = playerMap.get(slot.player_id);
                    return (
                      <li
                        key={slot.player_id}
                        draggable
                        onDragStart={() => setDragIdx(idx)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => {
                          if (dragIdx !== null) moveSlot(dragIdx, idx);
                          setDragIdx(null);
                        }}
                        className="rounded-lg border border-neutral-200 p-3 flex flex-wrap items-center justify-between gap-2 bg-neutral-50/50 hover:bg-neutral-50"
                        style={{ borderLeft: '4px solid var(--club-primary)' }}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="font-mono font-extrabold text-sm w-6 text-neutral-500">
                            {idx + 1}.
                          </span>
                          <div className="min-w-0">
                            <div className="font-bold text-sm truncate">
                              {slot.display_name}{' '}
                              {slot.jersey_number && (
                                <span className="text-neutral-400 font-normal">#{slot.jersey_number}</span>
                              )}
                              {slot.ball_size && (
                                <span className="ml-1.5 px-1.5 py-0.5 rounded bg-neutral-200 text-[10px] font-bold">
                                  {slot.ball_size}&quot;
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-neutral-500">
                              AVG {Number(stats?.avg || 0).toFixed(3)} · OBP{' '}
                              {Number(stats?.obp || 0).toFixed(3)} · Bench Starts:{' '}
                              <strong>{stats?.bench_starts || 0}</strong>
                              {stats?.preferred_positions ? ` · Pref: ${stats.preferred_positions}` : ''}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <select
                            value={slot.fielding_position}
                            onChange={(e) => updatePosition(slot.player_id, e.target.value)}
                            title="Starting defensive position (Inning 1)"
                            className="rounded border border-neutral-300 bg-white px-2 py-1.5 text-xs font-bold"
                          >
                            <option value="">Start Pos</option>
                            {FIELDING_POSITIONS.map((pos) => (
                              <option key={pos} value={pos}>
                                {pos}
                              </option>
                            ))}
                          </select>
                          <select
                            value={slot.swap_position || ''}
                            onChange={(e) => updateSwapPosition(slot.player_id, e.target.value)}
                            title="Optional 2nd-half / mid-game swap position"
                            className={`rounded border px-2 py-1.5 text-xs font-bold ${
                              slot.swap_position
                                ? 'border-amber-400 bg-amber-50 text-amber-950'
                                : 'border-neutral-200 bg-white text-neutral-500'
                            }`}
                          >
                            <option value="">Swap...</option>
                            {FIELDING_POSITIONS.map((pos) => (
                              <option key={pos} value={pos}>
                                → {pos}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => moveSlot(idx, idx - 1)}
                            disabled={idx === 0}
                            className="p-1.5 rounded border border-neutral-300 bg-white disabled:opacity-30"
                            aria-label="Move up"
                          >
                            <ArrowUp size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveSlot(idx, idx + 1)}
                            disabled={idx === lineup.length - 1}
                            className="p-1.5 rounded border border-neutral-300 bg-white disabled:opacity-30"
                            aria-label="Move down"
                          >
                            <ArrowDown size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveToBench(slot.player_id)}
                            className="px-2 py-1.5 rounded border border-neutral-300 bg-white text-[11px] font-bold text-neutral-700 hover:bg-neutral-100"
                          >
                            Bench
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-neutral-200 p-5 space-y-3">
              <h2 className="club-heading text-xl font-bold" style={{ color: 'var(--club-primary)' }}>
                Bench / Subs ({bench.length})
              </h2>
              {bench.length === 0 ? (
                <p className="text-xs text-neutral-500">No players on the bench.</p>
              ) : (
                <ul className="space-y-2">
                  {bench.map((b) => {
                    const stats = playerMap.get(b.player_id);
                    return (
                      <li
                        key={b.player_id}
                        className="rounded-lg border border-neutral-200 p-3 space-y-2 text-sm bg-neutral-50/50"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <div className="font-semibold">
                              {b.display_name} {b.ball_size ? `(${b.ball_size}")` : ''}
                            </div>
                            <div className="text-[11px] text-neutral-500">
                              Bench Starts: {stats?.bench_starts || 0} · OBP{' '}
                              {Number(stats?.obp || 0).toFixed(3)}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => moveToLineup(b.player_id)}
                              className="px-2.5 py-1.5 rounded text-xs font-bold text-white"
                              style={{ backgroundColor: 'var(--club-primary)' }}
                            >
                              Add In
                            </button>
                            <button
                              type="button"
                              onClick={() => removeFromBench(b.player_id)}
                              title="Remove player from matchday card"
                              aria-label={`Remove ${b.display_name} from bench`}
                              className="px-2 py-1.5 rounded border border-red-200 bg-white text-xs font-bold text-red-700 hover:bg-red-50"
                            >
                              ×
                            </button>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-neutral-200/70">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                            Sub Entry:
                          </span>
                          <select
                            value={b.swap_position || ''}
                            onChange={(e) =>
                              updateBenchSub(b.player_id, { swap_position: e.target.value })
                            }
                            title="Position this substitute moves into"
                            className={`rounded border px-2 py-1 text-xs font-bold ${
                              b.swap_position
                                ? 'border-amber-400 bg-amber-50 text-amber-950'
                                : 'border-neutral-300 bg-white text-neutral-600'
                            }`}
                          >
                            <option value="">Moves to Pos...</option>
                            {FIELDING_POSITIONS.map((pos) => (
                              <option key={pos} value={pos}>
                                → {pos}
                              </option>
                            ))}
                          </select>
                          <select
                            value={b.sub_inning ? String(b.sub_inning) : ''}
                            onChange={(e) =>
                              updateBenchSub(b.player_id, {
                                sub_inning: e.target.value ? Number(e.target.value) : null,
                              })
                            }
                            title="Inning this substitute enters the game"
                            className={`rounded border px-2 py-1 text-xs font-bold ${
                              b.sub_inning
                                ? 'border-amber-400 bg-amber-50 text-amber-950'
                                : 'border-neutral-300 bg-white text-neutral-600'
                            }`}
                          >
                            <option value="">Inning...</option>
                            {[2, 3, 4, 5, 6, 7, 8].map((inn) => (
                              <option key={inn} value={inn}>
                                Inn {inn}
                              </option>
                            ))}
                          </select>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>

          {/* Live Visual Dugout Diamond Board */}
          {lineup.length > 0 && (
            <div className="print:hidden bg-white rounded-xl shadow-sm border border-neutral-200 p-5">
              <DugoutLineupBoard
                title={selectedEvent?.title || `${clubName} Lineup`}
                subtitle={`${selectedEvent?.start_time.slice(0, 10) || ''}${selectedEvent?.venue ? ` · ${selectedEvent.venue}` : ''} · Split: ${validation.bigBallCount}x12" / ${validation.smallBallCount}x11"`}
                battingOrder={lineup}
                bench={bench}
                primaryColor={clubConfig.theme.primary}
                darkColor={clubConfig.theme.dark}
                accentColor={clubConfig.theme.accent}
              />
            </div>
          )}

          {(lineup.length > 0 || bench.length > 0) && (
            <WalkupSoundboard
              title="Lineup Walk-Up Soundboard"
              slots={[...lineup, ...bench].map((s, idx) => {
                const ep = playerMap.get(s.player_id);
                return {
                  batting_order: idx + 1,
                  player_id: s.player_id,
                  display_name: s.display_name,
                  jersey_number: s.jersey_number,
                  role: s.role,
                  walkup_song_url: ep?.walkup_song_url || '',
                  walkup_song_start: ep?.walkup_song_start || 0,
                };
              })}
            />
          )}

          {/* Printable Landscape 2-Up Side-by-Side Softball Leinster Umpire & Opposing Captain Lineup Card */}
          <div className="hidden print:block text-black text-[11px] leading-tight">
            <style>{`@media print { @page { size: A4 landscape; margin: 8mm; } }`}</style>
            <div className="grid grid-cols-2">
              {(['Umpire Copy', 'Opposing Captain Copy'] as const).map((copyLabel, copyIdx) => {
                const isoDate = selectedEvent?.start_time?.slice(0, 10) || '';
                const formattedDate = isoDate.includes('-')
                  ? isoDate.split('-').reverse().join('/')
                  : isoDate;
                const teamLabel = selectedEvent?.team_name || clubName;
                const homeAwayLabel = selectedEvent?.is_home === 1 ? 'Home' : 'Away';
                const oppLabel = selectedEvent?.opponent_name || selectedEvent?.title || '';
                const fullNameFor = (playerId: number, fallback: string) => {
                  const ep = playerMap.get(playerId);
                  const full = [ep?.first_name, ep?.last_name].filter(Boolean).join(' ').trim();
                  return full || fallback;
                };
                const battingRowsCount = Math.max(12, lineup.length);
                const subLetters = ['A', 'B', 'C', 'D'];

                return (
                  <div
                    key={copyLabel}
                    className={
                      copyIdx === 0
                        ? 'pr-5 border-r-2 border-dashed border-neutral-500 flex flex-col justify-between'
                        : 'pl-5 flex flex-col justify-between'
                    }
                  >
                    <div>
                      {/* Card Header with League Logo */}
                      <div className="flex items-center justify-between border-b-2 border-black pb-2 mb-2.5">
                        <div className="flex items-center gap-2">
                          {clubConfig.league.logoPath && (
                            <img
                              src={clubConfig.league.logoPath}
                              alt={clubConfig.league.name}
                              className="w-9 h-9 object-contain"
                            />
                          )}
                          <div>
                            <div className="text-xs font-extrabold uppercase tracking-wide">
                              {clubConfig.league.name}
                            </div>
                            <div className="text-[10px] font-bold text-neutral-700 uppercase">
                              Official Lineup Card ({copyLabel})
                            </div>
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="inline-block px-2 py-0.5 border-2 border-black text-[11px] font-extrabold uppercase">
                            {homeAwayLabel}
                          </span>
                        </div>
                      </div>

                      {/* Match Metadata */}
                      <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] mb-2.5">
                        <div>
                          <span className="font-bold">Team:</span>{' '}
                          <span className="font-extrabold underline">{teamLabel}</span>
                        </div>
                        <div>
                          <span className="font-bold">Date:</span>{' '}
                          <span className="font-semibold underline">{formattedDate}</span>
                        </div>
                        <div className="col-span-2">
                          <span className="font-bold">Oppt.:</span>{' '}
                          <span className="font-semibold underline">{oppLabel}</span>
                        </div>
                      </div>

                      {/* Batting Order Table */}
                      <table className="w-full border-collapse border border-black mb-3">
                        <thead>
                          <tr className="bg-neutral-100">
                            <th className="border border-black px-1.5 py-1 text-center w-6">#</th>
                            <th className="border border-black px-1.5 py-1 text-left">Name</th>
                            <th className="border border-black px-1.5 py-1 text-center w-11">Pos.</th>
                            <th className="border border-black px-1.5 py-1 text-center w-9">#</th>
                            <th className="border border-black px-1.5 py-1 text-left w-28">Changes</th>
                          </tr>
                        </thead>
                        <tbody>
                          {Array.from({ length: battingRowsCount }).map((_, idx) => {
                            const p = lineup[idx];
                            return (
                              <tr key={idx}>
                                <td className="border border-black px-1.5 py-1 text-center font-bold">
                                  {idx + 1}
                                </td>
                                <td className="border border-black px-1.5 py-1 font-semibold">
                                  {p ? (
                                    <>
                                      {fullNameFor(p.player_id, p.display_name)}
                                      {p.ball_size ? (
                                        <span className="ml-1 text-[9px] text-neutral-600">
                                          ({p.ball_size}&quot;)
                                        </span>
                                      ) : null}
                                    </>
                                  ) : (
                                    '\u00A0'
                                  )}
                                </td>
                                <td className="border border-black px-1.5 py-1 text-center font-bold">
                                  {p?.fielding_position || ''}
                                </td>
                                <td className="border border-black px-1.5 py-1 text-center">
                                  {p?.jersey_number || ''}
                                </td>
                                <td className="border border-black px-1.5 py-1 text-[9px]">
                                  {p?.swap_position ? `Swap -> ${p.swap_position}` : ''}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>

                      {/* Substitutes Table */}
                      <table className="w-full border-collapse border border-black mb-3">
                        <thead>
                          <tr className="bg-neutral-100">
                            <th className="border border-black px-1.5 py-1 text-center w-6">Sub</th>
                            <th className="border border-black px-1.5 py-1 text-left">Substitutes</th>
                            <th className="border border-black px-1.5 py-1 text-center w-9">#</th>
                            <th className="border border-black px-1.5 py-1 text-center w-24">Inning Entered</th>
                          </tr>
                        </thead>
                        <tbody>
                          {subLetters.map((letter, sIdx) => {
                            const sub = bench[sIdx];
                            return (
                              <tr key={letter}>
                                <td className="border border-black px-1.5 py-1 text-center font-bold">
                                  {letter}
                                </td>
                                <td className="border border-black px-1.5 py-1 font-medium">
                                  {sub ? fullNameFor(sub.player_id, sub.display_name) : '\u00A0'}
                                </td>
                                <td className="border border-black px-1.5 py-1 text-center">
                                  {sub?.jersey_number || ''}
                                </td>
                                <td className="border border-black px-1.5 py-1 text-center text-[10px] font-semibold">
                                  {sub && (sub.sub_inning || sub.swap_position)
                                    ? [
                                        sub.sub_inning ? `Inn ${sub.sub_inning}` : '',
                                        sub.swap_position ? `(${sub.swap_position})` : '',
                                      ]
                                        .filter(Boolean)
                                        .join(' ')
                                    : ''}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>

                      {/* Inning Scoreboard */}
                      <table className="w-full border-collapse border border-black text-center mb-2">
                        <thead>
                          <tr className="bg-neutral-100">
                            <th className="border border-black px-1.5 py-1 text-left w-14">Inning</th>
                            {[1, 2, 3, 4, 5, 6, 7, 8].map((inn) => (
                              <th key={inn} className="border border-black px-1 py-1">
                                {inn}
                              </th>
                            ))}
                            <th className="border border-black px-1.5 py-1 font-extrabold w-10">Tot</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr>
                            <td className="border border-black px-1.5 py-1.5 text-left font-bold">Away</td>
                            {[1, 2, 3, 4, 5, 6, 7, 8].map((inn) => (
                              <td key={inn} className="border border-black px-1 py-1.5" />
                            ))}
                            <td className="border border-black px-1.5 py-1.5" />
                          </tr>
                          <tr>
                            <td className="border border-black px-1.5 py-1.5 text-left font-bold">Home</td>
                            {[1, 2, 3, 4, 5, 6, 7, 8].map((inn) => (
                              <td key={inn} className="border border-black px-1 py-1.5" />
                            ))}
                            <td className="border border-black px-1.5 py-1.5" />
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    <div className="flex items-center justify-between text-[9px] text-neutral-700 pt-1">
                      <span>Ball Split: {validation.bigBallCount}x12&quot; / {validation.smallBallCount}x11&quot;</span>
                      <span className="italic">Separate and hand to umpire &amp; opposing captain</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      ) : tab === 'contacts' ? (
        <div className="print:hidden bg-white rounded-xl shadow-sm border border-neutral-200 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="club-heading text-xl font-bold" style={{ color: 'var(--club-primary)' }}>
                Squad Contacts &amp; Next of Kin (Private)
              </h2>
              <p className="text-xs text-neutral-500">
                Visible only to captains, co-captains, and admins. Never shown on the public site.
              </p>
            </div>
            <input
              type="search"
              value={contactSearch}
              onChange={(e) => setContactSearch(e.target.value)}
              placeholder="Search player name..."
              className="rounded-lg border border-neutral-300 px-3 py-2 text-sm w-full sm:w-64"
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-neutral-200 text-neutral-500 uppercase">
                  <th className="py-2 pr-3">Player</th>
                  <th className="py-2 pr-3">Phone &amp; Email</th>
                  <th className="py-2 pr-3">Next of Kin / Emergency</th>
                  <th className="py-2">Medical Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {players
                  .filter((p) => {
                    const q = contactSearch.trim().toLowerCase();
                    if (!q) return true;
                    const full = `${p.display_name} ${p.first_name || ''} ${p.last_name || ''}`.toLowerCase();
                    return full.includes(q);
                  })
                  .map((p) => {
                    const fullName = `${p.first_name || ''} ${p.last_name || ''}`.trim();
                    return (
                      <tr key={p.id} className="align-top">
                        <td className="py-2.5 pr-3">
                          <div className="font-bold text-neutral-900">
                            {fullName || p.display_name}
                          </div>
                          {fullName && fullName !== p.display_name && (
                            <div className="text-[11px] text-neutral-500">Public: {p.display_name}</div>
                          )}
                        </td>
                        <td className="py-2.5 pr-3 space-y-0.5">
                          {p.phone ? (
                            <div>
                              <a href={`tel:${p.phone}`} className="font-semibold text-emerald-800 hover:underline">
                                {p.phone}
                              </a>
                            </div>
                          ) : (
                            <div className="text-neutral-400">No phone</div>
                          )}
                          {p.email && <div className="text-neutral-500 font-mono text-[11px]">{p.email}</div>}
                        </td>
                        <td className="py-2.5 pr-3 space-y-0.5">
                          {p.nok_name || p.nok_phone ? (
                            <>
                              <div className="font-semibold text-neutral-900">
                                {p.nok_name || 'Emergency Contact'}
                                {p.nok_relationship ? ` (${p.nok_relationship})` : ''}
                              </div>
                              {p.nok_phone && (
                                <a href={`tel:${p.nok_phone}`} className="font-bold text-red-700 hover:underline">
                                  {p.nok_phone}
                                </a>
                              )}
                            </>
                          ) : (
                            <span className="text-neutral-400">Not set</span>
                          )}
                        </td>
                        <td className="py-2.5 text-neutral-700 max-w-xs whitespace-pre-line">
                          {p.medical_notes ? (
                            <span className="inline-block rounded bg-amber-50 border border-amber-200 px-2 py-0.5 text-amber-950">
                              {p.medical_notes}
                            </span>
                          ) : (
                            <span className="text-neutral-400">-</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Training Attendance Tab */
        <div className="print:hidden space-y-6">
          {/* Quick Create Training Session */}
          <form
            onSubmit={handleCreateTraining}
            className="bg-white rounded-xl shadow-sm border border-neutral-200 p-5 space-y-3"
          >
            <div>
              <h2 className="club-heading text-lg font-bold" style={{ color: 'var(--club-primary)' }}>
                + Start a New Training Session
              </h2>
              <p className="text-xs text-neutral-500">
                Creates a training event immediately (also visible in Fixtures &amp; Player RSVP) and opens it for check-in below.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-4 items-end">
              <div>
                <label className="block text-[11px] font-bold uppercase text-neutral-500 mb-1">Title</label>
                <input
                  value={trTitle}
                  onChange={(e) => setTrTitle(e.target.value)}
                  placeholder="Club Training"
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-neutral-500 mb-1">
                  Date (YYYY-MM-DD) &amp; Time
                </label>
                <div className="grid grid-cols-5 gap-1.5">
                  <input
                    type="text"
                    required
                    pattern="\d{4}-\d{2}-\d{2}"
                    title="Use YYYY-MM-DD format (e.g. 2027-01-25)"
                    value={trDate}
                    onChange={(e) => setTrDate(e.target.value)}
                    placeholder="YYYY-MM-DD"
                    className="col-span-3 rounded-lg border border-neutral-300 px-2.5 py-2 text-sm font-mono"
                  />
                  <input
                    type="text"
                    required
                    pattern="\d{2}:\d{2}"
                    title="Use 24-hour HH:MM format (e.g. 19:00)"
                    value={trTime}
                    onChange={(e) => setTrTime(e.target.value)}
                    placeholder="19:00"
                    className="col-span-2 rounded-lg border border-neutral-300 px-2.5 py-2 text-sm font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-neutral-500 mb-1">Venue</label>
                <select
                  value={trVenueId}
                  onChange={(e) => setTrVenueId(e.target.value)}
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="">-- Select venue --</option>
                  {venues.map((v) => (
                    <option key={v.id} value={v.id}>{v.name}</option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                disabled={creatingTraining}
                className="touch-target px-4 py-2 rounded-lg text-white font-bold text-sm hover:opacity-90"
                style={{ backgroundColor: 'var(--club-primary)' }}
              >
                {creatingTraining ? 'Creating...' : 'Create & Check In'}
              </button>
            </div>
          </form>

          <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2 bg-white rounded-xl shadow-sm border border-neutral-200 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="club-heading text-xl font-bold" style={{ color: 'var(--club-primary)' }}>
                    Tap Players Present
                  </h2>
                  <p className="text-xs text-neutral-500">
                    {selectedEvent
                      ? `${selectedEvent.title} · ${selectedEvent.start_time.slice(0, 10)}${selectedEvent.venue ? ` · ${selectedEvent.venue}` : ''}`
                      : 'Create or select a training session above to start checking players in.'}
                  </p>
                </div>
                {selectedEvent && (
                  <span
                    className="px-3 py-1 rounded-full text-xs font-extrabold text-neutral-900"
                    style={{ backgroundColor: 'var(--club-accent)' }}
                  >
                    Checked In: {checkedInCount}
                  </span>
                )}
              </div>

              {!selectedEvent ? (
                <p className="text-sm text-neutral-500 py-4">
                  No training session selected yet. Use the form above to add tonight&apos;s session!
                </p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {players.map((p) => {
                    const present = rsvpMap.get(p.id)?.status === 'in';
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => toggleTrainingAttendance(p.id)}
                        className={`touch-target rounded-lg border-2 px-3 py-2 text-left text-sm font-bold transition ${
                          present
                            ? 'bg-emerald-700 text-white border-emerald-800 shadow-sm'
                            : 'bg-white text-neutral-800 border-neutral-200 hover:bg-neutral-50'
                        }`}
                      >
                        <div className="truncate">{p.display_name}</div>
                        <div className={`text-[10px] ${present ? 'text-emerald-100' : 'text-neutral-400'}`}>
                          {present ? 'Checked In' : 'Tap to mark in'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-neutral-200 p-5 space-y-3">
              <h2 className="club-heading text-xl font-bold" style={{ color: 'var(--club-primary)' }}>
                Most Trained Leaderboard
              </h2>
              {trainingLeaderboard.length === 0 ? (
                <p className="text-xs text-neutral-500">
                  No training sessions checked in yet. Create a training session above and tap players present!
                </p>
              ) : (
                <ol className="divide-y divide-neutral-100 text-sm">
                  {trainingLeaderboard.map((row, i) => (
                    <li key={row.player_id} className="py-2 flex justify-between">
                      <span className="font-medium">
                        {i + 1}. {row.display_name}
                      </span>
                      <span className="font-bold" style={{ color: 'var(--club-primary)' }}>
                        {row.sessions_attended}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
