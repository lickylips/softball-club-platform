import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon } from 'lucide-react';

export interface CalendarEventItem {
  id: number;
  slug: string;
  title: string;
  event_type: string;
  start_time: string;
  venue: string;
  status: string;
  runs_for: number | null;
  runs_against: number | null;
  team_name?: string | null;
  report_slug?: string | null;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function getInitialMonth(events: CalendarEventItem[]): { year: number; month: number } {
  const now = new Date();
  const upcoming = events
    .filter((e) => new Date(e.start_time) >= now)
    .sort((a, b) => a.start_time.localeCompare(b.start_time));
  if (upcoming.length > 0) {
    const d = new Date(upcoming[0].start_time);
    return { year: d.getFullYear(), month: d.getMonth() };
  }
  if (events.length > 0) {
    const latest = [...events].sort((a, b) => b.start_time.localeCompare(a.start_time))[0];
    const d = new Date(latest.start_time);
    return { year: d.getFullYear(), month: d.getMonth() };
  }
  return { year: now.getFullYear(), month: now.getMonth() };
}

export default function FixtureCalendar({ events }: { events: CalendarEventItem[] }) {
  const initial = useMemo(() => getInitialMonth(events), [events]);
  const [year, setYear] = useState(initial.year);
  const [month, setMonth] = useState(initial.month);

  const eventsByDay = useMemo(() => {
    const map = new Map<string, CalendarEventItem[]>();
    for (const ev of events) {
      const key = ev.start_time.slice(0, 10);
      const list = map.get(key) || [];
      list.push(ev);
      map.set(key, list);
    }
    return map;
  }, [events]);

  const monthEvents = useMemo(() => {
    const prefix = `${year}-${String(month + 1).padStart(2, '0')}`;
    return events
      .filter((e) => e.start_time.startsWith(prefix))
      .sort((a, b) => a.start_time.localeCompare(b.start_time));
  }, [events, year, month]);

  const firstDayOfMonth = new Date(year, month, 1);
  // Monday = 0 ... Sunday = 6
  const startOffset = (firstDayOfMonth.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

  const prevMonth = () => {
    if (month === 0) {
      setYear((y) => y - 1);
      setMonth(11);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (month === 11) {
      setYear((y) => y + 1);
      setMonth(0);
    } else {
      setMonth((m) => m + 1);
    }
  };

  const jumpLatest = () => {
    setYear(initial.year);
    setMonth(initial.month);
  };

  const pillColor = (ev: CalendarEventItem) => {
    if (ev.event_type === 'training') return 'bg-sky-100 text-sky-900 border-sky-200';
    if (ev.status === 'completed' && ev.runs_for !== null && ev.runs_against !== null) {
      if (ev.runs_for > ev.runs_against) return 'bg-emerald-100 text-emerald-900 border-emerald-300';
      if (ev.runs_for < ev.runs_against) return 'bg-red-100 text-red-900 border-red-200';
      return 'bg-neutral-200 text-neutral-800 border-neutral-300';
    }
    return 'bg-amber-100 text-amber-950 border-amber-300';
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-neutral-200 overflow-hidden">
      {/* Calendar Header */}
      <div className="p-4 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-3 bg-neutral-50">
        <div className="flex items-center gap-2">
          <CalendarIcon size={18} style={{ color: 'var(--club-primary)' }} />
          <h2 className="club-heading text-xl font-bold" style={{ color: 'var(--club-primary)' }}>
            {MONTHS[month]} {year}
          </h2>
          <span className="text-xs text-neutral-500 font-medium">
            ({monthEvents.length} {monthEvents.length === 1 ? 'event' : 'events'})
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={prevMonth}
            aria-label="Previous month"
            className="p-2 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-100"
          >
            <ChevronLeft size={16} />
          </button>
          <button
            type="button"
            onClick={jumpLatest}
            className="px-3 py-1.5 rounded-lg border border-neutral-300 bg-white text-xs font-semibold hover:bg-neutral-100"
          >
            Latest
          </button>
          <button
            type="button"
            onClick={nextMonth}
            aria-label="Next month"
            className="p-2 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-100"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      {/* Legend */}
      <div className="px-4 py-2 border-b border-neutral-100 flex flex-wrap items-center gap-3 text-[11px] font-semibold text-neutral-600">
        <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-emerald-400" /> Win</span>
        <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-red-400" /> Loss</span>
        <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-amber-400" /> Scheduled</span>
        <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-sky-400" /> Training</span>
      </div>

      {/* Desktop / Tablet Grid */}
      <div className="hidden sm:grid grid-cols-7 border-b border-neutral-200 bg-neutral-50 text-xs font-bold uppercase text-neutral-500">
        {WEEKDAYS.map((d) => (
          <div key={d} className="py-2 px-2 text-center border-r last:border-r-0 border-neutral-200">
            {d}
          </div>
        ))}
      </div>

      <div className="hidden sm:grid grid-cols-7">
        {Array.from({ length: totalCells }).map((_, idx) => {
          const dayNum = idx - startOffset + 1;
          const isValidDay = dayNum >= 1 && dayNum <= daysInMonth;
          const dateKey = isValidDay
            ? `${year}-${String(month + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`
            : '';
          const dayEvents = isValidDay ? eventsByDay.get(dateKey) || [] : [];

          return (
            <div
              key={idx}
              className={`min-h-[96px] p-1.5 border-r border-b border-neutral-200 last:border-r-0 ${
                isValidDay ? 'bg-white' : 'bg-neutral-50/70'
              }`}
            >
              {isValidDay && (
                <>
                  <div className="text-xs font-bold text-neutral-500 mb-1">{dayNum}</div>
                  <div className="space-y-1">
                    {dayEvents.map((ev) => (
                      <a
                        key={ev.id}
                        href={`/fixtures/${ev.slug}`}
                        className={`block rounded border px-1.5 py-1 text-[11px] leading-tight hover:opacity-85 transition ${pillColor(ev)}`}
                      >
                        <div className="font-bold truncate">{ev.title}</div>
                        <div className="flex items-center justify-between gap-1 mt-0.5 opacity-85">
                          <span>{ev.start_time.slice(11, 16) || '18:30'}</span>
                          {ev.runs_for !== null && ev.runs_against !== null && (
                            <span className="font-mono font-extrabold">
                              {ev.runs_for}-{ev.runs_against}
                            </span>
                          )}
                        </div>
                      </a>
                    ))}
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>

      {/* Mobile Agenda View for Selected Month */}
      <div className="sm:hidden divide-y divide-neutral-200">
        {monthEvents.length === 0 ? (
          <p className="p-6 text-sm text-neutral-500 text-center">
            No fixtures in {MONTHS[month]} {year}. Use the arrows above to browse other months.
          </p>
        ) : (
          monthEvents.map((ev) => (
            <a
              key={ev.id}
              href={`/fixtures/${ev.slug}`}
              className="p-4 flex items-center justify-between gap-3 hover:bg-neutral-50"
            >
              <div className="min-w-0">
                <div className="text-xs font-bold text-neutral-500">
                  {new Date(ev.start_time).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' })}
                  {' · '}
                  {ev.venue || 'TBC'}
                </div>
                <div className="font-bold text-sm truncate mt-0.5">{ev.title}</div>
              </div>
              <span className={`px-2.5 py-1 rounded border text-xs font-bold shrink-0 ${pillColor(ev)}`}>
                {ev.runs_for !== null && ev.runs_against !== null
                  ? `${ev.runs_for} - ${ev.runs_against}`
                  : ev.status}
              </span>
            </a>
          ))
        )}
      </div>
    </div>
  );
}
