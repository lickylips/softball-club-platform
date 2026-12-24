import React, { useEffect, useState } from 'react';
import { Check, HelpCircle, X, Users } from 'lucide-react';
import { clubConfig } from '../lib/clubConfig';
import DugoutLineupBoard from './DugoutLineupBoard';
import WalkupSoundboard from './WalkupSoundboard';

interface EventItem {
  id: number;
  title: string;
  event_type: string;
  venue: string;
  venue_map_url?: string;
  venue_notes?: string;
  start_time: string;
  status: string;
  team_name?: string;
}

interface PlayerItem {
  id: number;
  display_name: string;
  jersey_number: string;
  gender: string;
  ball_size: string;
}

interface RsvpRow {
  player_id: number;
  display_name: string;
  gender: string;
  ball_size: string;
  status: 'in' | 'out' | 'maybe';
  note: string;
  team_name?: string | null;
}

interface PublishedLineup {
  status: string;
  small_ball_count: number;
  big_ball_count: number;
  slots: Array<{
    batting_order: number;
    player_id: number;
    role: string;
    fielding_position: string;
    swap_position?: string;
    sub_inning?: number | null;
    display_name: string;
    jersey_number: string;
    ball_size?: string;
    walkup_song_url?: string;
    walkup_song_start?: number;
  }>;
}

const STORAGE_CODE_KEY = 'scp_join_code';

