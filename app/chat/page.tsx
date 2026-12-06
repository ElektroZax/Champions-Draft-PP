import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
export const dynamic = 'force-dynamic';
export default async function ChatPage() {
  const user = await getSession();
  if (!user) redirect('/login');
  if (user.mustChangePassword) redirect('/account/password');
  return <main className="min-h-screen grid-bg"><div className="mx-auto max-w-4xl px-6 py-12"><a href="/dashboard" className="text-sm text-cyan">← Dashboard</a><div className="panel mt-6 p-8"><div className="eyebrow">COBBLEASIA COMMUNITY</div><h1 className="mt-2 text-3xl font-black">Live chat is always available</h1><p className="muted mt-3 max-w-2xl leading-7">The event chat stays open in the floating panel while you move between the auction, rosters, players, quests and leaderboard. Send messages there without leaving the page you are working on.</p><p className="mt-5 text-sm font-bold text-cyan">Look at the bottom-right corner for the live chat panel.</p></div></div></main>;
}
