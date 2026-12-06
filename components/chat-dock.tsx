'use client';

import { useState } from 'react';
import ChatRoom from '@/app/chat/chat-room';

export default function ChatDock({ username, role }: { username: string; role: string }) {
  const [open, setOpen] = useState(true);
  return <div className="fixed bottom-4 right-4 z-[100] flex flex-col items-end gap-3">
    {open && <section className="w-[min(390px,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-cyan/30 bg-[#080e1b] shadow-2xl shadow-black/50">
      <div className="flex items-center justify-between border-b border-line bg-[#101a2b] px-4 py-3">
        <div><div className="font-bold">Draft chat</div><div className="muted text-[11px]">Always here while you navigate</div></div>
        <button type="button" className="btn btn-ghost !px-3 !py-1.5 text-xs" onClick={() => setOpen(false)}>Minimize</button>
      </div>
      <div className="max-h-[72vh] overflow-y-auto">
        <ChatRoom username={username} role={role} compact/>
      </div>
    </section>}
    <button type="button" onClick={() => setOpen(v => !v)} className="flex items-center gap-2 rounded-full border border-cyan/40 bg-cyan px-5 py-3 font-extrabold text-[#06111f] shadow-xl shadow-black/40 hover:brightness-110">
      <span aria-hidden="true">{open ? '×' : '▤'}</span>{open ? 'Close chat' : 'Live chat'}
    </button>
  </div>;
}
