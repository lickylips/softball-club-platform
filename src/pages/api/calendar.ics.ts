import type { APIRoute } from 'astro';
import { clubConfig } from '../../lib/clubConfig';

function icsEscape(str: string): string {
  return (str || '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\n/g, '\\n');
}

function toIcsDate(iso: string, addHours = 0): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  if (addHours) d.setHours(d.getHours() + addHours);
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

export const GET: APIRoute = async ({ locals, url }) => {
  const db = locals.runtime?.env?.DB;
  if (!db) return new Response('DB unbound', { status: 500 });

  const teamSlug = url.searchParams.get('team') || '';
  let calName = `${clubConfig.club.name} Fixtures`;

  let rows: Array<{
    id: number;
    slug: string;
    title: string;
    venue: string;
    start_time: string;
    runs_for: number | null;
    runs_against: number | null;
    status: string;
  }> = [];

  if (teamSlug) {
    const team = await db
      .prepare('SELECT id, name FROM teams WHERE slug = ?1')
      .bind(teamSlug)
      .first<{ id: number; name: string }>();
    if (team) {
      calName = `${team.name} Fixtures`;
      const res = await db
        .prepare(
          'SELECT id, slug, title, venue, start_time, runs_for, runs_against, status FROM events WHERE team_id = ?1 ORDER BY start_time DESC'
        )
        .bind(team.id)
        .all();
      rows = (res.results as typeof rows) ?? [];
    }
  } else {
    const res = await db
      .prepare(
        'SELECT id, slug, title, venue, start_time, runs_for, runs_against, status FROM events ORDER BY start_time DESC'
      )
      .all();
    rows = (res.results as typeof rows) ?? [];
  }

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:-//${clubConfig.club.shortName}//Softball Club Platform//EN`,
    `X-WR-CALNAME:${icsEscape(calName)}`,
    'CALSCALE:GREGORIAN',
  ];

  const origin = url.origin;
  for (const ev of rows) {
    const dtStart = toIcsDate(ev.start_time, 0);
    const dtEnd = toIcsDate(ev.start_time, 2);
    if (!dtStart) continue;
    const scoreSuffix =
      ev.runs_for !== null && ev.runs_against !== null ? ` (${ev.runs_for}-${ev.runs_against})` : '';
    lines.push(
      'BEGIN:VEVENT',
      `UID:event-${ev.id}@${clubConfig.club.domain}`,
      `DTSTART:${dtStart}`,
      `DTEND:${dtEnd}`,
      `SUMMARY:${icsEscape(ev.title + scoreSuffix)}`,
      `LOCATION:${icsEscape(ev.venue || 'TBC')}`,
      `URL:${origin}/fixtures/${ev.slug}`,
      'END:VEVENT'
    );
  }

  lines.push('END:VCALENDAR');

  return new Response(lines.join('\r\n') + '\r\n', {
    status: 200,
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `inline; filename="${teamSlug || 'club'}-fixtures.ics"`,
      'Cache-Control': 'public, max-age=900',
    },
  });
};
