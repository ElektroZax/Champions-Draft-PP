import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { adminDb } from '@/lib/supabase-admin';
export const dynamic = 'force-dynamic';

export default async function PlayersDirectory() {
  const user = await getSession();
  if (!user) redirect('/login');
  if (user.mustChangePassword) redirect('/account/password');
  const { data, error } = await adminDb.from('public_player_directory')
    .select('player_id,username,credits,roster_size,total_power')
    .order('total_power', { ascending: false }).order('username');
  if (error) throw new Error(`Could not load player directory: ${error.message}`);
  return <main className="min-h-screen grid-bg"><div className="mx-auto max-w-6xl px-6 py-10">
    <a href="/dashboard" className="text-sm text-cyan">← Dashboard</a>
    <div className="mt-6"><div className="eyebrow">PLAYER DIRECTORY</div><h1 className="mt-2 text-3xl font-black">All players</h1><p className="muted mt-2">Approved players, current credits and public Pokémon rosters.</p></div>
    <div className="panel mt-7 overflow-hidden"><div className="overflow-x-auto"><table className="w-full min-w-[620px] text-left text-sm"><thead className="bg-[#142137] text-xs uppercase tracking-wider text-slate-400"><tr><th className="p-4">Player</th><th>Roster</th><th>Power</th><th className="pr-5 text-right">Credits</th></tr></thead><tbody>{(data || []).map((p: any) => <tr key={p.player_id} className="border-t border-line"><td className="p-4"><a className="font-bold text-cyan hover:underline" href={`/players/${p.player_id}`}>{p.username}</a>{p.player_id === user.id && <span className="muted ml-2 text-xs">YOU</span>}</td><td>{p.roster_size} / 6</td><td className="font-semibold">{p.total_power.toLocaleString()}</td><td className="pr-5 text-right font-bold tabular-nums">{p.credits.toLocaleString()} CR</td></tr>)}</tbody></table></div>
      {(!data || data.length === 0) && <p className="p-8 text-center muted">No approved players yet.</p>}
    </div>
    <p className="muted mt-4 text-xs">Held items are private and are never shown on another player's profile.</p>
  </div></main>;
}