export default function PlayerRsvpApp({ initialEventId }: { initialEventId?: string }) {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [selectedEventId, setSelectedEventId] = useState(initialEventId || '');
  const [players, setPlayers] = useState<PlayerItem[]>([]);
  const [signedInPlayer, setSignedInPlayer] = useState<PlayerItem | null>(null);
  const [canManageOthers, setCanManageOthers] = useState(false);
  const [clubTeams, setClubTeams] = useState<Array<{ id: number; name: string }>>([]);
  const [rsvps, setRsvps] = useState<RsvpRow[]>([]);
  const [publishedLineup, setPublishedLineup] = useState<PublishedLineup | null>(null);
  const [requireJoinCode, setRequireJoinCode] = useState(false);

  const [myPlayerId, setMyPlayerId] = useState('');
  const [switchingPlayer, setSwitchingPlayer] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);

  useEffect(() => {
    const savedCode = localStorage.getItem(STORAGE_CODE_KEY);
    if (savedCode) setJoinCode(savedCode);
  }, []);

  const fetchData = async (evId?: string) => {
    setLoading(true);
    try {
      const qs = evId ? `?event_id=${evId}` : '';
      const res = await fetch(`/api/rsvp${qs}`);
      if (!res.ok) return;
      const data = await res.json();
      setEvents(data.events || []);
      const nextSelected = data.selectedEventId ? String(data.selectedEventId) : '';
      if (nextSelected !== (evId || '')) {
        setSelectedEventId(nextSelected);
      }
      setPlayers(data.players || []);
      setSignedInPlayer(data.signedInPlayer || null);
      setCanManageOthers(Boolean(data.canManageOthers));
      setClubTeams(data.clubTeams || []);
      setRsvps(data.rsvps || []);
      setPublishedLineup(data.publishedLineup || null);
      setRequireJoinCode(Boolean(data.requireJoinCode));
      if (data.signedInPlayerId && (!myPlayerId || !data.canManageOthers)) {
        setMyPlayerId(String(data.signedInPlayerId));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData(selectedEventId || undefined);
  }, [selectedEventId]);

  const currentRsvp = rsvps.find((r) => String(r.player_id) === myPlayerId);
  useEffect(() => {
    setNote(currentRsvp?.note || '');
  }, [myPlayerId, selectedEventId, currentRsvp?.note]);

  const handleSelectPlayer = (val: string) => {
    setMyPlayerId(val);
    if (val) setSwitchingPlayer(false);
  };

  const submitRsvp = async (status: 'in' | 'maybe' | 'out') => {
    if (!myPlayerId || !selectedEventId) {
      setIsError(true);
      setMessage('Please pick your name first.');
      return;
    }
    setSaving(true);
    setMessage('');
    setIsError(false);
    if (joinCode) localStorage.setItem(STORAGE_CODE_KEY, joinCode);

    const res = await fetch('/api/rsvp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event_id: Number(selectedEventId),
        player_id: Number(myPlayerId),
        status,
        note,
        join_code: joinCode,
      }),
    });
    setSaving(false);
    if (res.ok) {
      setIsError(false);
      setMessage(`Saved! You are marked as "${status.toUpperCase()}".`);
      await fetchData(selectedEventId);
    } else {
      const err = await res.json().catch(() => ({}));
      setIsError(true);
      setMessage(err.error || 'Could not save RSVP.');
    }
  };

  const inList = rsvps.filter((r) => r.status === 'in');
  const maybeList = rsvps.filter((r) => r.status === 'maybe');
  const outList = rsvps.filter((r) => r.status === 'out');
  const inBigBall = inList.filter((r) => r.ball_size === '12' || (!r.ball_size && r.gender === 'M')).length;
  const inSmallBall = inList.filter((r) => r.ball_size === '11' || (!r.ball_size && r.gender === 'F')).length;
  const selectedEvent = events.find((ev) => String(ev.id) === selectedEventId);
  const myPlayer =
    (signedInPlayer && String(signedInPlayer.id) === myPlayerId ? signedInPlayer : null) ||
    players.find((p) => String(p.id) === myPlayerId) ||
    signedInPlayer;

  const formatEventOption = (ev: EventItem) => {
    const d = new Date(ev.start_time);
    const datePart = Number.isNaN(d.getTime())
      ? ev.start_time.slice(0, 10)
      : d.toLocaleDateString('en-IE', { weekday: 'short', day: 'numeric', month: 'short' });
    const timePart = ev.start_time.length >= 16 ? ` ${ev.start_time.slice(11, 16)}` : '';
    return `${datePart}${timePart} - ${ev.title}${ev.venue ? ` (${ev.venue})` : ''}`;
  };

  const shortTeamLabel = (fullName: string) => {
    const words = fullName.trim().split(/\s+/);
    return words.length > 1 ? words[words.length - 1] : fullName;
  };

  const trainingTeamCounts =
    selectedEvent?.event_type === 'training' && clubTeams.length > 0
      ? clubTeams.map((t) => ({
          name: t.name,
          label: shortTeamLabel(t.name),
          count: inList.filter((r) => r.team_name === t.name).length,
        }))
      : [];

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="bg-white rounded-xl shadow-sm border border-neutral-200 p-6 space-y-4">
        <h1 className="club-heading text-3xl font-bold" style={{ color: 'var(--club-primary)' }}>
          Game &amp; Training RSVP
        </h1>

        <div>
          <label className="block text-xs font-bold uppercase text-neutral-500 mb-1">
            Select Fixture or Training
          </label>
          <select
            aria-label="Select Fixture or Training"
            value={selectedEventId}
            disabled={!loading && events.length === 0}
            onChange={(e) => setSelectedEventId(e.target.value)}
            className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-3 text-sm font-semibold disabled:bg-neutral-100 disabled:text-neutral-500"
          >
            {loading && events.length === 0 ? (
              <option value="">Loading upcoming fixtures...</option>
            ) : events.length === 0 ? (
              <option value="">No upcoming fixtures or training scheduled</option>
            ) : (
              events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {formatEventOption(ev)}
                </option>
              ))
            )}
          </select>
        </div>

        {selectedEvent && (selectedEvent.venue_map_url || selectedEvent.venue_notes) && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-emerald-950">
                Location: {selectedEvent.venue || 'TBC'}
              </span>
              {selectedEvent.venue_map_url && (
                <a
                  href={selectedEvent.venue_map_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1 rounded-md font-bold text-white hover:opacity-90"
                  style={{ backgroundColor: 'var(--club-primary)' }}
                >
                  Open in Maps ↗
                </a>
              )}
            </div>
            {selectedEvent.venue_notes && (
              <p className="text-neutral-700 whitespace-pre-line">{selectedEvent.venue_notes}</p>
            )}
          </div>
        )}

        <div>
          <label className="block text-xs font-bold uppercase text-neutral-500 mb-1">
            Signed-In Player
          </label>
          {myPlayer && (!canManageOthers || !switchingPlayer) ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-sm">
              <span className="font-bold text-emerald-950">
                RSVPing as {myPlayer.display_name}
                {myPlayer.jersey_number ? ` #${myPlayer.jersey_number}` : ''}
              </span>
              <div className="flex items-center gap-3">
                <a
                  href="/profile"
                  className="text-xs font-bold underline text-emerald-900 hover:text-emerald-950"
                >
                  My Profile &amp; NOK
                </a>
                {canManageOthers && (
                  <button
                    type="button"
                    onClick={() => setSwitchingPlayer(true)}
                    className="text-xs font-bold underline text-neutral-700 hover:text-neutral-950"
                  >
                    RSVP for another player
                  </button>
                )}
              </div>
            </div>
          ) : canManageOthers ? (
            <select
              aria-label="Pick a player from the squad"
              value={myPlayerId}
              onChange={(e) => handleSelectPlayer(e.target.value)}
              className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-3 text-sm font-semibold"
            >
              <option value="">-- Pick a player from the squad --</option>
              {players.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.display_name} {p.jersey_number ? `#${p.jersey_number}` : ''}
                </option>
              ))}
            </select>
          ) : (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
              {loading
                ? 'Loading your player profile...'
                : 'Your signed-in email is not linked to an active player profile yet. Ask a club admin to link your account.'}
            </div>
          )}
        </div>

        {requireJoinCode && (
          <div>
            <label className="block text-xs font-bold uppercase text-neutral-500 mb-1">
              Club Join Code
            </label>
            <input
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value)}
              placeholder="Enter club join code (remembered on this device)"
              className="w-full rounded-lg border border-neutral-300 px-3 py-2.5 text-sm"
            />
          </div>
        )}

        <div>
          <label className="block text-xs font-bold uppercase text-neutral-500 mb-1">
            Optional Note (e.g. arriving 10 mins late)
          </label>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Optional note for captain..."
            className="w-full rounded-lg border border-neutral-300 px-3 py-2.5 text-sm"
          />
        </div>

        <div className="grid grid-cols-3 gap-3 pt-1">
          <button
            type="button"
            disabled={saving || !selectedEventId}
            onClick={() => submitRsvp('in')}
            className={`touch-target rounded-xl font-extrabold text-sm flex items-center justify-center gap-1.5 border-2 transition disabled:opacity-50 disabled:cursor-not-allowed ${
              currentRsvp?.status === 'in'
                ? 'bg-emerald-700 text-white border-emerald-800 shadow'
                : 'bg-emerald-50 text-emerald-900 border-emerald-300 hover:bg-emerald-100'
            }`}
          >
            <Check size={18} /> I&apos;m In!
          </button>
          <button
            type="button"
            disabled={saving || !selectedEventId}
            onClick={() => submitRsvp('maybe')}
            className={`touch-target rounded-xl font-extrabold text-sm flex items-center justify-center gap-1.5 border-2 transition disabled:opacity-50 disabled:cursor-not-allowed ${
              currentRsvp?.status === 'maybe'
                ? 'bg-amber-500 text-neutral-950 border-amber-600 shadow'
                : 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
            }`}
          >
            <HelpCircle size={18} /> Maybe
          </button>
          <button
            type="button"
            disabled={saving || !selectedEventId}
            onClick={() => submitRsvp('out')}
            className={`touch-target rounded-xl font-extrabold text-sm flex items-center justify-center gap-1.5 border-2 transition disabled:opacity-50 disabled:cursor-not-allowed ${
              currentRsvp?.status === 'out'
                ? 'bg-red-700 text-white border-red-800 shadow'
                : 'bg-red-50 text-red-900 border-red-200 hover:bg-red-100'
            }`}
          >
            <X size={18} /> Out
          </button>
        </div>

        {message && (
          <div
            className={`rounded-lg border px-4 py-2.5 text-sm font-semibold ${
              isError
                ? 'bg-red-50 border-red-300 text-red-900'
                : 'bg-emerald-50 border-emerald-200 text-emerald-900'
            }`}
          >
            {message}
          </div>
        )}
      </div>

      {/* Who's In Summary */}
      <div className="bg-white rounded-xl shadow-sm border border-neutral-200 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="club-heading text-xl font-bold flex items-center gap-2" style={{ color: 'var(--club-primary)' }}>
            <Users size={18} /> Squad Availability
          </h2>
          <div className="flex flex-wrap gap-2 text-xs font-bold">
            <span className="px-2.5 py-1 rounded bg-emerald-100 text-emerald-900">
              In: {inList.length} ({inBigBall}x12&quot; / {inSmallBall}x11&quot;)
            </span>
            {trainingTeamCounts.map((tc) => (
              <span
                key={tc.name}
                className="px-2.5 py-1 rounded"
                style={
                  tc.label.toLowerCase().includes('gold')
                    ? { backgroundColor: '#fef3c7', color: '#92400e' }
                    : { backgroundColor: 'var(--club-tint)', color: 'var(--club-dark)' }
                }
              >
                {tc.label}: {tc.count}
              </span>
            ))}
            <span className="px-2.5 py-1 rounded bg-amber-100 text-amber-900">Maybe: {maybeList.length}</span>
            <span className="px-2.5 py-1 rounded bg-neutral-100 text-neutral-700">Out: {outList.length}</span>
          </div>
        </div>

        {loading ? (
          <p className="text-sm text-neutral-500">Loading squad availability...</p>
        ) : (
          <div className="space-y-3">
            {inList.length === 0 ? (
              <p className="text-sm text-neutral-500">No players have RSVP&apos;d In yet.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {inList.map((r) => (
                  <span
                    key={r.player_id}
                    className="px-3 py-1.5 rounded-full text-xs font-semibold bg-emerald-50 border border-emerald-200 text-emerald-950"
                  >
                    {r.display_name}
                    {selectedEvent?.event_type === 'training' && r.team_name
                      ? ` · ${shortTeamLabel(r.team_name)}`
                      : ''}
                    {r.note ? ` (${r.note})` : ''}
                  </span>
                ))}
              </div>
            )}

            {maybeList.length > 0 && (
              <div className="pt-2 border-t border-neutral-100">
                <div className="text-[11px] font-bold uppercase text-amber-800 mb-1.5">Maybe ({maybeList.length})</div>
                <div className="flex flex-wrap gap-1.5">
                  {maybeList.map((r) => (
                    <span
                      key={r.player_id}
                      className="px-2.5 py-1 rounded-full text-xs font-medium bg-amber-50 border border-amber-200 text-amber-950"
                    >
                      {r.display_name}
                      {r.note ? ` (${r.note})` : ''}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {outList.length > 0 && (
              <div className="pt-2 border-t border-neutral-100">
                <div className="text-[11px] font-bold uppercase text-neutral-500 mb-1.5">Out ({outList.length})</div>
                <div className="flex flex-wrap gap-1.5">
                  {outList.map((r) => (
                    <span
                      key={r.player_id}
                      className="px-2.5 py-1 rounded-full text-xs font-medium bg-neutral-100 text-neutral-600"
                    >
                      {r.display_name}
                      {r.note ? ` (${r.note})` : ''}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Published Final Lineup */}
      {publishedLineup && publishedLineup.slots.length > 0 && (
        <div className="bg-white rounded-xl shadow-sm border-2 p-6 space-y-6" style={{ borderColor: 'var(--club-primary)' }}>
          <DugoutLineupBoard
            title={selectedEvent?.title || 'Published Matchday Lineup'}
            subtitle={`${selectedEvent?.start_time.slice(0, 10) || ''}${selectedEvent?.venue ? ` · ${selectedEvent.venue}` : ''}`}
            battingOrder={publishedLineup.slots}
            primaryColor={clubConfig.theme.primary}
            darkColor={clubConfig.theme.dark}
            accentColor={clubConfig.theme.accent}
          />
          <div>
            <h2 className="club-heading text-xl font-bold mb-2" style={{ color: 'var(--club-primary)' }}>
              Batting Order List
            </h2>
            <ol className="divide-y divide-neutral-200 text-sm">
              {publishedLineup.slots
                .filter((s) => s.role !== 'bench')
                .map((s, idx) => (
                  <li key={s.player_id} className="py-2 flex items-center justify-between">
                    <div className="font-semibold">
                      <span className="inline-block w-6 text-neutral-400 font-mono">{idx + 1}.</span>
                      {s.display_name} {s.jersey_number ? `#${s.jersey_number}` : ''}
                    </div>
                    <span
                      className="px-2.5 py-0.5 rounded font-bold text-xs text-neutral-900"
                      style={{ backgroundColor: 'var(--club-tint)' }}
                    >
                      {s.fielding_position || s.role.toUpperCase()}
                      {s.swap_position ? ` -> ${s.swap_position}` : ''}
                    </span>
                  </li>
                ))}
            </ol>
            {publishedLineup.slots.some((s) => s.role === 'bench') && (
              <div className="mt-4 pt-3 border-t border-neutral-200">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-neutral-500 mb-2">
                  Substitutes / Bench
                </h3>
                <ul className="divide-y divide-neutral-100 text-sm">
                  {publishedLineup.slots
                    .filter((s) => s.role === 'bench')
                    .map((s) => (
                      <li key={s.player_id} className="py-1.5 flex items-center justify-between">
                        <span className="font-semibold">
                          {s.display_name} {s.jersey_number ? `#${s.jersey_number}` : ''}
                        </span>
                        <span className="px-2.5 py-0.5 rounded bg-neutral-100 font-bold text-xs text-neutral-700">
                          {s.swap_position || s.sub_inning
                            ? [
                                s.swap_position ? `-> ${s.swap_position}` : '',
                                s.sub_inning ? `Inn ${s.sub_inning}` : '',
                              ]
                                .filter(Boolean)
                                .join(' · ')
                            : 'SUB'}
                        </span>
                      </li>
                    ))}
                </ul>
              </div>
            )}
          </div>
          <WalkupSoundboard slots={publishedLineup.slots} title="Matchday Walk-Up Soundboard" />
        </div>
      )}
    </div>
  );
}
