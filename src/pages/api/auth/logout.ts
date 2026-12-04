import type { APIRoute } from 'astro';
import { deleteSession, SESSION_COOKIE_NAME } from '../../../lib/auth';

export const POST: APIRoute = async ({ locals, cookies, redirect }) => {
  const db = locals.runtime?.env?.DB;
  const token = cookies.get(SESSION_COOKIE_NAME)?.value;
  if (db && token) {
    await deleteSession(db, token);
  }
  cookies.delete(SESSION_COOKIE_NAME, { path: '/' });
  return redirect('/');
};
