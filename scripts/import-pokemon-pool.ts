import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';

// Data is read from Pokémon Showdown's Gen 9 Pokédex via its supported Node API.
// Power = the sum of the six official base stats. Equal BSTs always share a tier.
const { Dex } = require('pokemon-showdown');

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error('Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY');
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

type Entry = {
  species_name: string; showdown_id: string; type_one: string; type_two: string | null;
  evolution_family: string; base_hp: number; base_attack: number; base_defense: number;
  base_sp_attack: number; base_sp_defense: number; base_speed: number;
  designated_ability: string; assigned_power: number; tier: 'LOW'|'LOW/MED'|'MED'|'MED/HIGH'|'HIGH';
  hint_one: string; hint_two: string; hint: string; hint_approved: boolean;
  revealed_type: string; legal_gen9_ag: boolean; is_final_evolution: boolean;
};
const tierNames: Entry['tier'][] = ['LOW', 'LOW/MED', 'MED', 'MED/HIGH', 'HIGH'];

function familyRoot(species: any, dex: any): string {
  let current = species;
  const seen = new Set<string>();
  while (current.prevo && !seen.has(current.id)) {
    seen.add(current.id);
    const previous = dex.species.get(current.prevo);
    if (!previous?.exists || previous.id === current.id) break;
    current = previous;
  }
  return current.baseSpecies || current.name;
}

function makeHint(stats: Record<string, number>, ability: string): [string, string] {
  const statNames: Record<string, string> = {
    hp: 'HP', atk: 'Attack', def: 'Defense', spa: 'Special Attack', spd: 'Special Defense', spe: 'Speed',
  };
  const ranked = Object.entries(stats).sort((a, b) => b[1] - a[1]);
  const [best, bestValue] = ranked[0];
  const [second, secondValue] = ranked[1];
  return [
    `Its highest base stat is ${statNames[best]} (${bestValue}); its next-highest is ${statNames[second]} (${secondValue}).`,
    `Its designated ability is ${ability}.`,
  ];
}

async function main() {
  const dex = Dex.mod('gen9');
  dex.species.all(); // ensure the Gen 9 data tables are loaded
  const candidates = dex.species.all().filter((s: any) =>
    s.exists && s.gen <= 9 && s.isNonstandard == null && !s.battleOnly &&
    !s.isMega && !s.isPrimal && !s.isGigantamax &&
    Array.isArray(s.evos) && s.evos.length === 0 &&
    Array.isArray(s.types) && s.types.length >= 1 &&
    s.baseStats && ['hp','atk','def','spa','spd','spe'].every(k => Number.isInteger(s.baseStats[k])) &&
    s.abilities && Object.keys(s.abilities).length > 0
  );

  const raw = candidates.map((s: any) => {
    const stats = s.baseStats;
    const power = stats.hp + stats.atk + stats.def + stats.spa + stats.spd + stats.spe;
    const ability = s.abilities['0'] || s.abilities['1'] || s.abilities['H'] || Object.values(s.abilities)[0];
    const [hintOne, hintTwo] = makeHint(stats, String(ability));
    return {
      species: s,
      power,
      ability: String(ability),
      hintOne,
      hintTwo,
    };
  }).sort((a: any, b: any) => a.power - b.power || a.species.name.localeCompare(b.species.name));

  if (raw.length < 100) throw new Error(`Unexpectedly small Gen 9 AG candidate pool: ${raw.length}`);
  const uniquePowers = [...new Set(raw.map((r: any) => r.power))] as number[];
  const tierForPower = new Map<number, Entry['tier']>();
  uniquePowers.forEach((power, index) => {
    const bucket = Math.min(4, Math.floor(((index + 0.5) / uniquePowers.length) * 5));
    tierForPower.set(power, tierNames[bucket]);
  });

  const entries: Entry[] = raw.map((r: any) => {
    const s = r.species;
    const stats = s.baseStats;
    const typeOne = s.types[0];
    const typeTwo = s.types[1] || null;
    return {
      species_name: s.name,
      showdown_id: s.id,
      type_one: typeOne,
      type_two: typeTwo,
      evolution_family: familyRoot(s, dex),
      base_hp: stats.hp,
      base_attack: stats.atk,
      base_defense: stats.def,
      base_sp_attack: stats.spa,
      base_sp_defense: stats.spd,
      base_speed: stats.spe,
      designated_ability: r.ability,
      assigned_power: r.power,
      tier: tierForPower.get(r.power)!,
      hint_one: r.hintOne,
      hint_two: r.hintTwo,
      hint: `${r.hintOne} ${r.hintTwo}`,
      hint_approved: true,
      revealed_type: typeOne,
      legal_gen9_ag: true,
      is_final_evolution: true,
    };
  });

  const counts = Object.fromEntries(tierNames.map(t => [t, entries.filter(e => e.tier === t).length]));
  console.log(`Prepared ${entries.length} Gen 9 final-evolution and single-stage Pokémon/forms from Pokémon Showdown.`);
  console.log('Power formula: six base stats summed. Tier distribution:', counts);
  console.log('Examples:', entries.slice(0, 3).map(e => `${e.species_name} ${e.assigned_power} ${e.tier}`));

  if (!process.argv.includes('--apply')) {
    console.log('\nDRY RUN ONLY. Review the candidate count and run with --apply to upsert the pool.');
    return;
  }

  // Safe to run even after auctions have started. Upserts intentionally omit
  // auctioned and removed_from_pool so existing history/ownership flags survive.
  for (let i = 0; i < entries.length; i += 100) {
    const chunk = entries.slice(i, i + 100);
    const { error } = await db.from('pokemon_pool').upsert(chunk, { onConflict: 'showdown_id' });
    if (error) throw new Error(`Import failed at batch ${Math.floor(i / 100) + 1}: ${error.message}`);
    console.log(`Imported ${Math.min(i + chunk.length, entries.length)} / ${entries.length}`);
  }

  // Retire all pre-existing catalogue rows that are not in the final-stage set.
  const finalIds = new Set(entries.map((entry) => entry.showdown_id));
  const { data: catalogue, error: catalogueError } = await db.from('pokemon_pool').select('id,showdown_id');
  if (catalogueError) throw new Error(`Could not verify imported catalogue: ${catalogueError.message}`);
  const retiredIds = (catalogue || []).filter((row: { id: string; showdown_id: string }) => !finalIds.has(row.showdown_id)).map((row: { id: string }) => row.id);
  for (let i = 0; i < retiredIds.length; i += 100) {
    const { error } = await db.from('pokemon_pool')
      .update({ legal_gen9_ag: false, is_final_evolution: false, removed_from_pool: true, updated_at: new Date().toISOString() })
      .in('id', retiredIds.slice(i, i + 100));
    if (error) throw new Error(`Could not retire non-final Pokémon: ${error.message}`);
  }
  console.log(`\nDone. ${entries.length} final-evolution/single-stage entries are enabled; ${retiredIds.length} non-final entries are retired. Auction history and roster ownership were preserved.`);
}

main().catch(error => { console.error(error); process.exit(1); });
