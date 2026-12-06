import './globals.css';
import type { Metadata } from 'next';
import { getSession } from '@/lib/auth';
import ChatDock from '@/components/chat-dock';
import AppQuickNav from '@/components/app-quick-nav';
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: "Champion's Draft | CobbleAsia", description: 'CobbleAsia competitive Pokémon auction platform' };
export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getSession();
  return <html lang="en"><body>{children}{user && !user.mustChangePassword && <><AppQuickNav isAdmin={user.role === 'admin'}/><ChatDock username={user.username} role={user.role}/></>}</body></html>;
}
