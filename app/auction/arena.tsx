'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { createBrowserDb } from '@/lib/supabase-browser';

type Auction = {
 id:string; auction_number:number; round_number:number; status:string; current_bid:number;
 highest_bidder_username:string|null; closes_at:string|null; power_tier:string; revealed_type:string;
 hint:string; hint_one:string; hint_two:string; revealed_species:string|null; revealed_power:number|null; revealed_type_one:string|null;
 revealed_type_two:string|null; revealed_showdown_id:string|null;
};
export default function AuctionArena({initialAuction,credits,rosterCount,username}:{initialAuction:Auction|null;credits:number;rosterCount:number;username:string}) {
 const [auction,setAuction]=useState<Auction|null>(initialAuction);
 const [balance,setBalance]=useState(credits);
 const [rosterSize,setRosterSize]=useState(rosterCount);
 const [amount,setAmount]=useState('100');
 const [seconds,setSeconds]=useState<number|null>(null);
 const [busy,setBusy]=useState(false);
 const [notice,setNotice]=useState('');
 const refresh=useCallback(async()=>{const r=await fetch('/api/auction/state',{cache:'no-store'});if(r.ok){const j=await r.json();setAuction(j.auction);if(typeof j.credits==='number')setBalance(j.credits);if(typeof j.rosterCount==='number')setRosterSize(j.rosterCount)}},[]);
 useEffect(()=>{
   const db = createBrowserDb();
   const channel = db.channel('auction-live-updates')
     .on('postgres_changes', { event: '*', schema: 'public', table: 'auction_live_events' }, (payload) => {
       const row = payload.new as { auction_id?: string; status?: string; current_bid?: number; highest_bidder_username?: string | null; closes_at?: string | null };
       if (!row?.auction_id) return;
       if (auction?.id !== row.auction_id) { void refresh(); return; }
       setAuction(current => current ? { ...current, status: row.status ?? current.status, current_bid: row.current_bid ?? current.current_bid,
         highest_bidder_username: row.highest_bidder_username ?? null, closes_at: row.closes_at ?? null } : current);
       if (row.status === 'settled' || row.status === 'skipped') void refresh();
     }).subscribe();
   const safetyRefresh = window.setInterval(()=>{void refresh()},10000);
   return ()=>{window.clearInterval(safetyRefresh);void db.removeChannel(channel)};
 },[refresh,auction?.id]);
 useEffect(()=>{
   const tick=()=>setSeconds(auction?.closes_at?Math.max(0,Math.ceil((new Date(auction.closes_at).getTime()-Date.now())/1000)):null);
   tick();const t=window.setInterval(tick,500);return ()=>window.clearInterval(t);
 },[auction?.closes_at]);
 const phase=useMemo(()=>seconds===null?'Waiting for first bid':seconds>7?'3-second inactivity window':'7-second closing countdown',[seconds]);
 async function bid(value:number){
   setNotice('');
   if(!Number.isInteger(value)||value<100||value%100!==0){setNotice('Bids must be multiples of 100 credits.');return}
   setBusy(true);
   try{const r=await fetch('/api/auction/bid',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({amount:value})});const j=await r.json();if(!r.ok)throw new Error(j.error||'Bid rejected');setNotice('Bid accepted — live auction updated.');await refresh()}
   catch(e){setNotice(e instanceof Error?e.message:'Bid failed')}
   finally{setBusy(false)}
 }
 const active=auction?.status==='active';
 return <main className="min-h-screen grid-bg"><header className="border-b border-line px-6 py-5"><div className="mx-auto flex max-w-5xl items-center justify-between"><a href="/dashboard" className="font-black">COBBLE<span className="text-cyan">ASIA</span></a><span className="text-sm muted">{username} · {balance.toLocaleString()} credits</span></div></header>
 <div className="mx-auto max-w-5xl px-6 py-10"><a href="/dashboard" className="text-sm text-cyan">← Dashboard</a><div className="mt-7 flex flex-wrap items-end justify-between gap-4"><div><div className="eyebrow text-cyan">LIVE EVENT · ROUND {auction?.round_number??1}</div><h1 className="mt-2 text-4xl font-black">Auction Arena</h1></div><div className="panel px-5 py-3 text-right"><div className="eyebrow">ROSTER CAPACITY</div><div className="text-xl font-black">{rosterSize} / 6</div></div></div>
 {auction?<section className="panel mt-7 p-6 sm:p-9"><div className="flex flex-wrap items-center justify-between gap-3"><div className="eyebrow">AUCTION #{auction.auction_number} / 60</div><span className={'rounded-md px-3 py-1.5 text-xs font-bold '+(active?'bg-emerald-400/10 text-emerald-300':'bg-slate-700/40 text-slate-300')}>{auction.status.toUpperCase()}</span></div>
 {active||auction.status==='paused'?<><div className="mt-8 grid gap-6 md:grid-cols-[1fr_.8fr]"><div><div className="eyebrow">POWER TIER</div><div className="mt-2 text-3xl font-black text-cyan">{auction.power_tier}</div><div className="eyebrow mt-7">REVEALED TYPE</div><div className="mt-2 text-2xl font-bold">{auction.revealed_type}</div><div className="eyebrow mt-7">HINT 1</div><p className="mt-2 max-w-xl text-base leading-7">{auction.hint_one || auction.hint}</p><div className="eyebrow mt-5">HINT 2</div><p className="mt-2 max-w-xl text-base leading-7">{auction.hint_two || "A second clue will appear here."}</p></div><div className="rounded-xl border border-line bg-[#091321] p-6"><div className="eyebrow">CURRENT HIGHEST BID</div><div className="mt-2 text-4xl font-black tabular-nums">{auction.current_bid.toLocaleString()} <span className="text-sm text-cyan">CR</span></div><div className="muted mt-2 text-sm">Highest bidder: {auction.highest_bidder_username??'No bids yet'}</div><div className="mt-7 border-t border-line pt-5"><div className="eyebrow">AUCTION TIMER</div><div className="mt-2 text-5xl font-black tabular-nums">{seconds===null?'—':`00:${String(seconds).padStart(2,'0')}`}</div><div className="muted mt-2 text-xs">{phase}</div></div></div></div>
 {active?<div className="mt-7 border-t border-line pt-6"><div className="flex flex-wrap gap-3"><button className="btn btn-primary" disabled={busy||rosterSize>=6||balance<auction.current_bid+100} onClick={()=>void bid(auction.current_bid+100)}>Bid +100</button><div className="flex gap-2"><input aria-label="Custom bid" className="field w-36" type="number" min={100} step={100} value={amount} onChange={e=>setAmount(e.target.value)}/><button className="btn btn-ghost" disabled={busy||rosterSize>=6} onClick={()=>void bid(Number(amount))}>Custom bid</button></div></div><p className="muted mt-3 text-xs">Bids are validated and recorded by the server. You cannot bid above your available credits or bid against yourself.</p></div>:<p className="mt-6 text-amber-300">Bidding is paused by the administrator.</p>}</>:<div className="mt-8"><div className="eyebrow">RESULT</div><h2 className="mt-2 text-3xl font-black">{auction.revealed_species??'Auction result pending'}</h2><p className="muted mt-2">{auction.revealed_type_one}{auction.revealed_type_two?` / ${auction.revealed_type_two}`:''} · {auction.revealed_power??'—'} power</p><p className="mt-4 text-sm">Final bid: {auction.current_bid.toLocaleString()} credits · {auction.highest_bidder_username??'Unsold'}</p></div>}
 </section>:<section className="panel mt-7 p-10 text-center"><h2 className="text-2xl font-bold">No auction has started</h2><p className="muted mt-2">The event administrator will start the next auction.</p></section>}
 {notice&&<p role="status" className="mt-4 rounded-lg border border-line bg-[#0c1728] p-3 text-sm">{notice}</p>}<div className="mt-4 flex flex-wrap justify-between gap-3 text-sm muted"><span>Available credits: {balance.toLocaleString()}</span><span>Maximum roster: six Pokémon</span></div></div></main>
}
