import type { APIRoute } from 'astro';

export const POST: APIRoute = async ({ locals, request }) => {
  const db = locals.runtime?.env?.DB;
  if (!db) return new Response(JSON.stringify({ error: 'DB unbound' }), { status: 500 });

  const body = (await request.json()) as {
    year: number;
    name?: string;
    is_active?: number;
  };

  const year = Number(body.year);
  if (!year || year < 1990 || year > 2100) {
    return new Response(JSON.stringify({ error: 'Valid year (e.g. 2024, 2027) is required' }), { status: 400 });
  }

  const name = (body.name || `${year} Season`).trim();
  const isActive = body.is_active ? 1 : 0;

  await db
    .prepare(
      `INSERT INTO seasons (year, name, is_active)
       VALUES (?1, ?2, ?3)
       ON CONFLICT(year) DO UPDATE SET name = excluded.name`
    )
    .bind(year, name, isActive)
    .run();

  const row = await db.prepare('SELECT * FROM seasons WHERE year = ?1').bind(year).first();
  return new Response(JSON.stringify({ ok: true, season: row }), {
    status: 201,
    headers: { 'Content-Type': 'application/json' },
  });
};
