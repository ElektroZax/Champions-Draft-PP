import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { adminDb } from '@/lib/supabase-admin';
import AuctionArena from './arena';
export const dynamic = 'force-dynamic';
export default async function AuctionPage() {
  const user = await getSession();
  if (!user) redirect('/login');
  if (user.mustChangePassword) redirect('/account/password');
  const { data } = await adminDb.from('public_auction_state')
    .select('id,auction_number,round_number,status,current_bid,highest_bidder_username,closes_at,power_tier,revealed_type,hint,hint_one,hint_two,revealed_species,revealed_power,revealed_type_one,revealed_type_two,revealed_showdown_id')
    .in('status',['active','paused','settled','skipped']).order('auction_number',{ascending:false}).limit(1).maybeSingle();
  const { data: player } = await adminDb.from('players').select('credits').eq('id',user.id).single();
  const { count } = await adminDb.from('rosters').select('*',{count:'exact',head:true}).eq('player_id',user.id);
  return <AuctionArena initialAuction={data} credits={player?.credits ?? 0} rosterCount={count ?? 0} username={user.username}/>;
}
