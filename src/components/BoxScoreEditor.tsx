import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, AlertTriangle, Plus, Save, Trash2, Users } from 'lucide-react';

export interface BoxScoreEventOption {
  id: number;
  title: string;
  event_type: string;
  start_time: string;
  team_id?: number | null;
  status?: string;
  runs_for?: number | null;
  runs_against?: number | null;
}

export interface BoxScorePlayerOption {
  id: number;
  display_name: string;
}

interface BoxRow {
  player_id: number;
  position: string;
  started_on_bench: number;
  ab: number;
  r: number;
  h: number;
  singles: number;
  doubles: number;
  triples: number;
  hr: number;
  rbi: number;
  bb: number;
  k: number;
  ip: number;
  p_k: number;
  p_bb: number;
}

interface OpponentTotals {
  ab: number;
  r: number;
  h: number;
  singles: number;
  doubles: number;
  triples: number;
  hr: number;
  rbi: number;
  bb: number;
  k: number;
}

interface LineupSlotItem {
  batting_order: number;
  player_id: number;
  role: string;
  fielding_position: string;
  swap_position?: string;
}

interface Props {
  events: BoxScoreEventOption[];
  players: BoxScorePlayerOption[];
  selectedEventId: string;
  onSelectEventId?: (eventId: string) => void;
  showEventSelector?: boolean;
  onSaved?: (msg: string) => void;
}

const PLAYER_STAT_FIELDS = [
  'ab',
  'r',
  'h',
  'singles',
  'doubles',
  'triples',
  'hr',
  'rbi',
  'bb',
  'k',
  'ip',
  'p_k',
  'p_bb',
] as const;

const OPP_STAT_FIELDS = ['ab', 'r', 'h', 'singles', 'doubles', 'triples', 'hr', 'rbi', 'bb', 'k'] as const;

const HIT_BREAKDOWN_FIELDS = new Set(['singles', 'doubles', 'triples', 'hr']);

const EMPTY_OPP: OpponentTotals = {
  ab: 0,
  r: 0,
  h: 0,
  singles: 0,
  doubles: 0,
  triples: 0,
  hr: 0,
  rbi: 0,
  bb: 0,
  k: 0,
};

function sumInningsPitched(ips: number[]): number {
  let totalOuts = 0;
  for (const raw of ips) {
    const val = Number(raw || 0);
    if (val <= 0) continue;
    const whole = Math.floor(val);
    const partial = Math.round((val - whole) * 10);
    totalOuts += whole * 3 + Math.min(2, Math.max(0, partial));
  }
  return Math.floor(totalOuts / 3) + (totalOuts % 3) / 10;
}

function emptyBoxRow(player_id: number, position = '', started_on_bench = 0): BoxRow {
  return {
    player_id,
    position,
    started_on_bench,
    ab: 0,
    r: 0,
    h: 0,
    singles: 0,
    doubles: 0,
    triples: 0,
    hr: 0,
    rbi: 0,
    bb: 0,
    k: 0,
    ip: 0,
    p_k: 0,
    p_bb: 0,
  };
}

