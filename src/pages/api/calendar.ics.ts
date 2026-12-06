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
    venue_map_url: string | null;
    venue_notes: string | null;
    start_time: string;
    runs_for: number | null;
    runs_against: number | null;
    status: string;
  }> = [];

  const baseSelect = `SELECT e.id, e.slug, e.title, e.venue, e.start_time, e.runs_for, e.runs_against, e.status,
    COALESCE(
      NULLIF(ev_v.map_url, ''),
      CASE WHEN e.is_home = 1 THEN COALESCE(NULLIF(tv.map_url, ''), t.home_venue_map_url)
           ELSE COALESCE(NULLIF(ov.map_url, ''), opp.home_venue_map_url) END
    ) AS venue_map_url,
    COALESCE(
      NULLIF(ev_v.notes, ''),
      CASE WHEN e.is_home = 1 THEN COALESCE(NULLIF(tv.notes, ''), t.home_venue_notes)
           ELSE COALESCE(NULLIF(ov.notes, ''), opp.home_venue_notes) END
    ) AS venue_notes
    FROM events e
    LEFT JOIN teams t ON t.id = e.team_id
    LEFT JOIN teams opp ON opp.id = e.opponent_team_id
    LEFT JOIN venues ev_v ON ev_v.id = e.venue_id
    LEFT JOIN venues tv ON tv.id = t.home_venue_id
    LEFT JOIN venues ov ON ov.id = opp.home_venue_id`;

  if (teamSlug) {
    const team = await db
      .prepare('SELECT id, name FROM teams WHERE slug = ?1')
      .bind(teamSlug)
      .first<{ id: number; name: string }>();
    if (team) {
      calName = `${team.name} Fixtures`;
      const res = await db
        .prepare(`${baseSelect} WHERE e.team_id = ?1 ORDER BY e.start_time DESC`)
        .bind(team.id)
        .all();
      rows = (res.results as typeof rows) ?? [];
    }
  } else {
    const res = await db
      .prepare(`${baseSelect} ORDER BY e.start_time DESC`)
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
    const descParts: string[] = [];
    if (ev.venue_map_url) descParts.push(`Map: ${ev.venue_map_url}`);
    if (ev.venue_notes) descParts.push(`Notes: ${ev.venue_notes}`);
    descParts.push(`Fixture: ${origin}/fixtures/${ev.slug}`);

    lines.push(
      'BEGIN:VEVENT',
      `UID:event-${ev.id}@${clubConfig.club.domain}`,
      `DTSTART:${dtStart}`,
      `DTEND:${dtEnd}`,
      `SUMMARY:${icsEscape(ev.title + scoreSuffix)}`,
      `LOCATION:${icsEscape(ev.venue || 'TBC')}`,
      `DESCRIPTION:${icsEscape(descParts.join('\n'))}`,
      `URL:${origin}/fixtures/${ev.slug}`,
      'END:VEVENT'
    );
  }

  lines.push('END:VCALENDAR');

  const safeFileSlug = (teamSlug || 'club').replace(/[^a-z0-9_-]/gi, '') || 'club';

  return new Response(lines.join('\r\n') + '\r\n', {
    status: 200,
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `inline; filename="${safeFileSlug}-fixtures.ics"`,
      'Cache-Control': 'public, max-age=900',
    },
  });
};
