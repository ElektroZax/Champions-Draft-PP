import { cookies } from 'next/headers';
import { createHmac, randomBytes } from 'node:crypto';
import { adminDb } from './supabase-admin';

const COOKIE = 'cad_session';
const secret = process.env.SESSION_SECRET;

if (!secret || secret.length < 32) {
  throw new Error('SESSION_SECRET must be set to a random value of at least 32 characters.');
}

const sign = (value: string) =>
  createHmac('sha256', secret).update(value).digest('hex');

export type SessionUser = {
  id: string;
  username: string;
  role: 'admin' | 'player';
  mustChangePassword: boolean;
};

export async function createSession(playerId: string) {
  const token = randomBytes(32).toString('hex');
  const tokenHash = sign(token);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const { error } = await adminDb.from('sessions').insert({
    player_id: playerId,
    token_hash: tokenHash,
    expires_at: expiresAt.toISOString(),
  });

  if (error) {
    console.error('Session creation failed:', {
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
    });
    throw new Error('Unable to create a login session. Please try again.');
  }

  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    expires: expiresAt,
  });
}

export async function getSession(): Promise<SessionUser | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;

  const { data, error } = await adminDb
    .from('sessions')
    .select('player_id,expires_at,players!inner(id,username,role,status,must_change_password)')
    .eq('token_hash', sign(token))
    .gt('expires_at', new Date().toISOString())
    .maybeSingle();

  if (error) {
    console.error('Session lookup failed:', {
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
    });
    return null;
  }
  if (!data) return null;

  const related = data.players;
  const player = Array.isArray(related) ? related[0] : related;
  if (!player || player.status !== 'approved') return null;

  return {
    id: player.id,
    username: player.username,
    role: player.role,
    mustChangePassword: Boolean(player.must_change_password),
  };
}

export async function requireUser() {
  const user = await getSession();
  if (!user) throw new Error('UNAUTHORIZED');
  return user;
}

export async function requireAdmin() {
  const user = await requireUser();
  if (user.role !== 'admin') throw new Error('FORBIDDEN');
  return user;
}

export async function destroySession() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (token) {
    const { error } = await adminDb
      .from('sessions')
      .delete()
      .eq('token_hash', sign(token));
    if (error) {
      console.error('Session deletion failed:', {
        code: error.code,
        message: error.message,
      });
    }
  }
  (await cookies()).delete(COOKIE);
}
