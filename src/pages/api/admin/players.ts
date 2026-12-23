import type { APIRoute } from 'astro';
import { canManageUsers } from '../../../lib/auth';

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
    photo_url?: string;
    awards?: string;
    email?: string;
    is_admin?: number;
    is_captain?: number;
    is_co_captain?: number;
    is_player_access?: number;
    committee_position?: string;
    is_active?: number;
    hide_stats?: number;
    hide_games?: number;
    hide_bio?: number;
  };

  if (!body.first_name?.trim()) {
    return new Response(JSON.stringify({ error: 'first_name is required' }), { status: 400 });
  }

  const displayName = (body.display_name || `${body.first_name} ${body.last_name || ''}`).trim();
  const normalizedEmail = (body.email || '').trim().toLowerCase();
  const isAdminActor = canManageUsers(locals.user?.role);

  if (body.id) {
    if (isAdminActor) {
      const prevRow = await db
        .prepare('SELECT email FROM players WHERE id = ?1 LIMIT 1')
        .bind(body.id)
        .first<{ email: string | null }>();
      const prevEmail = (prevRow?.email || '').trim().toLowerCase();

      await db
        .prepare(
          `UPDATE players
           SET first_name = ?1, last_name = ?2, display_name = ?3, jersey_number = ?4,
               ball_size = ?5, gender = ?6, preferred_positions = ?7, bio_markdown = ?8,
               photo_url = ?9, awards = ?10, email = ?11, is_active = ?12,
               hide_stats = ?13, hide_games = ?14, hide_bio = ?15,
               is_admin = ?16, is_captain = ?17, is_co_captain = ?18, is_player_access = ?19, committee_position = ?20
           WHERE id = ?21`
        )
        .bind(
          body.first_name.trim(),
          (body.last_name || '').trim(),
          displayName,
          (body.jersey_number || '').trim(),
          body.ball_size || '',
          body.gender || '',
          (body.preferred_positions || '').trim(),
          body.bio_markdown || '',
          (body.photo_url || '').trim(),
          (body.awards || '').trim(),
          normalizedEmail,
          body.is_active ?? 1,
          body.hide_stats ? 1 : 0,
          body.hide_games ? 1 : 0,
          body.hide_bio ? 1 : 0,
          body.is_admin ? 1 : 0,
          body.is_captain ? 1 : 0,
          body.is_co_captain ? 1 : 0,
          body.is_player_access === 0 ? 0 : 1,
          (body.committee_position || '').trim(),
          body.id
        )
        .run();

      // Invalidate existing sessions for old/new emails so role changes or revocations take effect immediately
      const emailsToClear = new Set([prevEmail, normalizedEmail].filter(Boolean));
      for (const em of emailsToClear) {
        if (em !== locals.user?.email?.toLowerCase()) {
          await db.prepare('DELETE FROM sessions WHERE LOWER(email) = ?1').bind(em).run();
        }
      }
    } else {
      // Non-admin Committee users cannot modify email or access flags (prevents privilege escalation)
      await db
        .prepare(
          `UPDATE players
           SET first_name = ?1, last_name = ?2, display_name = ?3, jersey_number = ?4,
               ball_size = ?5, gender = ?6, preferred_positions = ?7, bio_markdown = ?8,
               photo_url = ?9, awards = ?10, is_active = ?11,
               hide_stats = ?12, hide_games = ?13, hide_bio = ?14
           WHERE id = ?15`
        )
        .bind(
          body.first_name.trim(),
          (body.last_name || '').trim(),
          displayName,
          (body.jersey_number || '').trim(),
          body.ball_size || '',
          body.gender || '',
          (body.preferred_positions || '').trim(),
          body.bio_markdown || '',
          (body.photo_url || '').trim(),
          (body.awards || '').trim(),
          body.is_active ?? 1,
          body.hide_stats ? 1 : 0,
          body.hide_games ? 1 : 0,
          body.hide_bio ? 1 : 0,
          body.id
        )
        .run();
    }
    return new Response(JSON.stringify({ ok: true, id: body.id }), {
      headers: { 'Content-Type': 'application/json' },
    });
  }

  let slug = slugify(displayName);
  const existingSlug = await db.prepare('SELECT id FROM players WHERE slug = ?1 LIMIT 1').bind(slug).first();
  if (existingSlug) {
    slug = `${slug}-${Date.now().toString(36).slice(-4)}`;
  }

  const res = await db
    .prepare(
      `INSERT INTO players (slug, first_name, last_name, display_name, jersey_number, ball_size, gender, preferred_positions, bio_markdown, photo_url, awards, email, is_active, hide_stats, hide_games, hide_bio, is_admin, is_captain, is_co_captain, is_player_access, committee_position)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?20, ?21)`
    )
    .bind(
      slug,
      body.first_name.trim(),
      (body.last_name || '').trim(),
      displayName,
      (body.jersey_number || '').trim(),
      body.ball_size || '',
      body.gender || '',
      (body.preferred_positions || '').trim(),
      body.bio_markdown || '',
      (body.photo_url || '').trim(),
      (body.awards || '').trim(),
      isAdminActor ? normalizedEmail : '',
      body.is_active ?? 1,
      body.hide_stats ? 1 : 0,
      body.hide_games ? 1 : 0,
      body.hide_bio ? 1 : 0,
      isAdminActor && body.is_admin ? 1 : 0,
      isAdminActor && body.is_captain ? 1 : 0,
      isAdminActor && body.is_co_captain ? 1 : 0,
      isAdminActor && body.is_player_access === 0 ? 0 : 1,
      isAdminActor ? (body.committee_position || '').trim() : ''
    )
    .run();

  return new Response(JSON.stringify({ ok: true, id: res.meta.last_row_id, slug }), {
    status: 201,
    headers: { 'Content-Type': 'application/json' },
  });
};
