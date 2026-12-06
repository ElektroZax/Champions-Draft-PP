import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { adminDb } from '@/lib/supabase-admin';
import { startNextAuction, sendAnnouncement, moderateMessage, approvePlayer, adminAddPokemon } from './actions';
import ForceStopForm from './force-stop-form';
import RemovePokemonForm from './remove-pokemon-form';

export const dynamic = 'force-dynamic';

export default async function Admin() {
  const user = await getSession();
  if (!user) redirect('/login');
  if (user.role !== 'admin') redirect('/dashboard');

  const [
    { count: total }, { count: pending }, { data: pendingPlayers }, { data: auction },
    { count: completed }, { count: remaining }, { data: players }, { data: messages },
    { data: approvedPlayers }, { data: availablePokemon }, { data: rosterEntries },
  ] = await Promise.all([
    adminDb.from('players').select('*', { count: 'exact', head: true }).eq('role', 'player'),
    adminDb.from('players').select('*', { count: 'exact', head: true }).eq('status', 'pending'),
    adminDb.from('players').select('id,username,created_at').eq('status', 'pending').order('created_at').limit(30),
    adminDb.from('auctions').select('id,auction_number,status,current_bid').in('status', ['active', 'paused']).maybeSingle(),
    adminDb.from('auctions').select('*', { count: 'exact', head: true }).in('status', ['settled', 'skipped']),
    adminDb.from('pokemon_pool').select('*', { count: 'exact', head: true }).eq('legal_gen9_ag', true).eq('is_final_evolution', true).eq('auctioned', false).eq('removed_from_pool', false),
    adminDb.from('players').select('id,username,status,credits').eq('role', 'player').order('created_at', { ascending: false }).limit(30),
    adminDb.from('chat_messages').select('id,username_snapshot,message,created_at').is('deleted_at', null).order('created_at', { ascending: false }).limit(10),
    adminDb.from('players').select('id,username').eq('role', 'player').eq('status', 'approved').order('username'),
    adminDb.from('pokemon_pool').select('id,species_name,assigned_power,tier').eq('legal_gen9_ag', true).eq('is_final_evolution', true).eq('auctioned', false).eq('removed_from_pool', false).order('species_name').limit(1000),
    adminDb.from('rosters').select('id,player_id,purchase_price,pokemon_pool!inner(species_name),players!inner(username)').order('acquired_at', { ascending: false }).limit(500),
  ]);

  return <main className="min-h-screen grid-bg">
    <header className="border-b border-line px-6 py-5"><div className="mx-auto flex max-w-7xl items-center justify-between"><div><div className="font-black">COBBLE<span className="text-cyan">ASIA</span></div><div className="eyebrow">ADMINISTRATION / EVENT CONTROL</div></div><div className="flex gap-2"><a href="/players" className="btn btn-ghost">Players ↗</a><a href="/chat" className="btn btn-ghost">Chat ↗</a><a href="/dashboard" className="btn btn-ghost">Player portal ↗</a></div></div></header>
    <div className="mx-auto max-w-7xl px-6 py-8">
      <div className="eyebrow text-cyan">OPERATIONS</div><h1 className="mt-2 text-3xl font-black">Admin control room</h1>
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">{[['Players', total ?? 0], ['Pending', pending ?? 0], ['Active auction', auction?.auction_number ?? '—'], ['Completed', completed ?? 0], ['Final pool remaining', remaining ?? 0]].map(([label, value]) => <div className="panel p-4" key={String(label)}><div className="eyebrow">{label}</div><div className="mt-2 text-2xl font-black">{value}</div></div>)}</div>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <section className="panel p-6"><div className="eyebrow">AUCTION CONTROL</div><h2 className="mt-2 text-xl font-bold">{auction ? `Auction #${auction.auction_number} · ${auction.status}` : 'No active auction'}</h2><p className="muted mt-2 text-sm">The next Pokémon is selected only from verified final evolutions and single-stage species.</p><div className="mt-5 flex flex-wrap gap-3"><form action={startNextAuction}><button className="btn btn-primary" disabled={!!auction}>Start next auction</button></form>{auction && <ForceStopForm auctionId={auction.id} auctionNumber={auction.auction_number}/>}</div><div className="muted mt-3 text-xs">Completed includes settled and skipped auctions.</div></section>
        <section className="panel p-6"><div className="eyebrow">SYSTEM ANNOUNCEMENT</div><form action={sendAnnouncement} className="mt-3 space-y-3"><textarea name="message" className="field min-h-24" maxLength={500} placeholder="Send an announcement to all players..." required/><button className="btn btn-primary">Publish announcement</button></form></section>
      </div>

      <section className="panel mt-6 p-6"><div className="eyebrow">PENDING APPROVALS</div><div className="mt-4 space-y-3">{(pendingPlayers || []).map(player => <div key={player.id} className="flex items-center justify-between border-b border-line/60 pb-3"><span className="font-semibold">{player.username}</span><form action={approvePlayer}><input type="hidden" name="playerId" value={player.id}/><button className="btn btn-primary !py-2 text-xs">Approve · 6,000 credits</button></form></div>)}{(!pendingPlayers || pendingPlayers.length === 0) && <p className="muted text-sm">No pending registrations.</p>}</div></section>

      <section className="panel mt-6 p-6"><div className="eyebrow">PLAYER MANAGEMENT · LATEST 30</div><div className="mt-4 overflow-x-auto"><table className="w-full text-left text-sm"><thead className="muted border-b border-line"><tr><th className="py-3">Username</th><th>Status</th><th>Credits</th></tr></thead><tbody>{(players || []).map(player => <tr key={player.id} className="border-b border-line/60"><td className="py-3 font-semibold">{player.username}</td><td>{player.status}</td><td>{player.credits.toLocaleString()}</td></tr>)}</tbody></table></div></section>

      <section className="panel mt-6 p-6"><div className="eyebrow">ADMIN ROSTER TOOLS</div><h2 className="mt-2 text-xl font-bold">Add a Pokémon to any player</h2><p className="muted mt-2 text-sm">Choose an approved player and an available final-evolution Pokémon. Admin-added Pokémon are free (recorded purchase price: 0 CR) and use one of the player’s six roster slots.</p>
        <form action={adminAddPokemon} className="mt-4 grid gap-3 sm:grid-cols-[1fr_1.4fr_auto]"><select className="field" name="playerId" required defaultValue=""><option value="" disabled>Select player</option>{(approvedPlayers || []).map(player => <option key={player.id} value={player.id}>{player.username}</option>)}</select><select className="field" name="pokemonId" required defaultValue=""><option value="" disabled>Select final-evolution Pokémon</option>{(availablePokemon || []).map(pokemon => <option key={pokemon.id} value={pokemon.id}>{pokemon.species_name} · {pokemon.tier} · {pokemon.assigned_power} PWR</option>)}</select><button className="btn btn-primary" disabled={!approvedPlayers?.length || !availablePokemon?.length}>Add Pokémon</button></form>
        <p className="muted mt-2 text-xs">Available final-pool entries: {availablePokemon?.length ?? 0}.</p>
        <div className="mt-7 border-t border-line pt-5"><div className="eyebrow">DELETE POKÉMON FROM ANY PLAYER’S ROSTER</div><p className="muted mt-2 text-sm">Removal does not refund credits. The Pokémon is retired from the pool and the action is recorded in the admin audit log.</p><div className="mt-3 space-y-2">{(rosterEntries || []).map((entry: any) => { const pokemon = Array.isArray(entry.pokemon_pool) ? entry.pokemon_pool[0] : entry.pokemon_pool; const player = Array.isArray(entry.players) ? entry.players[0] : entry.players; return <div key={entry.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-line/60 py-2"><div><span className="font-semibold">{pokemon?.species_name ?? 'Pokémon'}</span><span className="muted ml-2 text-xs">{player?.username ?? 'Player'} · paid {Number(entry.purchase_price).toLocaleString()} CR</span></div><RemovePokemonForm rosterId={entry.id} species={pokemon?.species_name ?? 'Pokémon'} username={player?.username ?? 'this player'}/></div>; })}{(!rosterEntries || rosterEntries.length === 0) && <p className="muted text-sm">No roster Pokémon to manage.</p>}</div></div>
      </section>

      <section className="panel mt-6 p-6"><div className="eyebrow">RECENT CHAT · MODERATION</div><div className="mt-4 space-y-3">{(messages || []).map(message => <div key={message.id} className="flex items-start justify-between gap-4 border-b border-line/60 pb-3"><div><div className="text-xs font-bold text-cyan">{message.username_snapshot}</div><p className="mt-1 text-sm">{message.message}</p></div><form action={moderateMessage}><input type="hidden" name="messageId" value={message.id}/><button className="btn btn-ghost !px-3 !py-1.5 text-xs">Remove</button></form></div>)}</div></section>
    </div>
  </main>;
}
