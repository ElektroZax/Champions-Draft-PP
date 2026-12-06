'use client';
import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';

type ChatMessage = { id: string; username_snapshot: string; message: string; message_type: 'player'|'system'|'admin'; created_at: string };
export default function ChatRoom({ username, role, compact = false }: { username: string; role: string; compact?: boolean }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState('');
  const [paused, setPaused] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const bottom = useRef<HTMLDivElement>(null);
  const load = useCallback(async () => {
    try {
      const response = await fetch('/api/chat', { cache: 'no-store' });
      if (!response.ok) throw new Error('Chat could not be loaded.');
      const data = await response.json();
      setMessages(data.messages || []); setPaused(!!data.paused);
    } catch (e) { setError(e instanceof Error ? e.message : 'Chat unavailable.'); }
  }, []);
  useEffect(() => {
    void load();
    // Authenticated server polling keeps chat private to approved app sessions.
    const timer = window.setInterval(() => { if (document.visibilityState === 'visible') void load(); }, 1500);
    return () => window.clearInterval(timer);
  }, [load]);
  useEffect(() => { bottom.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages.length]);
  async function submit(e: FormEvent) {
    e.preventDefault(); const message = text.trim(); if (!message || busy) return;
    setBusy(true); setError('');
    try {
      const response = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Message could not be sent.');
      setText(''); if (data.message) setMessages(current => [...current.filter(item => item.id !== data.message.id), data.message].slice(-100));
    } catch (e) { setError(e instanceof Error ? e.message : 'Message could not be sent.'); }
    finally { setBusy(false); }
  }
  return <div className={`panel ${compact ? 'm-0 rounded-none border-0' : 'mt-6'} overflow-hidden`}><div className="flex items-center justify-between border-b border-line px-5 py-4"><div><div className="font-bold">Event chat</div><p className="muted text-xs">Signed in as {username}</p></div><span className={`rounded-full px-3 py-1 text-xs font-bold ${paused ? 'bg-amber-400/10 text-amber-300' : 'bg-emerald-400/10 text-emerald-300'}`}>{paused ? 'PAUSED' : 'LIVE'}</span></div>
    <div className={`${compact ? 'h-[calc(100vh-178px)] min-h-[260px]' : 'h-[min(60vh,620px)]'} space-y-3 overflow-y-auto p-5`}>{messages.map(m => <div key={m.id} className={`max-w-[90%] ${m.message_type === 'system' ? 'mx-auto text-center' : ''}`}><div className={`rounded-xl px-4 py-3 ${m.message_type === 'system' ? 'inline-block border border-line bg-[#0b1422] text-xs text-slate-400' : m.message_type === 'admin' ? 'border border-cyan/20 bg-cyan/5' : 'border border-line bg-[#0b1422]'}`}>
      {m.message_type !== 'system' && <div className={`mb-1 text-xs font-bold ${m.message_type === 'admin' ? 'text-cyan' : 'text-slate-300'}`}>{m.username_snapshot}{m.message_type === 'admin' ? ' · ADMIN' : ''}</div>}
      <p className="whitespace-pre-wrap break-words text-sm leading-6">{m.message}</p>
      {m.message_type !== 'system' && <div className="muted mt-1 text-[10px]">{new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>}
    </div></div>)}{messages.length === 0 && <p className="muted py-16 text-center text-sm">No messages yet. Start the conversation.</p>}<div ref={bottom}/></div>
    <form onSubmit={submit} className="border-t border-line p-4"><div className="flex gap-2"><input className="field min-w-0 flex-1" value={text} onChange={e => setText(e.target.value)} maxLength={500} placeholder={paused && role !== 'admin' ? 'Chat is paused' : 'Write a message…'} disabled={paused && role !== 'admin'}/><button className="btn btn-primary" disabled={busy || !text.trim() || (paused && role !== 'admin')}>{busy ? 'Sending…' : 'Send'}</button></div><div className="mt-2 flex justify-between"><span className="muted text-xs">500 characters maximum · Please keep chat respectful.</span><span className="muted text-xs">{text.length}/500</span></div>{error && <p role="alert" className="mt-2 text-sm text-rose-300">{error}</p>}</form>
  </div>;
}
