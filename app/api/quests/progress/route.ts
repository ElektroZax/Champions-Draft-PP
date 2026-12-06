import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { adminDb } from '@/lib/supabase-admin';
import { evaluateQuestRound, type QuestPokemon } from '@/lib/quests/engine';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.mustChangePassword) return NextResponse.json({ error: 'Password change required' }, { status: 403 });

  const [settingsResult, definitionsResult, playersResult, rosterResult] = await Promise.all([
    adminDb.from('event_settings').select('current_round').eq('id', 1).maybeSingle(),
    adminDb.from('quest_definitions').select('id,name,difficulty,description,active_rounds').order('id'),
    adminDb.from('players').select('id,username').eq('role', 'player').eq('status', 'approved'),
    adminDb.from('rosters').select('player_id,pokemon_pool(type_one,type_two,assigned_power,tier,evolution_family,base_speed,base_attack,base_sp_attack,base_defense,base_sp_defense,designated_ability)'),
  ]);

  if (settingsResult.error || definitionsResult.error || playersResult.error || rosterResult.error) {
    return NextResponse.json({ error: 'Unable to validate quest progress' }, { status: 500 });
  }

  const currentRound = settingsResult.data?.current_round ?? 1;
  const players = playersResult.data ?? [];
  const rosters: Record<string, QuestPokemon[]> = Object.fromEntries(players.map((player) => [player.id, []]));
  for (const row of rosterResult.data ?? []) {
    const relation: any = row.pokemon_pool;
    const pokemon = Array.isArray(relation) ? relation[0] : relation;
    if (pokemon && rosters[row.player_id]) rosters[row.player_id].push(pokemon as QuestPokemon);
  }

  const active = (definitionsResult.data ?? []).filter((quest: any) => (quest.active_rounds ?? [1, 2]).includes(currentRound));
  const scores = evaluateQuestRound(active as any, rosters);
  const usernames = new Map(players.map((player) => [player.id, player.username]));
  const quests = active.map((definition: any) => {
    const ranking = scores.filter((score) => score.questId === definition.id)
      .sort((a, b) => b.score - a.score || a.playerId.localeCompare(b.playerId));
    const mine = ranking.find((score) => score.playerId === user.id);
    return {
      id: definition.id,
      name: definition.name,
      difficulty: definition.difficulty,
      description: definition.description,
      score: mine?.score ?? 0,
      placement: mine?.placement ?? null,
      projectedReward: mine?.reward ?? 0,
      topScore: ranking[0]?.score ?? 0,
      participantCount: ranking.length,
      leaders: ranking.slice(0, 3).map((entry) => ({
        username: usernames.get(entry.playerId) ?? 'Player',
        score: entry.score,
        placement: entry.placement,
      })),
    };
  });

  return NextResponse.json({ currentRound, quests, evaluatedAt: new Date().toISOString() }, {
    headers: { 'Cache-Control': 'no-store, max-age=0' },
  });
}