export default function BoxScoreEditor({
  events,
  players,
  selectedEventId,
  onSelectEventId,
  showEventSelector = true,
  onSaved,
}: Props) {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const [eventTeamId, setEventTeamId] = useState<number | null>(null);
  const [opponentName, setOpponentName] = useState<string>('Opposing Team');
  const [eventStatus, setEventStatus] = useState('completed');
  const [runsFor, setRunsFor] = useState<string>('');
  const [runsAgainst, setRunsAgainst] = useState<string>('');
  const [rows, setRows] = useState<BoxRow[]>([]);
  const [oppTotals, setOppTotals] = useState<OpponentTotals>({ ...EMPTY_OPP });
  const [lineupSlots, setLineupSlots] = useState<LineupSlotItem[]>([]);

  const matchEvents = useMemo(
    () => events.filter((e) => e.event_type !== 'training'),
    [events]
  );

  useEffect(() => {
    if (!selectedEventId) return;
    let active = true;
    setLoading(true);
    setStatusMsg('');
    fetch(`/api/captain/box-scores?event_id=${selectedEventId}`)
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        const ev = data.event;
        setEventTeamId(ev?.team_id ?? null);
        setOpponentName(ev?.opponent_name || 'Opposing Team');
        setEventStatus(ev?.status || 'scheduled');
        setRunsFor(ev?.runs_for !== null && ev?.runs_for !== undefined ? String(ev.runs_for) : '');
        setRunsAgainst(
          ev?.runs_against !== null && ev?.runs_against !== undefined ? String(ev.runs_against) : ''
        );
        setLineupSlots(data.lineupSlots || []);
        setRows(
          (data.rows || []).map((r: BoxRow) => ({
            player_id: Number(r.player_id),
            position: r.position || '',
            started_on_bench: Number(r.started_on_bench || 0),
            ab: Number(r.ab || 0),
            r: Number(r.r || 0),
            h: Number(r.h || 0),
            singles: Number(r.singles || 0),
            doubles: Number(r.doubles || 0),
            triples: Number(r.triples || 0),
            hr: Number(r.hr || 0),
            rbi: Number(r.rbi || 0),
            bb: Number(r.bb || 0),
            k: Number(r.k || 0),
            ip: Number(r.ip || 0),
            p_k: Number(r.p_k || 0),
            p_bb: Number(r.p_bb || 0),
          }))
        );
        const opp = data.opponentTotals;
        setOppTotals(
          opp
            ? {
                ab: Number(opp.ab || 0),
                r: Number(opp.r || 0),
                h: Number(opp.h || 0),
                singles: Number(opp.singles || 0),
                doubles: Number(opp.doubles || 0),
                triples: Number(opp.triples || 0),
                hr: Number(opp.hr || 0),
                rbi: Number(opp.rbi || 0),
                bb: Number(opp.bb || 0),
                k: Number(opp.k || 0),
              }
            : { ...EMPTY_OPP }
        );
      })
      .catch(() => {
        if (active) setStatusMsg('Failed to load box scores.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedEventId]);

  const loadFromLineup = () => {
    if (lineupSlots.length === 0) return;
    const existingByPlayer = new Map<number, BoxRow>();
    for (const r of rows) existingByPlayer.set(r.player_id, r);

    const merged: BoxRow[] = [];
    const seen = new Set<number>();

    for (const sl of lineupSlots) {
      if (seen.has(sl.player_id)) continue;
      seen.add(sl.player_id);
      const posLabel =
        sl.fielding_position ||
        (sl.role === 'bench' ? sl.swap_position || '' : sl.role === 'eh' ? 'EH' : '');
      const existing = existingByPlayer.get(sl.player_id);
      if (existing) {
        merged.push({
          ...existing,
          position: existing.position || posLabel,
        });
      } else {
        merged.push(emptyBoxRow(sl.player_id, posLabel, sl.role === 'bench' ? 1 : 0));
      }
    }

    for (const r of rows) {
      if (!seen.has(r.player_id)) {
        merged.push(r);
      }
    }

    setRows(merged);
    setStatusMsg(`Loaded ${lineupSlots.length} player(s) from the saved matchday lineup.`);
  };

  const addRow = () => {
    if (players.length === 0) return;
    const usedIds = new Set(rows.map((r) => r.player_id));
    const nextPlayer = players.find((p) => !usedIds.has(p.id)) || players[0];
    setRows((prev) => [...prev, emptyBoxRow(nextPlayer.id)]);
  };

  const updateRow = (idx: number, field: keyof BoxRow, val: string | number) => {
    setRows((prev) =>
      prev.map((r, i) => {
        if (i !== idx) return r;
        const next = { ...r, [field]: val };
        if (HIT_BREAKDOWN_FIELDS.has(field)) {
          const oldBreakdownSum =
            Number(r.singles || 0) + Number(r.doubles || 0) + Number(r.triples || 0) + Number(r.hr || 0);
          const newBreakdownSum =
            Number(next.singles || 0) +
            Number(next.doubles || 0) +
            Number(next.triples || 0) +
            Number(next.hr || 0);
          // Auto-sync H when H was tracking the breakdown sum or was 0
          if (Number(r.h || 0) === oldBreakdownSum || Number(r.h || 0) === 0) {
            next.h = newBreakdownSum;
          }
        }
        return next;
      })
    );
  };

  const updateOpp = (field: keyof OpponentTotals, val: number) => {
    setOppTotals((prev) => {
      const next = { ...prev, [field]: val };
      if (HIT_BREAKDOWN_FIELDS.has(field)) {
        const oldSum =
          Number(prev.singles || 0) +
          Number(prev.doubles || 0) +
          Number(prev.triples || 0) +
          Number(prev.hr || 0);
        const newSum =
          Number(next.singles || 0) +
          Number(next.doubles || 0) +
          Number(next.triples || 0) +
          Number(next.hr || 0);
        if (Number(prev.h || 0) === oldSum || Number(prev.h || 0) === 0) {
          next.h = newSum;
        }
      }
      return next;
    });
  };

  const removeRow = (idx: number) => {
    setRows((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleRunsChange = (setter: (v: string) => void, val: string) => {
    setter(val);
    if (val !== '' && eventStatus === 'scheduled') {
      setEventStatus('completed');
    }
  };

  const totals = useMemo(() => {
    const t = {
      ab: 0,
      r: 0,
      h: 0,
      singles: 0,
      doubles: 0,
      triples: 0,
      hr: 0,
      rbi: 0,
      bb: 0,
      k: 0,
      ip: 0,
      p_k: 0,
      p_bb: 0,
    };
    for (const row of rows) {
      t.ab += Number(row.ab || 0);
      t.r += Number(row.r || 0);
      t.h += Number(row.h || 0);
      t.singles += Number(row.singles || 0);
      t.doubles += Number(row.doubles || 0);
      t.triples += Number(row.triples || 0);
      t.hr += Number(row.hr || 0);
      t.rbi += Number(row.rbi || 0);
      t.bb += Number(row.bb || 0);
      t.k += Number(row.k || 0);
      t.ip += Number(row.ip || 0);
      t.p_k += Number(row.p_k || 0);
      t.p_bb += Number(row.p_bb || 0);
    }
    const avg = t.ab > 0 ? (t.h / t.ab).toFixed(3) : '.000';
    const obp = t.ab + t.bb > 0 ? ((t.h + t.bb) / (t.ab + t.bb)).toFixed(3) : '.000';
    const ipFormatted = sumInningsPitched(rows.map((r) => Number(r.ip || 0)));
    return { ...t, ipFormatted, avg, obp };
  }, [rows]);

  const oppAvg = oppTotals.ab > 0 ? (oppTotals.h / oppTotals.ab).toFixed(3) : '.000';
  const oppObp =
    oppTotals.ab + oppTotals.bb > 0
      ? ((oppTotals.h + oppTotals.bb) / (oppTotals.ab + oppTotals.bb)).toFixed(3)
      : '.000';

  const parsedRunsFor = runsFor.trim() === '' ? null : Number(runsFor);
  const runsMatch = parsedRunsFor !== null && !Number.isNaN(parsedRunsFor) && parsedRunsFor === totals.r;
  const runsMismatch =
    parsedRunsFor !== null && !Number.isNaN(parsedRunsFor) && rows.length > 0 && parsedRunsFor !== totals.r;

  const parsedRunsAgainst = runsAgainst.trim() === '' ? null : Number(runsAgainst);
  const hasOppInput = OPP_STAT_FIELDS.some((f) => Number(oppTotals[f] || 0) > 0);
  const oppRunsMismatch =
    parsedRunsAgainst !== null &&
    !Number.isNaN(parsedRunsAgainst) &&
    hasOppInput &&
    parsedRunsAgainst !== oppTotals.r;

  const saveAll = async () => {
    if (!selectedEventId) return;
    setSaving(true);
    setStatusMsg('');
    try {
      const res = await fetch('/api/captain/box-scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event_id: Number(selectedEventId),
          team_id: eventTeamId,
          update_score: true,
          replace_all: true,
          status: eventStatus,
          runs_for: runsFor.trim() === '' ? null : Number(runsFor),
          runs_against: runsAgainst.trim() === '' ? null : Number(runsAgainst),
          rows,
          opponent_totals: oppTotals,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg(data.error || 'Error saving box scores.');
      } else {
        const msg = `Saved ${data.saved} player stat line(s), opposing team totals, and match score!`;
        setStatusMsg(msg);
        onSaved?.(msg);
      }
    } catch {
      setStatusMsg('Network error saving box scores.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-neutral-200 p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="club-heading text-xl font-bold" style={{ color: 'var(--club-primary)' }}>
            Post-Game Box Score &amp; Final Score
          </h2>
          <p className="text-xs text-neutral-500">
            Enter final runs, individual batting/pitching lines (1B/2B/3B/HR auto-sum into H), and opposing team totals.
          </p>
        </div>
        {showEventSelector && onSelectEventId && (
          <select
            value={selectedEventId}
            onChange={(e) => onSelectEventId(e.target.value)}
            className="rounded-lg border border-neutral-300 px-3 py-2 text-sm max-w-md"
          >
            {matchEvents.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.start_time.slice(0, 10)} - {ev.title}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Final Score & Match Status Bar */}
      <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 flex flex-wrap items-end gap-4">
        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wider text-neutral-500 mb-1">
            Match Status
          </label>
          <select
            value={eventStatus}
            onChange={(e) => setEventStatus(e.target.value)}
            className="rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-sm font-semibold"
          >
            <option value="scheduled">Scheduled</option>
            <option value="completed">Completed</option>
            <option value="postponed">Postponed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wider text-neutral-500 mb-1">
            Runs For (Us)
          </label>
          <input
            type="number"
            min="0"
            value={runsFor}
            onChange={(e) => handleRunsChange(setRunsFor, e.target.value)}
            placeholder="0"
            className="w-24 rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-sm font-bold"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wider text-neutral-500 mb-1">
            Runs Against
          </label>
          <input
            type="number"
            min="0"
            value={runsAgainst}
            onChange={(e) => handleRunsChange(setRunsAgainst, e.target.value)}
            placeholder="0"
            className="w-24 rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-sm font-bold"
          />
        </div>

        <div className="flex-1 flex flex-wrap items-center justify-end gap-2">
          {runsMatch && rows.length > 0 && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-900 text-xs font-bold">
              <CheckCircle2 size={14} /> Box R ({totals.r}) matches Runs For
            </span>
          )}
          {runsMismatch && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-bold">
              <AlertTriangle size={14} /> Box R ({totals.r}) != Runs For ({parsedRunsFor})
            </span>
          )}
          {oppRunsMismatch && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-bold">
              <AlertTriangle size={14} /> Opp R ({oppTotals.r}) != Runs Against ({parsedRunsAgainst})
            </span>
          )}
          {lineupSlots.length > 0 && (
            <button
              type="button"
              onClick={loadFromLineup}
              className="touch-target px-3.5 py-2 rounded-lg text-xs font-bold text-neutral-900 inline-flex items-center gap-1.5 hover:opacity-90"
              style={{ backgroundColor: 'var(--club-accent)' }}
            >
              <Users size={15} /> Load from Lineup ({lineupSlots.length})
            </button>
          )}
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-lg border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-900">
          {statusMsg}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-neutral-500 py-4">Loading box score rows...</p>
      ) : (
        <div className="space-y-5">
          {/* Club Team Individual Player Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-neutral-200 uppercase text-neutral-500">
                  <th className="py-2 pr-2 sticky left-0 z-10 bg-white">Player</th>
                  <th className="py-2 pr-2">Pos</th>
                  <th className="py-2 pr-2" title="Started on Bench">Sub</th>
                  <th className="py-2 pr-1">AB</th>
                  <th className="py-2 pr-1">R</th>
                  <th className="py-2 pr-1">H</th>
                  <th className="py-2 pr-1" title="Singles">1B</th>
                  <th className="py-2 pr-1" title="Doubles">2B</th>
                  <th className="py-2 pr-1" title="Triples">3B</th>
                  <th className="py-2 pr-1" title="Home Runs">HR</th>
                  <th className="py-2 pr-1">RBI</th>
                  <th className="py-2 pr-1">BB</th>
                  <th className="py-2 pr-1">K</th>
                  <th className="py-2 pr-1" title="Innings Pitched">IP</th>
                  <th className="py-2 pr-1" title="Pitcher Strikeouts">P-K</th>
                  <th className="py-2 pr-1" title="Pitcher Walks">P-BB</th>
                  <th className="py-2 text-right">Del</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={17} className="py-6 text-center text-neutral-500">
                      No player stat lines yet.{' '}
                      {lineupSlots.length > 0
                        ? 'Click "Load from Lineup" above to pre-fill the squad, or add rows manually.'
                        : 'Click "+ Add Player Row" below to start entering stats.'}
                    </td>
                  </tr>
                ) : (
                  rows.map((row, idx) => (
                    <tr key={idx} className="hover:bg-neutral-50/70">
                      <td className="py-1.5 pr-2 sticky left-0 z-10 bg-white">
                        <select
                          value={row.player_id}
                          onChange={(e) => updateRow(idx, 'player_id', Number(e.target.value))}
                          className="rounded border border-neutral-300 bg-white px-2 py-1 font-medium"
                        >
                          {players.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.display_name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-1.5 pr-2">
                        <input
                          value={row.position}
                          onChange={(e) => updateRow(idx, 'position', e.target.value)}
                          placeholder="Pos"
                          className="w-12 rounded border border-neutral-300 px-1.5 py-1 font-semibold uppercase"
                        />
                      </td>
                      <td className="py-1.5 pr-2">
                        <input
                          type="checkbox"
                          checked={row.started_on_bench === 1}
                          onChange={(e) => updateRow(idx, 'started_on_bench', e.target.checked ? 1 : 0)}
                        />
                      </td>
                      {PLAYER_STAT_FIELDS.map((field) => (
                        <td key={field} className="py-1.5 pr-1">
                          <input
                            type="number"
                            min="0"
                            step={field === 'ip' ? '0.1' : '1'}
                            value={row[field]}
                            onChange={(e) => updateRow(idx, field, Number(e.target.value))}
                            className={`w-11 rounded border px-1 py-1 ${
                              field === 'h'
                                ? 'border-neutral-400 font-bold bg-neutral-50'
                                : 'border-neutral-300'
                            }`}
                          />
                        </td>
                      ))}
                      <td className="py-1.5 text-right">
                        <button
                          type="button"
                          onClick={() => removeRow(idx)}
                          className="p-1.5 rounded text-red-600 hover:bg-red-50"
                          title="Remove player row"
                          aria-label="Remove player row"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              {rows.length > 0 && (
                <tfoot>
                  <tr className="border-t-2 border-neutral-300 bg-neutral-50 font-extrabold text-neutral-900">
                    <td colSpan={3} className="py-2 pr-2">
                      Totals ({rows.length}) · AVG {totals.avg} · OBP {totals.obp}
                    </td>
                    <td className="py-2 pr-1">{totals.ab}</td>
                    <td className={`py-2 pr-1 ${runsMismatch ? 'text-amber-700' : ''}`}>{totals.r}</td>
                    <td className="py-2 pr-1">{totals.h}</td>
                    <td className="py-2 pr-1">{totals.singles}</td>
                    <td className="py-2 pr-1">{totals.doubles}</td>
                    <td className="py-2 pr-1">{totals.triples}</td>
                    <td className="py-2 pr-1">{totals.hr}</td>
                    <td className="py-2 pr-1">{totals.rbi}</td>
                    <td className="py-2 pr-1">{totals.bb}</td>
                    <td className="py-2 pr-1">{totals.k}</td>
                    <td className="py-2 pr-1">{totals.ipFormatted}</td>
                    <td className="py-2 pr-1">{totals.p_k}</td>
                    <td className="py-2 pr-1">{totals.p_bb}</td>
                    <td />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>

          {/* Opposing Team Combined Batting Totals */}
          <div className="rounded-xl border border-neutral-200 bg-neutral-50/70 p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold uppercase tracking-wide text-neutral-800">
                Opposing Team Combined Totals ({opponentName})
              </h3>
              <span className="text-xs font-bold text-neutral-500">
                AVG {oppAvg} · OBP {oppObp}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-neutral-200 uppercase text-neutral-500">
                    <th className="py-1.5 pr-2">Team</th>
                    <th className="py-1.5 pr-1">AB</th>
                    <th className="py-1.5 pr-1">R</th>
                    <th className="py-1.5 pr-1">H</th>
                    <th className="py-1.5 pr-1">1B</th>
                    <th className="py-1.5 pr-1">2B</th>
                    <th className="py-1.5 pr-1">3B</th>
                    <th className="py-1.5 pr-1">HR</th>
                    <th className="py-1.5 pr-1">RBI</th>
                    <th className="py-1.5 pr-1">BB</th>
                    <th className="py-1.5 pr-1">K</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="py-2 pr-2 font-bold text-neutral-800 whitespace-nowrap">
                      {opponentName}
                    </td>
                    {OPP_STAT_FIELDS.map((field) => (
                      <td key={field} className="py-1.5 pr-1">
                        <input
                          type="number"
                          min="0"
                          value={oppTotals[field]}
                          onChange={(e) => updateOpp(field, Number(e.target.value))}
                          className={`w-12 rounded border bg-white px-1.5 py-1 ${
                            field === 'h' ? 'border-neutral-400 font-bold' : 'border-neutral-300'
                          }`}
                        />
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={addRow}
          className="touch-target px-4 py-2 rounded-lg border border-neutral-300 text-sm font-semibold inline-flex items-center gap-1.5 hover:bg-neutral-50"
        >
          <Plus size={16} /> Add Player Row
        </button>
        <button
          type="button"
          disabled={saving || !selectedEventId}
          onClick={saveAll}
          className="touch-target px-5 py-2 rounded-lg text-white font-bold text-sm inline-flex items-center gap-1.5 disabled:opacity-50"
          style={{ backgroundColor: 'var(--club-primary)' }}
        >
          <Save size={16} /> {saving ? 'Saving...' : 'Save Box Scores & Score'}
        </button>
      </div>
    </div>
  );
}
