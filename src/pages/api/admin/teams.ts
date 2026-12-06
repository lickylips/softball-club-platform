import type { APIRoute } from 'astro';

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

export const POST: APIRoute = async ({ locals, request }) => {
  const db = locals.runtime?.env?.DB;
  if (!db) return new Response(JSON.stringify({ error: 'DB unbound' }), { status: 500 });

  const body = (await request.json()) as {
    id?: number;
    name: string;
    abbreviation?: string;
    division?: string;
    home_venue?: string;
    home_venue_id?: number | null;
    home_venue_map_url?: string;
    home_venue_notes?: string;
    logo_url?: string;
    is_club_team?: number;
  };

  if (!body.name?.trim()) {
    return new Response(JSON.stringify({ error: 'name is required' }), { status: 400 });
  }

  const name = body.name.trim();
  const abbr = (body.abbreviation || '').trim();
  const div = (body.division || '').trim();
  const homeVenueId = body.home_venue_id ? Number(body.home_venue_id) : null;
  let venue = (body.home_venue || '').trim();
  if (homeVenueId) {
    const vRow = await db.prepare('SELECT name FROM venues WHERE id = ?1').bind(homeVenueId).first<{ name: string }>();
    if (vRow?.name) venue = vRow.name;
  }
  const mapUrl = (body.home_venue_map_url || '').trim();
  if (mapUrl && !/^https?:\/\//i.test(mapUrl)) {
    return new Response(JSON.stringify({ error: 'home_venue_map_url must start with https:// or http://' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  const venueNotes = (body.home_venue_notes || '').trim();
  const logoUrl = (body.logo_url || '').trim();
  const isClub = body.is_club_team ? 1 : 0;

  if (body.id) {
    await db
      .prepare(
        `UPDATE teams
         SET name = ?1, abbreviation = ?2, division = ?3, home_venue = ?4, home_venue_id = ?5,
             home_venue_map_url = ?6, home_venue_notes = ?7, logo_url = ?8, is_club_team = ?9
         WHERE id = ?10`
      )
      .bind(name, abbr, div, venue, homeVenueId, mapUrl, venueNotes, logoUrl, isClub, body.id)
      .run();
    return new Response(JSON.stringify({ ok: true, id: body.id }), {
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const slug = slugify(name);
  const res = await db
    .prepare(
      `INSERT INTO teams (slug, name, abbreviation, division, home_venue, home_venue_id, home_venue_map_url, home_venue_notes, logo_url, is_club_team)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)`
    )
    .bind(slug, name, abbr, div, venue, homeVenueId, mapUrl, venueNotes, logoUrl, isClub)
    .run();

  return new Response(JSON.stringify({ ok: true, id: res.meta.last_row_id, slug }), {
    status: 201,
    headers: { 'Content-Type': 'application/json' },
  });
};
