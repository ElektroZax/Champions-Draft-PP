import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { adminDb } from '@/lib/supabase-admin';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
  const [{ data: settings }, { data: messages, error }] = await Promise.all([
    adminDb.from('event_settings').select('chat_paused').eq('id', 1).maybeSingle(),
    adminDb.from('chat_messages').select('id,username_snapshot,message,message_type,created_at').is('deleted_at', null).order('created_at', { ascending: false }).limit(100),
  ]);
  if (error) return NextResponse.json({ error: 'CHAT_UNAVAILABLE' }, { status: 500 });
  return NextResponse.json({ paused: !!settings?.chat_paused, messages: (messages || []).reverse() }, { headers: { 'Cache-Control': 'no-store, max-age=0' } });
}

export async function POST(request: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }); }
  const message = typeof (body as any)?.message === 'string' ? (body as any).message.trim() : '';
  if (!message || message.length > 500) return NextResponse.json({ error: 'Message must be 1–500 characters.' }, { status: 400 });
  const { data: settings } = await adminDb.from('event_settings').select('chat_paused').eq('id', 1).maybeSingle();
  if (settings?.chat_paused && user.role !== 'admin') return NextResponse.json({ error: 'Chat is paused by the administrator.' }, { status: 423 });
  if (user.role !== 'admin') {
    const since = new Date(Date.now() - 10_000).toISOString();
    const { count, error: rateError } = await adminDb.from('chat_messages').select('id', { count: 'exact', head: true }).eq('player_id', user.id).eq('message_type', 'player').gte('created_at', since);
    if (rateError) return NextResponse.json({ error: 'Could not verify chat rate limit.' }, { status: 500 });
    if ((count || 0) >= 5) return NextResponse.json({ error: 'Please wait a few seconds before sending another message.' }, { status: 429 });
  }
  const { data, error } = await adminDb.from('chat_messages').insert({
    player_id: user.id,
    username_snapshot: user.username,
    message,
    message_type: user.role === 'admin' ? 'admin' : 'player',
  }).select('id,username_snapshot,message,message_type,created_at').single();
  if (error) return NextResponse.json({ error: 'Message could not be sent.' }, { status: 500 });
  return NextResponse.json({ message: data }, { status: 201, headers: { 'Cache-Control': 'no-store' } });
}
