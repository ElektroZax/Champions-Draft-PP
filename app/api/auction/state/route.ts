import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { adminDb } from '@/lib/supabase-admin';

export const dynamic = 'force-dynamic';
export async function GET() {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { data, error } = await adminDb.from('public_auction_state')
    .select('id,auction_number,round_number,status,current_bid,highest_bidder_username,closes_at,power_tier,revealed_type,hint,revealed_species,revealed_power,revealed_type_one,revealed_type_two,revealed_showdown_id')
    .in('status', ['active','paused','settled','skipped'])
    .order('auction_number', { ascending: false }).limit(1).maybeSingle();
  if (error) return NextResponse.json({ error: 'Unable to load auction state' }, { status: 500 });
  return NextResponse.json({ auction: data });
}
