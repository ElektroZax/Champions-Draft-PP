import { notFound, redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { adminDb } from '@/lib/supabase-admin';
export const dynamic = 'force-dynamic';

export default async function PlayerProfile({ params }: { params: Promise<{ id: string }> }) {
  const user = await getSession();
  if (!user) redirect('/login');
  if (user.mustChangePassword) redirect('/account/password');
  const { id } = await params;
  const [{ data: player, error: playerError }, { data: roster, error: rosterError }] = await Promise.all([
    adminDb.from('public_player_directory').select('player_id,username,credits,roster_size,total_power').eq('player_id', id).maybeSingle(),
    adminDb.from('public_player_rosters').select('roster_entry_id,species_name,showdown_id,type_one,type_two,assigned_power,tier,purchase_price,acquired_at').eq('player_id', id).order('acquired_at'),
  ]);
  if (playerError || rosterError) throw new Error('Could not load player profile.');
  if (!player) notFound();
  return <main className="min-h-screen grid-bg"><div className="mx-auto max-w-5xl px-6 py-10">
    <a href="/players" className="text-sm text-cyan">← All players</a>
    <section className="panel mt-6 p-6 sm:p-8"><div className="eyebrow">PLAYER PROFILE</div><h1 className="mt-2 text-3xl font-black">{player.username}</h1><div className="mt-6 grid grid-cols-3 gap-3"><Metric label="CREDITS" value={`${player.credits.toLocaleString()} CR`}/><Metric label="ROSTER" value={`${player.roster_size} / 6`}/><Metric label="TOTAL POWER" value={player.total_power.toLocaleString()}/></div></section>
    <div className="mt-7 flex items-end justify-between"><div><div className="eyebrow">PUBLIC ROSTER</div><h2 className="mt-2 text-2xl font-black">Pokémon lineup</h2></div><span className="muted text-sm">{roster?.length ?? 0} Pokémon</span></div>
    <div className="mt-4 grid gap-3 sm:grid-cols-2">{(roster || []).map((p: any, i: number) => <article className="panel p-5" key={p.roster_entry_id}><div className="flex items-center justify-between"><span className="eyebrow">SLOT {String(i + 1).padStart(2, '0')}</span><span className="text-xs font-bold text-cyan">{p.tier}</span></div><h3 className="mt-3 text-xl font-bold">{p.species_name}</h3><p className="muted mt-1 text-sm">{p.type_one}{p.type_two ? ` / ${p.type_two}` : ''}</p><div className="mt-4 flex justify-between border-t border-line pt-3 text-sm"><span>Power <b>{p.assigned_power}</b></span><span>Purchase <b>{p.purchase_price.toLocaleString()} CR</b></span></div></article>)}
      {(!roster || roster.length === 0) && <div className="panel p-8 text-center sm:col-span-2"><p className="font-bold">This roster is empty.</p></div>}</div>
    <p className="muted mt-5 text-xs">Held items are private. This public roster does not reveal them.</p>
  </div></main>;
}
function Metric({ label, value }: { label: string; value: string }) { return <div className="rounded-lg border border-line bg-[#091321] p-3"><div className="eyebrow">{label}</div><div className="mt-2 text-lg font-black tabular-nums sm:text-xl">{value}</div></div>; }
