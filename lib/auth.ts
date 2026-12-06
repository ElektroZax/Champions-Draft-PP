import { cookies } from 'next/headers';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { adminDb } from './supabase-admin';
const COOKIE = 'cad_session';
const secret = process.env.SESSION_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!secret) throw new Error('SESSION_SECRET or SUPABASE_SERVICE_ROLE_KEY is required');
const sign = (value:string) => createHmac('sha256', secret).update(value).digest('hex');
export async function createSession(playerId:string) {
  const token = randomBytes(32).toString('hex'); const tokenHash = sign(token);
  const expires = new Date(Date.now()+1000*60*60*24*7).toISOString();
  const { error } = await adminDb.from('sessions').insert({ player_id:playerId, token_hash:tokenHash, expires_at:expires });
  if (error) throw error;
  (await cookies()).set(COOKIE, token, { httpOnly:true, secure:process.env.NODE_ENV==='production', sameSite:'lax', path:'/', expires:new Date(expires) });
}
export async function getSession() {
  const token = (await cookies()).get(COOKIE)?.value; if (!token) return null;
  const { data } = await adminDb.from('sessions').select('player_id,expires_at,players!inner(id,username,role,status,must_change_password)').eq('token_hash',sign(token)).gt('expires_at',new Date().toISOString()).maybeSingle();
  if (!data) return null;
  const p:any = data.players;
  if (p.status !== 'approved') return null;
  return { id:p.id as string, username:p.username as string, role:p.role as 'admin'|'player', mustChangePassword:!!p.must_change_password };
}
export async function requireUser() { const u=await getSession(); if(!u) throw new Error('UNAUTHORIZED'); return u; }
export async function requireAdmin() { const u=await requireUser(); if(u.role!=='admin') throw new Error('FORBIDDEN'); return u; }
export async function destroySession() {
  const token=(await cookies()).get(COOKIE)?.value;
  if(token) await adminDb.from('sessions').delete().eq('token_hash',sign(token));
  (await cookies()).delete(COOKIE);
}
