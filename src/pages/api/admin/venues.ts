import type { APIRoute } from 'astro';

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

export const GET: APIRoute = async ({ locals }) => {
  const db = locals.runtime?.env?.DB;
  if (!db) return new Response(JSON.stringify({ error: 'DB unbound' }), { status: 500 });

  const res = await db.prepare('SELECT * FROM venues ORDER BY name ASC').all();
  return new Response(JSON.stringify({ venues: res.results ?? [] }), {
    headers: { 'Content-Type': 'application/json' },
  });
};

export const POST: APIRoute = async ({ locals, request }) => {
  const db = locals.runtime?.env?.DB;
  if (!db) return new Response(JSON.stringify({ error: 'DB unbound' }), { status: 500 });

  const body = (await request.json()) as {
    id?: number;
    name: string;
    map_url?: string;
    notes?: string;
  };

  if (!body.name?.trim()) {
    return new Response(JSON.stringify({ error: 'name is required' }), { status: 400 });
  }

  const name = body.name.trim();
  const mapUrl = (body.map_url || '').trim();
  if (mapUrl && !/^https?:\/\//i.test(mapUrl)) {
    return new Response(JSON.stringify({ error: 'map_url must start with https:// or http://' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  const notes = (body.notes || '').trim();

  if (body.id) {
    await db
      .prepare('UPDATE venues SET name = ?1, map_url = ?2, notes = ?3 WHERE id = ?4')
      .bind(name, mapUrl, notes, body.id)
      .run();
    // Keep denormalized team/event venue name text synced when renamed
    await db.prepare('UPDATE teams SET home_venue = ?1 WHERE home_venue_id = ?2').bind(name, body.id).run();
    await db.prepare('UPDATE events SET venue = ?1 WHERE venue_id = ?2').bind(name, body.id).run();

    return new Response(JSON.stringify({ ok: true, id: body.id }), {
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const slug = slugify(name);
  const res = await db
    .prepare('INSERT INTO venues (slug, name, map_url, notes) VALUES (?1, ?2, ?3, ?4)')
    .bind(slug, name, mapUrl, notes)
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

  await db.prepare('DELETE FROM venues WHERE id = ?1').bind(body.id).run();
  return new Response(JSON.stringify({ ok: true }), {
    headers: { 'Content-Type': 'application/json' },
  });
};
