import type { APIRoute } from 'astro';
import { clubConfig } from '../../lib/clubConfig';

export const GET: APIRoute = async ({ locals }) => {
  const db = locals.runtime?.env?.DB;
  let dbStatus = 'unbound';
  if (db) {
    try {
      await db.prepare('SELECT 1 AS ok').first();
      dbStatus = 'ok';
    } catch (err) {
      dbStatus = err instanceof Error ? `error: ${err.message}` : 'error';
    }
  }

  return new Response(
    JSON.stringify({
      ok: true,
      club: clubConfig.club.shortName,
      db: dbStatus,
      timestamp: new Date().toISOString(),
    }),
    {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }
  );
};
