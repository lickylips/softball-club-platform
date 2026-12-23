import type { APIRoute } from 'astro';
import { canManageUsers } from '../../../lib/auth';
import { isEmailSendingConfigured, sendSignupApprovedEmail } from '../../../lib/email';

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

  if (!canManageUsers(locals.user?.role)) {
    return new Response(JSON.stringify({ error: 'Forbidden: Admin role required' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const res = await db
    .prepare(
      `SELECT ps.*,
              t.name AS assigned_team_name,
              p.display_name AS linked_player_name
       FROM player_signups ps
       LEFT JOIN teams t ON t.id = ps.assigned_team_id
       LEFT JOIN players p ON p.id = ps.linked_player_id
       ORDER BY CASE WHEN ps.status = 'pending' THEN 0 ELSE 1 END ASC, ps.created_at DESC
       LIMIT 100`
    )
    .all();

  return new Response(JSON.stringify({ signups: res.results ?? [] }), {
    headers: { 'Content-Type': 'application/json' },
  });
};

export const POST: APIRoute = async ({ locals, request, url }) => {
  const env = locals.runtime?.env;
  const db = env?.DB;
  if (!db) return new Response(JSON.stringify({ error: 'DB unbound' }), { status: 500 });

  if (!canManageUsers(locals.user?.role)) {
    return new Response(JSON.stringify({ error: 'Forbidden: Admin role required' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const body = (await request.json()) as {
    signup_id?: number;
    action?: 'approve' | 'reject';
    team_id?: number | null;
    season_id?: number | null;
    existing_player_id?: number | null;
  };

  if (!body.signup_id || (body.action !== 'approve' && body.action !== 'reject')) {
    return new Response(JSON.stringify({ error: 'signup_id and valid action (approve|reject) required' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const signup = await db
    .prepare('SELECT * FROM player_signups WHERE id = ?1 LIMIT 1')
    .bind(body.signup_id)
    .first<{
      id: number;
      first_name: string;
      last_name: string;
      display_name: string;
      email: string;
      gender: string;
      ball_size: string;
      preferred_positions: string;
      status: string;
    }>();

  if (!signup) {
    return new Response(JSON.stringify({ error: 'Sign-up request not found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const reviewer = locals.user?.email || 'admin';

  if (body.action === 'reject') {
    await db
      .prepare(
        `UPDATE player_signups
         SET status = 'rejected', reviewed_by = ?1, reviewed_at = datetime('now')
         WHERE id = ?2`
      )
      .bind(reviewer, signup.id)
      .run();

    return new Response(JSON.stringify({ ok: true, status: 'rejected' }), {
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // Approve flow: either link to an existing player or create a new player
  const normalizedEmail = signup.email.trim().toLowerCase();
  let playerId: number;

  if (body.existing_player_id) {
    const existing = await db
      .prepare('SELECT id FROM players WHERE id = ?1 LIMIT 1')
      .bind(body.existing_player_id)
      .first<{ id: number }>();

    if (!existing) {
      return new Response(JSON.stringify({ error: 'Selected existing player not found' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    await db
      .prepare(
        `UPDATE players
         SET email = ?1,
             is_active = 1,
             is_player_access = 1,
             gender = CASE WHEN COALESCE(gender, '') = '' THEN ?2 ELSE gender END,
             ball_size = CASE WHEN COALESCE(ball_size, '') = '' THEN ?3 ELSE ball_size END,
             preferred_positions = CASE WHEN COALESCE(preferred_positions, '') = '' THEN ?4 ELSE preferred_positions END
         WHERE id = ?5`
      )
      .bind(
        normalizedEmail,
        signup.gender || '',
        signup.ball_size || '',
        signup.preferred_positions || '',
        existing.id
      )
      .run();

    playerId = existing.id;
  } else {
    const displayName = (signup.display_name || `${signup.first_name} ${signup.last_name}`).trim();
    let slug = slugify(displayName);
    const existingSlug = await db.prepare('SELECT id FROM players WHERE slug = ?1 LIMIT 1').bind(slug).first();
    if (existingSlug) {
      slug = `${slug}-${Date.now().toString(36).slice(-4)}`;
    }

    const insertRes = await db
      .prepare(
        `INSERT INTO players
           (slug, first_name, last_name, display_name, jersey_number, ball_size, gender, preferred_positions, email, is_active, is_player_access)
         VALUES (?1, ?2, ?3, ?4, '', ?5, ?6, ?7, ?8, 1, 1)`
      )
      .bind(
        slug,
        signup.first_name,
        signup.last_name || '',
        displayName,
        signup.ball_size || '',
        signup.gender || '',
        signup.preferred_positions || '',
        normalizedEmail
      )
      .run();

    playerId = Number(insertRes.meta.last_row_id);
  }

  // Assign to team roster if a team was selected
  const assignedTeamId = body.team_id ? Number(body.team_id) : null;
  if (assignedTeamId) {
    let seasonId = body.season_id ? Number(body.season_id) : null;
    if (!seasonId) {
      const latestSeason = await db
        .prepare('SELECT id FROM seasons ORDER BY year DESC LIMIT 1')
        .first<{ id: number }>();
      seasonId = latestSeason?.id ?? null;
    }

    if (seasonId) {
      await db
        .prepare(
          `INSERT INTO team_rosters (season_id, team_id, player_id, role)
           VALUES (?1, ?2, ?3, 'player')
           ON CONFLICT(season_id, team_id, player_id) DO NOTHING`
        )
        .bind(seasonId, assignedTeamId, playerId)
        .run();
    }
  }

  await db
    .prepare(
      `UPDATE player_signups
       SET status = 'approved',
           assigned_team_id = ?1,
           linked_player_id = ?2,
           reviewed_by = ?3,
           reviewed_at = datetime('now')
       WHERE id = ?4`
    )
    .bind(assignedTeamId, playerId, reviewer, signup.id)
    .run();

  let emailSent = false;
  if (isEmailSendingConfigured(env)) {
    try {
      let teamName: string | null = null;
      if (assignedTeamId) {
        const tRow = await db
          .prepare('SELECT name FROM teams WHERE id = ?1 LIMIT 1')
          .bind(assignedTeamId)
          .first<{ name: string }>();
        teamName = tRow?.name ?? null;
      }
      const res = await sendSignupApprovedEmail(env, {
        to: normalizedEmail,
        firstName: signup.first_name,
        teamName,
        fallbackOrigin: url.origin,
      });
      emailSent = res.ok;
    } catch {
      // Do not fail approval if welcome email fails
    }
  }

  return new Response(
    JSON.stringify({ ok: true, status: 'approved', player_id: playerId, team_id: assignedTeamId, emailSent }),
    { headers: { 'Content-Type': 'application/json' } }
  );
};
