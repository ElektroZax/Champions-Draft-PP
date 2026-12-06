'use client';

import { useState } from 'react';
import { forceStopAuction } from './actions';

export default function ForceStopForm({ auctionId, auctionNumber }: { auctionId: string; auctionNumber: number }) {
  const [busy, setBusy] = useState(false);
  return <form action={async (formData) => { setBusy(true); try { await forceStopAuction(formData); } finally { setBusy(false); } }}>
    <input type="hidden" name="auctionId" value={auctionId} />
    <button className="btn border border-rose-400/40 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20" disabled={busy}
      onClick={(event) => { if (!window.confirm(`Force stop auction #${auctionNumber} now? The current highest bidder will win, or it will be marked unsold.`)) event.preventDefault(); }}>
      {busy ? 'Stopping…' : 'Force stop auction'}
    </button>
  </form>;
}
