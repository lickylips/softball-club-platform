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
    title: string;
    event_type?: string;
    season_id?: number | null;
    team_id?: number | null;
    opponent_team_id?: number | null;
    venue?: string;
    start_time: string;
    status?: string;
    runs_for?: number | null;
    runs_against?: number | null;
    notes_markdown?: string;
  };

  if (!body.title || !body.start_time) {
    return new Response(JSON.stringify({ error: 'title and start_time are required' }), { status: 400 });
  }

  if (body.id) {
    await db
      .prepare(
        `UPDATE events
         SET title = ?1, event_type = ?2, season_id = ?3, team_id = ?4, opponent_team_id = ?5,
             venue = ?6, start_time = ?7, status = ?8, runs_for = ?9, runs_against = ?10, notes_markdown = ?11
         WHERE id = ?12`
      )
      .bind(
        body.title,
        body.event_type || 'match',
        body.season_id ?? null,
        body.team_id ?? null,
        body.opponent_team_id ?? null,
        body.venue || '',
        body.start_time,
        body.status || 'scheduled',
        body.runs_for ?? null,
        body.runs_against ?? null,
        body.notes_markdown || '',
        body.id
      )
      .run();
    return new Response(JSON.stringify({ ok: true, id: body.id }), {
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const slug = `${body.start_time.slice(0, 10)}-${slugify(body.title)}`;
  const res = await db
    .prepare(
      `INSERT INTO events (slug, season_id, event_type, title, team_id, opponent_team_id, venue, start_time, status, runs_for, runs_against, notes_markdown)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)`
    )
    .bind(
      slug,
      body.season_id ?? null,
      body.event_type || 'match',
      body.title,
      body.team_id ?? null,
      body.opponent_team_id ?? null,
      body.venue || '',
      body.start_time,
      body.status || 'scheduled',
      body.runs_for ?? null,
      body.runs_against ?? null,
      body.notes_markdown || ''
    )
    .run();

  return new Response(JSON.stringify({ ok: true, id: res.meta.last_row_id, slug }), {
    status: 201,
    headers: { 'Content-Type': 'application/json' },
  });
};
