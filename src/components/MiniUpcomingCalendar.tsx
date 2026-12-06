import React, { useMemo, useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, MapPin } from 'lucide-react';

export interface HomeUpcomingEvent {
  id: number;
  slug: string;
  title: string;
  event_type: string;
  start_time: string;
  venue: string;
  status: string;
  team_name?: string | null;
}

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export default function MiniUpcomingCalendar({ events }: { events: HomeUpcomingEvent[] }) {
  const initialDate = useMemo(() => {
    if (events.length > 0) {
      const d = new Date(events[0].start_time);
      if (!Number.isNaN(d.getTime())) return { year: d.getFullYear(), month: d.getMonth() };
    }
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  }, [events]);

  const [year, setYear] = useState(initialDate.year);
  const [month, setMonth] = useState(initialDate.month);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  const eventsByDay = useMemo(() => {
    const map = new Map<string, HomeUpcomingEvent[]>();
    for (const ev of events) {
      const key = ev.start_time.slice(0, 10);
      const list = map.get(key) || [];
      list.push(ev);
      map.set(key, list);
    }
    return map;
  }, [events]);

  const firstDay = new Date(year, month, 1);
  const startOffset = (firstDay.getDay() + 6) % 7; // Mon = 0
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

  const prevMonth = () => {
    setSelectedDay(null);
    if (month === 0) {
      setYear((y) => y - 1);
      setMonth(11);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    setSelectedDay(null);
    if (month === 11) {
      setYear((y) => y + 1);
      setMonth(0);
    } else {
      setMonth((m) => m + 1);
    }
  };

  const displayedEvents = useMemo(() => {
    if (selectedDay) {
      return eventsByDay.get(selectedDay) || [];
    }
    return events.slice(0, 4);
  }, [events, eventsByDay, selectedDay]);

  return (
    <section className="bg-white rounded-xl shadow-sm border border-neutral-200 p-6 mb-8">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2">
          <CalendarIcon size={20} style={{ color: 'var(--club-primary)' }} />
          <h2 className="club-heading text-2xl font-bold" style={{ color: 'var(--club-primary)' }}>
            Upcoming Events
          </h2>
        </div>
        <div className="flex items-center gap-3 text-xs font-semibold">
          <a href="/rsvp" className="underline" style={{ color: 'var(--club-primary)' }}>
            Player RSVP
          </a>
          <a href="/fixtures" className="underline text-neutral-600 hover:text-neutral-900">
            Full Calendar
          </a>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Compact Calendar Picker */}
        <div className="lg:col-span-5 rounded-xl border border-neutral-200 bg-neutral-50/60 p-3.5">
          <div className="flex items-center justify-between mb-2.5">
            <button
              type="button"
              onClick={prevMonth}
              aria-label="Previous month"
              className="p-1.5 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-100"
            >
              <ChevronLeft size={15} />
            </button>
            <div className="text-sm font-extrabold text-neutral-900">
              {MONTHS[month]} {year}
            </div>
            <button
              type="button"
              onClick={nextMonth}
              aria-label="Next month"
              className="p-1.5 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-100"
            >
              <ChevronRight size={15} />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center mb-1">
            {WEEKDAYS.map((d, i) => (
              <div key={i} className="text-[10px] font-bold uppercase text-neutral-400 py-0.5">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1 text-center">
            {Array.from({ length: totalCells }).map((_, idx) => {
              const dayNum = idx - startOffset + 1;
              if (dayNum < 1 || dayNum > daysInMonth) {
                return <div key={idx} className="h-8" />;
              }
              const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
              const dayEvents = eventsByDay.get(key) || [];
              const hasEvents = dayEvents.length > 0;
              const isSelected = selectedDay === key;
              const hasTraining = dayEvents.some((e) => e.event_type === 'training');
              const hasMatch = dayEvents.some((e) => e.event_type !== 'training');

              return (
                <button
                  key={key}
                  type="button"
                  disabled={!hasEvents}
                  onClick={() => setSelectedDay(isSelected ? null : key)}
                  title={
                    hasEvents
                      ? dayEvents.map((e) => e.title).join(', ')
                      : undefined
                  }
                  className={`h-8 rounded-lg text-xs font-bold flex flex-col items-center justify-center relative transition ${
                    isSelected
                      ? 'text-neutral-950 ring-2 ring-neutral-900 shadow-sm'
                      : hasEvents
                        ? 'text-white shadow-sm hover:opacity-90 cursor-pointer'
                        : 'text-neutral-500 bg-white/60 cursor-default'
                  }`}
                  style={
                    isSelected
                      ? { backgroundColor: 'var(--club-accent)' }
                      : hasEvents
                        ? { backgroundColor: hasMatch ? 'var(--club-primary)' : '#0284C7' }
                        : undefined
                  }
                >
                  <span>{dayNum}</span>
                  {hasEvents && hasTraining && hasMatch && (
                    <span className="w-1 h-1 rounded-full bg-amber-300 absolute bottom-0.5" />
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-2.5 pt-2 border-t border-neutral-200 flex items-center justify-between text-[10px] text-neutral-500">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm inline-block" style={{ backgroundColor: 'var(--club-primary)' }} />
                Match
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm inline-block bg-sky-600" />
                Training
              </span>
            </div>
            {selectedDay && (
              <button
                type="button"
                onClick={() => setSelectedDay(null)}
                className="font-bold underline text-neutral-700"
              >
                Show next 4
              </button>
            )}
          </div>
        </div>

        {/* Upcoming Events List (Next 4 or Selected Day) */}
        <div className="lg:col-span-7">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-neutral-500">
              {selectedDay
                ? `Events on ${selectedDay}`
                : `Next ${displayedEvents.length} Upcoming Event${displayedEvents.length === 1 ? '' : 's'}`}
            </span>
          </div>

          {displayedEvents.length === 0 ? (
            <div className="rounded-lg border border-dashed border-neutral-300 p-6 text-center text-sm text-neutral-500">
              No upcoming events scheduled yet. Check back soon!
            </div>
          ) : (
            <ul className="divide-y divide-neutral-200">
              {displayedEvents.map((ev) => {
                const isTraining = ev.event_type === 'training';
                const d = new Date(ev.start_time);
                const dateStr = Number.isNaN(d.getTime())
                  ? ev.start_time.slice(0, 10)
                  : d.toLocaleDateString('en-IE', {
                      weekday: 'short',
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    });
                const timeStr = ev.start_time.length >= 16 ? ev.start_time.slice(11, 16) : '';

                return (
                  <li key={ev.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${
                            isTraining
                              ? 'bg-sky-100 text-sky-900'
                              : 'text-neutral-900'
                          }`}
                          style={!isTraining ? { backgroundColor: 'var(--club-tint)' } : undefined}
                        >
                          {ev.event_type}
                        </span>
                        <span className="text-xs font-bold text-neutral-600">
                          {dateStr}{timeStr ? ` · ${timeStr}` : ''}
                        </span>
                      </div>
                      <a href={`/fixtures/${ev.slug}`} className="font-bold text-sm hover:underline block truncate">
                        {ev.title}
                      </a>
                      {ev.venue && (
                        <div className="text-xs text-neutral-500 inline-flex items-center gap-1 mt-0.5">
                          <MapPin size={12} /> {ev.venue}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <a
                        href={`/rsvp?event=${ev.id}`}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold text-white hover:opacity-90"
                        style={{ backgroundColor: 'var(--club-primary)' }}
                      >
                        RSVP
                      </a>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
