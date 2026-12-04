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
    first_name: string;
    last_name?: string;
    display_name?: string;
    jersey_number?: string;
    ball_size?: '' | '11' | '12';
    gender?: '' | 'M' | 'F';
    preferred_positions?: string;
    bio_markdown?: string;
    is_active?: number;
  };

  if (!body.first_name) {
    return new Response(JSON.stringify({ error: 'first_name is required' }), { status: 400 });
  }

  const displayName = (body.display_name || `${body.first_name} ${body.last_name || ''}`).trim();

  if (body.id) {
    await db
      .prepare(
        `UPDATE players
         SET first_name = ?1, last_name = ?2, display_name = ?3, jersey_number = ?4,
             ball_size = ?5, gender = ?6, preferred_positions = ?7, bio_markdown = ?8, is_active = ?9
         WHERE id = ?10`
      )
      .bind(
        body.first_name.trim(),
        (body.last_name || '').trim(),
        displayName,
        (body.jersey_number || '').trim(),
        body.ball_size || '',
        body.gender || '',
        body.preferred_positions || '',
        body.bio_markdown || '',
        body.is_active ?? 1,
        body.id
      )
      .run();
    return new Response(JSON.stringify({ ok: true, id: body.id }), {
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const slug = slugify(displayName);
  const res = await db
    .prepare(
      `INSERT INTO players (slug, first_name, last_name, display_name, jersey_number, ball_size, gender, preferred_positions, bio_markdown, is_active)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)`
    )
    .bind(
      slug,
      body.first_name.trim(),
      (body.last_name || '').trim(),
      displayName,
      (body.jersey_number || '').trim(),
      body.ball_size || '',
      body.gender || '',
      body.preferred_positions || '',
      body.bio_markdown || '',
      body.is_active ?? 1
    )
    .run();

  return new Response(JSON.stringify({ ok: true, id: res.meta.last_row_id, slug }), {
    status: 201,
    headers: { 'Content-Type': 'application/json' },
  });
};
