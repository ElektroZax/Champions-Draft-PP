'use client';

const links = [
  ['⌂', 'Dashboard', '/dashboard'], ['⚔', 'Auction arena', '/auction'], ['◈', 'My roster', '/roster'],
  ['♟', 'All players', '/players'], ['✦', 'Quest board', '/quests'], ['▤', 'Rankings', '/leaderboard'],
];

export default function AppQuickNav({ isAdmin }: { isAdmin: boolean }) {
  return <aside className="app-nav-sidebar">
    <a href="/dashboard" className="app-brand"><span className="app-brand-mark">CA</span><span><b>COBBLEASIA</b><small>CHAMPION’S DRAFT</small></span></a>
    <div className="app-nav-label">EVENT MENU</div>
    <nav aria-label="Main navigation" className="app-nav-links">
      {links.map(([icon, label, href]) => <a key={href} href={href}><span className="app-nav-icon">{icon}</span><span>{label}</span></a>)}
      {isAdmin && <><div className="app-nav-label app-nav-admin-label">MANAGEMENT</div><a className="app-admin-link" href="/admin"><span className="app-nav-icon">⚙</span><span>Admin control</span></a></>}
    </nav>
    <div className="app-nav-footer"><span className="app-status-dot"/> EVENT CONNECTION ACTIVE</div>
  </aside>;
}
