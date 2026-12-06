import type { APIRoute } from 'astro';

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export const POST: APIRoute = async ({ locals, request }) => {
  const db = locals.runtime?.env?.DB;
  if (!db) return new Response(JSON.stringify({ error: 'DB unbound' }), { status: 500 });

  const body = (await request.json()) as {
    id?: number;
    title?: string;
    event_type?: string;
    season_id?: number | null;
    team_id?: number | null;
    opponent_team_id?: number | null;
    is_home?: number;
    venue?: string;
    venue_id?: number | null;
    start_time: string;
    status?: string;
    runs_for?: number | null;
    runs_against?: number | null;
    notes_markdown?: string;
  };

  if (!body.start_time) {
    return new Response(JSON.stringify({ error: 'start_time is required' }), { status: 400 });
  }

  const eventType = body.event_type || 'match';
  const isHome = body.is_home === 0 ? 0 : 1;

  // Look up club team & opponent team for auto-title / auto-venue
  const clubTeam = body.team_id
    ? await db
        .prepare('SELECT name, home_venue, home_venue_id FROM teams WHERE id = ?1')
        .bind(body.team_id)
        .first<{ name: string; home_venue: string; home_venue_id: number | null }>()
    : null;
  const oppTeam = body.opponent_team_id
    ? await db
        .prepare('SELECT name, home_venue, home_venue_id FROM teams WHERE id = ?1')
        .bind(body.opponent_team_id)
        .first<{ name: string; home_venue: string; home_venue_id: number | null }>()
    : null;

  let title = (body.title || '').trim();
  if (!title) {
    if (eventType === 'training') {
      title = clubTeam ? `${clubTeam.name} Training` : 'Club Training';
    } else if (clubTeam && oppTeam) {
      title = isHome ? `${clubTeam.name} vs ${oppTeam.name}` : `${oppTeam.name} vs ${clubTeam.name}`;
    } else if (clubTeam) {
      title = `${clubTeam.name} ${eventType}`;
    } else {
      return new Response(JSON.stringify({ error: 'title or teams are required' }), { status: 400 });
    }
  }

  let venueId: number | null = body.venue_id ? Number(body.venue_id) : null;
  let venue = (body.venue || '').trim();
  if (venueId) {
    const vRow = await db.prepare('SELECT name FROM venues WHERE id = ?1').bind(venueId).first<{ name: string }>();
    if (vRow?.name && !venue) venue = vRow.name;
  } else if (!venue) {
    const hostTeam = isHome ? clubTeam : oppTeam;
    venue = hostTeam?.home_venue || '';
    venueId = hostTeam?.home_venue_id ?? null;
  }

  if (body.id) {
    await db
      .prepare(
        `UPDATE events
         SET title = ?1, event_type = ?2, season_id = ?3, team_id = ?4, opponent_team_id = ?5,
             is_home = ?6, venue = ?7, venue_id = ?8, start_time = ?9, status = ?10, runs_for = ?11, runs_against = ?12, notes_markdown = ?13
         WHERE id = ?14`
      )
      .bind(
        title,
        eventType,
        body.season_id ?? null,
        body.team_id ?? null,
        body.opponent_team_id ?? null,
        isHome,
        venue,
        venueId,
        body.start_time,
        body.status || 'scheduled',
        body.runs_for ?? null,
        body.runs_against ?? null,
        body.notes_markdown || '',
        body.id
      )
      .run();
    return new Response(JSON.stringify({ ok: true, id: body.id, title, venue, venue_id: venueId }), {
      headers: { 'Content-Type': 'application/json' },
    });
  }

  let slug = `${body.start_time.slice(0, 10)}-${slugify(title)}`;
  const existingSlug = await db.prepare('SELECT id FROM events WHERE slug = ?1 LIMIT 1').bind(slug).first();
  if (existingSlug) {
    slug = `${slug}-${Date.now().toString(36).slice(-4)}`;
  }
  const res = await db
    .prepare(
      `INSERT INTO events (slug, season_id, event_type, title, team_id, opponent_team_id, is_home, venue, venue_id, start_time, status, runs_for, runs_against, notes_markdown)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14)`
    )
    .bind(
      slug,
      body.season_id ?? null,
      eventType,
      title,
      body.team_id ?? null,
      body.opponent_team_id ?? null,
      isHome,
      venue,
      venueId,
      body.start_time,
      body.status || 'scheduled',
      body.runs_for ?? null,
      body.runs_against ?? null,
      body.notes_markdown || ''
    )
    .run();

  return new Response(JSON.stringify({ ok: true, id: res.meta.last_row_id, slug, title, venue, venue_id: venueId }), {
    status: 201,
    headers: { 'Content-Type': 'application/json' },
  });
};

export const DELETE: APIRoute = async ({ locals, request }) => {
  const db = locals.runtime?.env?.DB;
  if (!db) return new Response(JSON.stringify({ error: 'DB unbound' }), { status: 500 });

  const body = (await request.json()) as { id?: number };
  if (!body.id) {
    return new Response(JSON.stringify({ error: 'id is required' }), { status: 400 });
  }

  await db.prepare('DELETE FROM events WHERE id = ?1').bind(body.id).run();
  return new Response(JSON.stringify({ ok: true }), {
    headers: { 'Content-Type': 'application/json' },
  });
};
