import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { adminDb } from '@/lib/supabase-admin';

export const dynamic = 'force-dynamic';
export async function GET() {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const [{ data, error }, { data: player }, { count: rosterCount }] = await Promise.all([adminDb.from('public_auction_state')
    .select('id,auction_number,round_number,status,current_bid,highest_bidder_username,closes_at,power_tier,revealed_type,hint,hint_one,hint_two,revealed_species,revealed_power,revealed_type_one,revealed_type_two,revealed_showdown_id')
    .in('status', ['active','paused','settled','skipped'])
    .order('auction_number', { ascending: false }).limit(1).maybeSingle(), adminDb.from('players').select('credits').eq('id', user.id).single(), adminDb.from('rosters').select('id', { count: 'exact', head: true }).eq('player_id', user.id)]);
  if (error) return NextResponse.json({ error: 'Unable to load auction state' }, { status: 500 });
  return NextResponse.json({ auction: data, credits: player?.credits ?? 0, rosterCount: rosterCount ?? 0 }, { headers: { 'Cache-Control': 'no-store, max-age=0' } });
}
