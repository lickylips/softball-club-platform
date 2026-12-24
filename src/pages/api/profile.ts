import type { APIRoute } from 'astro';
import { SESSION_COOKIE_NAME, sha256Hex } from '../../lib/auth';
import { extractYouTubeVideoId, parseStartTimeSeconds } from '../../lib/youtube';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const GET: APIRoute = async ({ locals }) => {
  const db = locals.runtime?.env?.DB;
  if (!db) return new Response(JSON.stringify({ error: 'DB unbound' }), { status: 500 });
  if (!locals.user?.email) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const normalizedEmail = locals.user.email.trim().toLowerCase();
  const player = await db
    .prepare(
      `SELECT id, slug, first_name, last_name, display_name, email, phone,
              jersey_number, ball_size, gender, preferred_positions, bio_markdown,
              walkup_song_url, walkup_song_start,
              hide_stats, hide_games, hide_bio,
              nok_name, nok_relationship, nok_phone, medical_notes,
              is_captain, is_co_captain, is_admin, committee_position
       FROM players
       WHERE is_active = 1 AND LOWER(TRIM(COALESCE(email, ''))) = ?1
       LIMIT 1`
    )
    .bind(normalizedEmail)
    .first<Record<string, unknown>>();

  let teams: unknown[] = [];
  if (player?.id) {
    const teamRes = await db
      .prepare(
        `SELECT s.year AS season_year, s.name AS season_name, t.name AS team_name, tr.role
         FROM team_rosters tr
         JOIN seasons s ON s.id = tr.season_id
         JOIN teams t ON t.id = tr.team_id
         WHERE tr.player_id = ?1
         ORDER BY s.year DESC, t.name ASC`
      )
      .bind(player.id)
      .all();
    teams = teamRes.results ?? [];
  }

  return new Response(
    JSON.stringify({
      user: locals.user,
      player: player ?? null,
      teams,
    }),
    { headers: { 'Content-Type': 'application/json' } }
  );
};

export const POST: APIRoute = async ({ locals, request, cookies }) => {
  const db = locals.runtime?.env?.DB;
  if (!db) return new Response(JSON.stringify({ error: 'DB unbound' }), { status: 500 });
  if (!locals.user?.email) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const currentEmail = locals.user.email.trim().toLowerCase();
  const player = await db
    .prepare(
      "SELECT id, email FROM players WHERE is_active = 1 AND LOWER(TRIM(COALESCE(email, ''))) = ?1 LIMIT 1"
    )
    .bind(currentEmail)
    .first<{ id: number; email: string }>();

  if (!player) {
    return new Response(
      JSON.stringify({ error: 'No active player profile is linked to your account.' }),
      { status: 404, headers: { 'Content-Type': 'application/json' } }
    );
  }

  const body = (await request.json()) as {
    first_name?: string;
    last_name?: string;
    display_name?: string;
    email?: string;
    phone?: string;
    jersey_number?: string;
    ball_size?: '' | '11' | '12';
    gender?: '' | 'M' | 'F';
    preferred_positions?: string;
    bio_markdown?: string;
    walkup_song_url?: string;
    walkup_song_start?: string | number;
    hide_stats?: number | boolean;
    hide_games?: number | boolean;
    hide_bio?: number | boolean;
    nok_name?: string;
    nok_relationship?: string;
    nok_phone?: string;
    medical_notes?: string;
  };

  const firstName = (body.first_name || '').trim().slice(0, 60);
  const lastName = (body.last_name || '').trim().slice(0, 60);
  const displayName = (body.display_name || '').trim().slice(0, 80);
  const newEmail = (body.email || currentEmail).trim().toLowerCase().slice(0, 160);

  if (!firstName || !displayName) {
    return new Response(
      JSON.stringify({ error: 'First name and display name are required.' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } }
    );
  }

  if (!newEmail || !EMAIL_RE.test(newEmail)) {
    return new Response(
      JSON.stringify({ error: 'Please enter a valid email address.' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } }
    );
  }

  if (newEmail !== currentEmail) {
    const conflict = await db
      .prepare(
        "SELECT id FROM players WHERE id != ?1 AND LOWER(TRIM(COALESCE(email, ''))) = ?2 LIMIT 1"
      )
      .bind(player.id, newEmail)
      .first<{ id: number }>();

    if (conflict) {
      return new Response(
        JSON.stringify({ error: 'That email address is already linked to another player.' }),
        { status: 409, headers: { 'Content-Type': 'application/json' } }
      );
    }
  }

  const ballSize = body.ball_size === '11' || body.ball_size === '12' ? body.ball_size : '';
  const gender = body.gender === 'M' || body.gender === 'F' ? body.gender : '';
  const walkupUrl = (body.walkup_song_url || '').trim().slice(0, 300);
  if (walkupUrl && !extractYouTubeVideoId(walkupUrl)) {
    return new Response(
      JSON.stringify({
        error: 'Walk-up song must be a valid YouTube link (e.g. https://youtu.be/... or https://www.youtube.com/watch?v=...).',
      }),
      { status: 400, headers: { 'Content-Type': 'application/json' } }
    );
  }
  const walkupStart = walkupUrl ? parseStartTimeSeconds(body.walkup_song_start) : 0;

  await db
    .prepare(
      `UPDATE players
       SET first_name = ?1,
           last_name = ?2,
           display_name = ?3,
           email = ?4,
           phone = ?5,
           jersey_number = ?6,
           ball_size = ?7,
           gender = ?8,
           preferred_positions = ?9,
           bio_markdown = ?10,
           walkup_song_url = ?11,
           walkup_song_start = ?12,
           hide_stats = ?13,
           hide_games = ?14,
           hide_bio = ?15,
           nok_name = ?16,
           nok_relationship = ?17,
           nok_phone = ?18,
           medical_notes = ?19
       WHERE id = ?20`
    )
    .bind(
      firstName,
      lastName,
      displayName,
      newEmail,
      (body.phone || '').trim().slice(0, 40),
      (body.jersey_number || '').trim().slice(0, 12),
      ballSize,
      gender,
      (body.preferred_positions || '').trim().slice(0, 120),
      (body.bio_markdown || '').slice(0, 1500),
      walkupUrl,
      walkupStart,
      body.hide_stats ? 1 : 0,
      body.hide_games ? 1 : 0,
      body.hide_bio ? 1 : 0,
      (body.nok_name || '').trim().slice(0, 100),
      (body.nok_relationship || '').trim().slice(0, 60),
      (body.nok_phone || '').trim().slice(0, 40),
      (body.medical_notes || '').trim().slice(0, 500),
      player.id
    )
    .run();

  // Keep current session aligned if the player changed their sign-in email
  if (newEmail !== currentEmail) {
    const rawToken = cookies.get(SESSION_COOKIE_NAME)?.value;
    if (rawToken) {
      const tokenHash = await sha256Hex(rawToken);
      await db
        .prepare('UPDATE sessions SET email = ?1 WHERE token_hash = ?2')
        .bind(newEmail, tokenHash)
        .run();
    }
  }

  return new Response(
    JSON.stringify({ ok: true, emailChanged: newEmail !== currentEmail }),
    { headers: { 'Content-Type': 'application/json' } }
  );
};
