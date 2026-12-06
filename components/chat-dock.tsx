'use client';

import { useState } from 'react';
import ChatRoom from '@/app/chat/chat-room';

export default function ChatDock({ username, role }: { username: string; role: string }) {
  const [open, setOpen] = useState(true);
  return <aside className={`app-chat-sidebar ${open ? '' : 'is-collapsed'}`}>
    <div className="app-chat-heading">
      {open && <div><div className="font-bold">LIVE EVENT CHAT</div><div className="muted text-[11px]">Players · Admin · System</div></div>}
      <button type="button" className="app-chat-toggle" onClick={() => setOpen(value => !value)} aria-label={open ? 'Collapse chat sidebar' : 'Open chat sidebar'}>{open ? '›' : '‹'}</button>
    </div>
    {open ? <div className="app-chat-content"><ChatRoom username={username} role={role} compact/></div> : <button type="button" className="app-chat-collapsed-button" onClick={() => setOpen(true)}><span>CHAT</span><span className="app-chat-vertical-label">LIVE MESSAGES</span></button>}
  </aside>;
}
