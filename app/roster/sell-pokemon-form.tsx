'use client';
import { sellPokemonAction } from '@/app/mutations';

export default function SellPokemonForm({ rosterId, refund }: { rosterId: string; refund: number }) {
  return <form action={sellPokemonAction} onSubmit={(event) => {
    if (!window.confirm(`Sell this Pokémon for ${refund.toLocaleString()} credits? This cannot be undone. Its held item will not be refunded.`)) event.preventDefault();
  }}>
    <input type="hidden" name="rosterId" value={rosterId}/>
    <button className="btn btn-ghost !border-red-400/30 !text-red-300" type="submit">Sell for 50%</button>
  </form>;
}
