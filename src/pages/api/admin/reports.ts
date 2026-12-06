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
    event_id?: number | null;
    title: string;
    published_at?: string;
    summary?: string;
    body_markdown: string;
    author?: string;
  };

  if (!body.title || !body.body_markdown) {
    return new Response(JSON.stringify({ error: 'title and body_markdown are required' }), {
      status: 400,
    });
  }

  const publishedAt = body.published_at || new Date().toISOString();
  const author = body.author || locals.user?.email || 'Club Admin';

  if (body.id) {
    await db
      .prepare(
        `UPDATE match_reports
         SET event_id = ?1, title = ?2, published_at = ?3, summary = ?4, body_markdown = ?5, author = ?6
         WHERE id = ?7`
      )
      .bind(
        body.event_id ?? null,
        body.title.trim(),
        publishedAt,
        body.summary || '',
        body.body_markdown,
        author,
        body.id
      )
      .run();
    return new Response(JSON.stringify({ ok: true, id: body.id }), {
      headers: { 'Content-Type': 'application/json' },
    });
  }

  let slug = slugify(body.title);
  const existingSlug = await db.prepare('SELECT id FROM match_reports WHERE slug = ?1 LIMIT 1').bind(slug).first();
  if (existingSlug) {
    slug = `${slug}-${Date.now().toString(36).slice(-4)}`;
  }

  const res = await db
    .prepare(
      `INSERT INTO match_reports (event_id, slug, title, published_at, summary, body_markdown, author)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)`
    )
    .bind(
      body.event_id ?? null,
      slug,
      body.title.trim(),
      publishedAt,
      body.summary || '',
      body.body_markdown,
      author
    )
    .run();

  return new Response(JSON.stringify({ ok: true, id: res.meta.last_row_id, slug }), {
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

  await db.prepare('DELETE FROM match_reports WHERE id = ?1').bind(body.id).run();
  return new Response(JSON.stringify({ ok: true }), {
    headers: { 'Content-Type': 'application/json' },
  });
};
