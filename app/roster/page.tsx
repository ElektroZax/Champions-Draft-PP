import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { adminDb } from '@/lib/supabase-admin';
import ExportButton from './export-button';
import SellPokemonForm from './sell-pokemon-form';

export const dynamic = 'force-dynamic';

export default async function Roster() {
  const user = await getSession();
  if (!user) redirect('/login');
  if (user.mustChangePassword) redirect('/account/password');
  const { data: rows, error } = await adminDb.from('rosters')
    .select('id,purchase_price,held_item_id,pokemon_pool(species_name,showdown_id,assigned_power,tier,type_one,type_two),held_items(canonical_name)')
    .eq('player_id', user.id).order('acquired_at');
  if (error) throw new Error('Could not load your roster.');
  const team = (rows || []).map((row: any) => `${row.pokemon_pool.species_name}${row.held_items?.canonical_name ? ' @ ' + row.held_items.canonical_name : ''}`).join('\n\n');

  return <main className="min-h-screen grid-bg"><div className="mx-auto max-w-5xl px-6 py-10">
    <a href="/dashboard" className="text-sm text-cyan">← Dashboard</a>
    <div className="mt-5 flex flex-wrap items-end justify-between gap-4"><div><div className="eyebrow">PLAYER ROSTER</div><h1 className="mt-2 text-3xl font-black">My Pokémon</h1><p className="muted mt-1">{rows?.length ?? 0} / 6 roster slots used</p></div>
      <div className="flex flex-wrap gap-2"><a className="btn btn-ghost" href="/players">View all players</a><a className="btn btn-ghost" href="https://play.pokemonshowdown.com/teambuilder" target="_blank" rel="noreferrer">Open Showdown ↗</a><ExportButton text={team}/></div>
    </div>
    <div className="mt-7 grid gap-3 sm:grid-cols-2">{(rows || []).map((row: any, index: number) => {
      const refund = Math.floor(Number(row.purchase_price) * 0.5);
      return <article className="panel p-5" key={row.id}>
        <div className="flex items-center justify-between"><span className="eyebrow">SLOT {String(index + 1).padStart(2, '0')}</span><span className="text-xs text-cyan">{row.pokemon_pool.tier}</span></div>
        <h2 className="mt-3 text-xl font-bold">{row.pokemon_pool.species_name}</h2>
        <div className="muted mt-1 text-sm">{row.pokemon_pool.type_one}{row.pokemon_pool.type_two ? ' / ' + row.pokemon_pool.type_two : ''}</div>
        <div className="mt-4 flex justify-between border-t border-line pt-3 text-sm"><span>Power <b>{row.pokemon_pool.assigned_power}</b></span><span>Purchase <b>{Number(row.purchase_price).toLocaleString()} CR</b></span></div>
        <div className="muted mt-2 text-xs">Held item: {row.held_items?.canonical_name || 'None'}</div>
        <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-3"><div><div className="eyebrow">SELL VALUE · 50%</div><div className="font-black text-emerald-300">{refund.toLocaleString()} CR</div></div><SellPokemonForm rosterId={row.id} refund={refund}/></div>
      </article>;
    })}
    {(!rows || rows.length === 0) && <div className="panel p-8 text-center sm:col-span-2"><p className="font-bold">Your roster is empty.</p><p className="muted mt-2 text-sm">Win an auction to add your first Pokémon.</p></div>}</div>
    <p className="muted mt-6 text-xs">Selling permanently removes the Pokémon and refunds 50% of its recorded purchase price, rounded down. Held items are not refunded.</p>
    <p className="muted mt-2 text-xs">Poképaste export includes official species names and assigned held items only. Moves, EVs, natures and abilities are intentionally omitted.</p>
  </div></main>;
}
