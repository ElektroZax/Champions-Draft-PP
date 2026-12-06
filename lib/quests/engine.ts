export type QuestPokemon = {
  type_one: string;
  type_two: string | null;
  assigned_power: number;
  tier: 'LOW'|'LOW/MED'|'MED'|'MED/HIGH'|'HIGH';
  evolution_family: string;
  base_speed: number;
  base_attack: number;
  base_sp_attack: number;
  base_defense: number;
  base_sp_defense: number;
  designated_ability: string;
};
export type QuestDefinition = { id:number; name:string; difficulty:'Easy'|'Medium'|'Hard' };
export type QuestScore = { questId:number; playerId:string; score:number; placement:number; reward:number };
const rewards:Record<QuestDefinition['difficulty'],number[]> = {
  Easy:[300,150,75], Medium:[500,250,125], Hard:[700,350,175]
};

function scoreFor(questId:number, roster:QuestPokemon[]):number {
  if (!roster.length) return 0;
  switch(questId) {
    case 1: return new Set(roster.flatMap(p=>[p.type_one,p.type_two].filter(Boolean))).size;
    case 2: return Math.max(0,...Array.from(new Set(roster.flatMap(p=>[p.type_one,p.type_two].filter(Boolean)))).map(t=>roster.filter(p=>p.type_one===t||p.type_two===t).length));
    case 3: return roster.reduce((n,p)=>n+p.assigned_power,0);
    case 4: return roster.filter(p=>p.tier==='HIGH').length;
    case 5: return roster.filter(p=>p.tier==='LOW').length;
    case 6: return Math.max(0,...Array.from(new Set(roster.map(p=>p.evolution_family))).map(f=>roster.filter(p=>p.evolution_family===f).length));
    case 7: return roster.reduce((n,p)=>n+p.base_speed,0);
    case 8: return roster.reduce((n,p)=>n+p.base_attack+p.base_sp_attack,0);
    case 9: return roster.reduce((n,p)=>n+p.base_defense+p.base_sp_defense,0);
    case 10: return Math.max(0,...Array.from(new Set(roster.map(p=>p.designated_ability))).map(a=>roster.filter(p=>p.designated_ability===a).length));
    default: throw new Error('Unknown quest id: '+questId);
  }
}

/** Calculates competition ranking: tied players share placement and subsequent positions are skipped. */
export function evaluateQuestRound(
  definitions:QuestDefinition[],
  rosters:Record<string,QuestPokemon[]>,
  rewardCap=1500
):QuestScore[] {
  const output:QuestScore[]=[];
  const paid:Record<string,number>={};
  for (const quest of [...definitions].sort((a,b)=>a.id-b.id)) {
    const ranked=Object.entries(rosters).map(([playerId,roster])=>({playerId,score:scoreFor(quest.id,roster)}))
      .sort((a,b)=>b.score-a.score || a.playerId.localeCompare(b.playerId));
    let index=0;
    while(index<ranked.length) {
      let end=index+1;
      while(end<ranked.length && ranked[end].score===ranked[index].score) end++;
      const placement=index+1;
      const base=ranked[index].score>0 && placement<=3 ? rewards[quest.difficulty][placement-1] : 0;
      for(let i=index;i<end;i++) {
        const playerId=ranked[i].playerId;
        const remaining=Math.max(0,rewardCap-(paid[playerId]||0));
        const reward=Math.min(base,remaining);
        paid[playerId]=(paid[playerId]||0)+reward;
        output.push({questId:quest.id,playerId,score:ranked[i].score,placement,reward});
      }
      index=end;
    }
  }
  return output;
}
