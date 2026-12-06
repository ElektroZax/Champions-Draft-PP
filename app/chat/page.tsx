import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import ChatRoom from './chat-room';
export const dynamic = 'force-dynamic';
export default async function ChatPage() {
  const user = await getSession();
  if (!user) redirect('/login');
  if (user.mustChangePassword) redirect('/account/password');
  return <main className="min-h-screen grid-bg"><div className="mx-auto max-w-4xl px-6 py-10"><a href="/dashboard" className="text-sm text-cyan">← Dashboard</a><div className="mt-6"><div className="eyebrow">COBBLEASIA COMMUNITY</div><h1 className="mt-2 text-3xl font-black">Live chat</h1><p className="muted mt-2">Talk with the other players during the draft.</p></div><ChatRoom username={user.username} role={user.role}/></div></main>;
}
