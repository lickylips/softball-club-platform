import type { APIRoute } from 'astro';
import { isEmailSendingConfigured, sendSignupAdminNotificationEmail } from '../../lib/email';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VALID_EXPERIENCE = new Set(['beginner', 'some', 'experienced', 'existing_member']);

export const POST: APIRoute = async ({ locals, request, url }) => {
  const env = locals.runtime?.env;
  const db = env?.DB;
  if (!db) {
    return new Response(JSON.stringify({ error: 'DB unbound' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  let body: {
    first_name?: string;
    last_name?: string;
    display_name?: string;
    email?: string;
    gender?: string;
    ball_size?: string;
    preferred_positions?: string;
    experience_level?: string;
    notes?: string;
    website?: string; // honeypot
  };

  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid request body' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // Silently accept honeypot bot submissions
  if ((body.website || '').trim()) {
    return new Response(JSON.stringify({ ok: true, status: 'pending' }), {
      status: 201,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const firstName = (body.first_name || '').trim().slice(0, 60);
  const lastName = (body.last_name || '').trim().slice(0, 60);
  const displayName = (body.display_name || `${firstName} ${lastName}`).trim().slice(0, 80);
  const email = (body.email || '').trim().toLowerCase().slice(0, 160);
  const gender = body.gender === 'M' || body.gender === 'F' ? body.gender : '';
  const ballSize = body.ball_size === '11' || body.ball_size === '12' ? body.ball_size : '';
  const preferredPositions = (body.preferred_positions || '').trim().slice(0, 120);
  const experienceLevel = VALID_EXPERIENCE.has(body.experience_level || '')
    ? String(body.experience_level)
    : 'beginner';
  const notes = (body.notes || '').trim().slice(0, 400);

  if (!firstName || !lastName) {
    return new Response(JSON.stringify({ error: 'First name and last name are required.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if (!email || !EMAIL_RE.test(email)) {
    return new Response(JSON.stringify({ error: 'Please enter a valid email address.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // Check if this email already has active club sign-in access
  const existingPlayer = await db
    .prepare(
      `SELECT id, display_name
       FROM players
       WHERE is_active = 1 AND is_player_access = 1 AND LOWER(TRIM(COALESCE(email, ''))) = ?1
       LIMIT 1`
    )
    .bind(email)
    .first<{ id: number; display_name: string }>();

  if (existingPlayer) {
    return new Response(
      JSON.stringify({
        ok: true,
        alreadyApproved: true,
        message: 'This email is already approved for club access. You can sign in right away!',
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }

  // Check if there is already a pending signup for this email
  const existingPending = await db
    .prepare("SELECT id FROM player_signups WHERE LOWER(email) = ?1 AND status = 'pending' LIMIT 1")
    .bind(email)
    .first<{ id: number }>();

  if (existingPending) {
    await db
      .prepare(
        `UPDATE player_signups
         SET first_name = ?1, last_name = ?2, display_name = ?3, gender = ?4,
             ball_size = ?5, preferred_positions = ?6, experience_level = ?7, notes = ?8
         WHERE id = ?9`
      )
      .bind(
        firstName,
        lastName,
        displayName,
        gender,
        ballSize,
        preferredPositions,
        experienceLevel,
        notes,
        existingPending.id
      )
      .run();

    return new Response(
      JSON.stringify({
        ok: true,
        status: 'pending',
        message: 'Your sign-up request is already in the queue and has been updated. An admin will review it soon.',
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }

  await db
    .prepare(
      `INSERT INTO player_signups
         (first_name, last_name, display_name, email, gender, ball_size, preferred_positions, experience_level, notes, status)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, 'pending')`
    )
    .bind(
      firstName,
      lastName,
      displayName,
      email,
      gender,
      ballSize,
      preferredPositions,
      experienceLevel,
      notes
    )
    .run();

  if (isEmailSendingConfigured(env)) {
    try {
      await sendSignupAdminNotificationEmail(env, {
        firstName,
        lastName,
        displayName,
        email,
        experienceLevel,
        ballSize,
        preferredPositions,
        notes,
        fallbackOrigin: url.origin,
      });
    } catch {
      // Do not fail signup if notification email fails
    }
  }

  return new Response(
    JSON.stringify({
      ok: true,
      status: 'pending',
      message:
        'Thanks for signing up! A club admin will review your request, assign your team, and enable your login.',
    }),
    { status: 201, headers: { 'Content-Type': 'application/json' } }
  );
};
