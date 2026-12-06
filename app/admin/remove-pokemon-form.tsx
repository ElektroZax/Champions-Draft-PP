'use client';
import { adminRemovePokemon } from './actions';

export default function RemovePokemonForm({ rosterId, species, username }: { rosterId: string; species: string; username: string }) {
  return <form action={adminRemovePokemon} onSubmit={(event) => {
    if (!window.confirm(`Delete ${species} from ${username}'s roster? This will not refund credits.`)) event.preventDefault();
  }}>
    <input type="hidden" name="rosterId" value={rosterId}/>
    <button className="btn btn-ghost !border-red-400/30 !py-1.5 !text-xs !text-red-300">Delete</button>
  </form>;
}
