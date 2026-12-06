import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import LiveQuestBoard from './live-quest-board';

export const dynamic = 'force-dynamic';

export default async function Quests() {
  const user = await getSession();
  if (!user) redirect('/login');
  if (user.mustChangePassword) redirect('/account/password');
  return <main className="min-h-screen grid-bg"><div className="mx-auto max-w-5xl px-6 py-10">
    <a href="/dashboard" className="text-sm text-cyan">← Dashboard</a>
    <div className="eyebrow mt-6">LIVE ROUND TRACKER</div>
    <h1 className="mt-2 text-3xl font-black">Quest board</h1>
    <p className="muted mt-2">Your score and rank are recalculated from every approved player’s current roster. Changes appear automatically.</p>
    <LiveQuestBoard initial={{ currentRound: 1, quests: [], evaluatedAt: new Date().toISOString() }} />
  </div></main>;
}
