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
    logo_url?: string;
    is_club_team?: number;
  };

  if (!body.name?.trim()) {
    return new Response(JSON.stringify({ error: 'name is required' }), { status: 400 });
  }

  const name = body.name.trim();
  const abbr = (body.abbreviation || '').trim();
  const div = (body.division || '').trim();
  const venue = (body.home_venue || '').trim();
  const logoUrl = (body.logo_url || '').trim();
  const isClub = body.is_club_team ? 1 : 0;

  if (body.id) {
    await db
      .prepare(
        `UPDATE teams
         SET name = ?1, abbreviation = ?2, division = ?3, home_venue = ?4, logo_url = ?5, is_club_team = ?6
         WHERE id = ?7`
      )
      .bind(name, abbr, div, venue, logoUrl, isClub, body.id)
      .run();
    return new Response(JSON.stringify({ ok: true, id: body.id }), {
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const slug = slugify(name);
  const res = await db
    .prepare(
      `INSERT INTO teams (slug, name, abbreviation, division, home_venue, logo_url, is_club_team)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)`
    )
    .bind(slug, name, abbr, div, venue, logoUrl, isClub)
    .run();

  return new Response(JSON.stringify({ ok: true, id: res.meta.last_row_id, slug }), {
    status: 201,
    headers: { 'Content-Type': 'application/json' },
  });
};
