'use client';

const links = [
  ['Home', '/dashboard'], ['Auction', '/auction'], ['My roster', '/roster'],
  ['Players', '/players'], ['Quests', '/quests'], ['Rankings', '/leaderboard'],
];
export default function AppQuickNav({ isAdmin }: { isAdmin: boolean }) {
  return <nav aria-label="Main navigation" className="fixed bottom-4 left-4 z-[90] flex max-w-[calc(100vw-13rem)] items-center gap-1 overflow-x-auto rounded-xl border border-line bg-[#0b1422]/95 p-1.5 shadow-xl shadow-black/40 backdrop-blur">
    {links.map(([label, href]) => <a key={href} href={href} className="shrink-0 rounded-lg px-3 py-2 text-xs font-bold text-slate-200 transition hover:bg-cyan/10 hover:text-cyan">{label}</a>)}
    {isAdmin && <a href="/admin" className="shrink-0 rounded-lg border border-cyan/20 bg-cyan/10 px-3 py-2 text-xs font-bold text-cyan">Admin</a>}
  </nav>;
}
