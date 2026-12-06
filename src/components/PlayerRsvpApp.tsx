import React, { useEffect, useState } from 'react';
import { Check, HelpCircle, X, Users } from 'lucide-react';
import { clubConfig } from '../lib/clubConfig';
import DugoutLineupBoard from './DugoutLineupBoard';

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
  }>;
}

const STORAGE_PLAYER_KEY = 'scp_player_id';
const STORAGE_CODE_KEY = 'scp_join_code';

export default function PlayerRsvpApp({ initialEventId }: { initialEventId?: string }) {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [selectedEventId, setSelectedEventId] = useState(initialEventId || '');
  const [players, setPlayers] = useState<PlayerItem[]>([]);
  const [clubTeams, setClubTeams] = useState<Array<{ id: number; name: string }>>([]);
  const [rsvps, setRsvps] = useState<RsvpRow[]>([]);
  const [publishedLineup, setPublishedLineup] = useState<PublishedLineup | null>(null);
  const [requireJoinCode, setRequireJoinCode] = useState(false);

  const [myPlayerId, setMyPlayerId] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    const savedPlayer = localStorage.getItem(STORAGE_PLAYER_KEY);
    const savedCode = localStorage.getItem(STORAGE_CODE_KEY);
    if (savedPlayer) setMyPlayerId(savedPlayer);
    if (savedCode) setJoinCode(savedCode);
  }, []);

  const fetchData = async (evId?: string) => {
    const qs = evId ? `?event_id=${evId}` : '';
    const res = await fetch(`/api/rsvp${qs}`);
    if (!res.ok) return;
    const data = await res.json();
    setEvents(data.events || []);
    if (!evId && data.selectedEventId) {
      setSelectedEventId(String(data.selectedEventId));
    }
    setPlayers(data.players || []);
    setClubTeams(data.clubTeams || []);
    setRsvps(data.rsvps || []);
    setPublishedLineup(data.publishedLineup || null);
    setRequireJoinCode(Boolean(data.requireJoinCode));
    if (data.signedInPlayerId && !localStorage.getItem(STORAGE_PLAYER_KEY)) {
      setMyPlayerId(String(data.signedInPlayerId));
    }
  };

  useEffect(() => {
    fetchData(selectedEventId || undefined);
  }, [selectedEventId]);

  const handleSelectPlayer = (val: string) => {
    setMyPlayerId(val);
    localStorage.setItem(STORAGE_PLAYER_KEY, val);
  };

  const submitRsvp = async (status: 'in' | 'maybe' | 'out') => {
    if (!myPlayerId || !selectedEventId) {
      setMessage('Please pick your name first.');
      return;
    }
    setSaving(true);
    setMessage('');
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
      setMessage(`Saved! You are marked as "${status.toUpperCase()}".`);
      await fetchData(selectedEventId);
    } else {
      const err = await res.json().catch(() => ({}));
      setMessage(err.error || 'Could not save RSVP.');
    }
  };

  const inList = rsvps.filter((r) => r.status === 'in');
  const maybeList = rsvps.filter((r) => r.status === 'maybe');
  const outList = rsvps.filter((r) => r.status === 'out');
  const inBigBall = inList.filter((r) => r.ball_size === '12' || (!r.ball_size && r.gender === 'M')).length;
  const inSmallBall = inList.filter((r) => r.ball_size === '11' || (!r.ball_size && r.gender === 'F')).length;
  const currentRsvp = rsvps.find((r) => String(r.player_id) === myPlayerId);
  const selectedEvent = events.find((ev) => String(ev.id) === selectedEventId);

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
            value={selectedEventId}
            onChange={(e) => setSelectedEventId(e.target.value)}
            className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-3 text-sm font-semibold"
          >
            {events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.start_time.slice(0, 10)} - {ev.title} ({ev.venue || 'TBC'})
              </option>
            ))}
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
            Who Are You?
          </label>
          <select
            value={myPlayerId}
            onChange={(e) => handleSelectPlayer(e.target.value)}
            className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-3 text-sm font-semibold"
          >
            <option value="">-- Pick your name from the squad --</option>
            {players.map((p) => (
              <option key={p.id} value={p.id}>
                {p.display_name} {p.jersey_number ? `#${p.jersey_number}` : ''}
              </option>
            ))}
          </select>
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
            disabled={saving}
            onClick={() => submitRsvp('in')}
            className={`touch-target rounded-xl font-extrabold text-sm flex items-center justify-center gap-1.5 border-2 transition ${
              currentRsvp?.status === 'in'
                ? 'bg-emerald-700 text-white border-emerald-800 shadow'
                : 'bg-emerald-50 text-emerald-900 border-emerald-300 hover:bg-emerald-100'
            }`}
          >
            <Check size={18} /> I&apos;m In!
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => submitRsvp('maybe')}
            className={`touch-target rounded-xl font-extrabold text-sm flex items-center justify-center gap-1.5 border-2 transition ${
              currentRsvp?.status === 'maybe'
                ? 'bg-amber-500 text-neutral-950 border-amber-600 shadow'
                : 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
            }`}
          >
            <HelpCircle size={18} /> Maybe
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => submitRsvp('out')}
            className={`touch-target rounded-xl font-extrabold text-sm flex items-center justify-center gap-1.5 border-2 transition ${
              currentRsvp?.status === 'out'
                ? 'bg-red-700 text-white border-red-800 shadow'
                : 'bg-red-50 text-red-900 border-red-200 hover:bg-red-100'
            }`}
          >
            <X size={18} /> Out
          </button>
        </div>

        {message && (
          <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-sm font-semibold text-emerald-900">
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
        </div>
      )}
    </div>
  );
}
