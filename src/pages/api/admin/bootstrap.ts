import type { APIRoute } from 'astro';
import { canManageUsers } from '../../../lib/auth';

export const GET: APIRoute = async ({ locals }) => {
  const db = locals.runtime?.env?.DB;
  if (!db) {
    return new Response(JSON.stringify({ error: 'DB unbound' }), { status: 500 });
  }

  const isAdmin = canManageUsers(locals.user?.role);

  const [seasons, venues, teams, players, events, reports] = await Promise.all([
    db.prepare('SELECT * FROM seasons ORDER BY year DESC').all(),
    db.prepare('SELECT * FROM venues ORDER BY name ASC').all(),
    db.prepare('SELECT * FROM teams ORDER BY is_club_team DESC, name ASC').all(),
    db.prepare('SELECT * FROM players ORDER BY is_active DESC, display_name ASC').all(),
    db.prepare('SELECT * FROM events ORDER BY start_time DESC LIMIT 250').all(),
    db.prepare('SELECT id, event_id, slug, title, published_at, summary, body_markdown, author FROM match_reports ORDER BY published_at DESC LIMIT 100').all(),
  ]);

  const rawPlayers = (players.results as Array<Record<string, unknown>>) ?? [];
  const safePlayers = isAdmin
    ? rawPlayers
    : rawPlayers.map(({ email: _email, ...rest }) => rest);

  return new Response(
    JSON.stringify({
      seasons: seasons.results ?? [],
      venues: venues.results ?? [],
      teams: teams.results ?? [],
      players: safePlayers,
      events: events.results ?? [],
      reports: reports.results ?? [],
    }),
    { headers: { 'Content-Type': 'application/json' } }
  );
};
