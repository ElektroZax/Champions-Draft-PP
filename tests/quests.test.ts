import { describe, expect, it } from 'vitest';
import { evaluateQuestRound, type QuestPokemon } from '../lib/quests/engine';
const mon=(overrides:Partial<QuestPokemon>={}):QuestPokemon=>({
 type_one:'Fire',type_two:null,assigned_power:500,tier:'MED/HIGH',evolution_family:'test',
 base_speed:80,base_attack:90,base_sp_attack:90,base_defense:80,base_sp_defense:80,designated_ability:'Blaze',...overrides
});
describe('quest engine',()=>{
 it('counts both types for dual-type Pokémon',()=>{
  const r=evaluateQuestRound([{id:1,name:'Diversity',difficulty:'Medium'}],{
   a:[mon({type_one:'Fire',type_two:'Flying'})],b:[mon({type_one:'Water',type_two:'Ground'})]
  });
  expect(r.find(x=>x.playerId==='a')?.score).toBe(2);
 });
 it('uses competition ranking and skips tied places',()=>{
  const r=evaluateQuestRound([{id:3,name:'Powerhouse',difficulty:'Hard'}],{
   a:[mon({assigned_power:600})],b:[mon({assigned_power:600})],c:[mon({assigned_power:500})]
  });
  expect(r.filter(x=>x.placement===1).map(x=>x.reward)).toEqual([700,700]);
  expect(r.find(x=>x.playerId==='c')?.placement).toBe(3);
  expect(r.find(x=>x.playerId==='c')?.reward).toBe(175);
 });
 it('caps each player at 1500 credits per round',()=>{
  const defs=Array.from({length:10},(_,i)=>({id:i+1,name:'q'+i,difficulty:'Hard' as const}));
  const roster=Array.from({length:6},()=>mon({tier:'HIGH'}));
  const r=evaluateQuestRound(defs,{a:roster});
  expect(r.reduce((n,x)=>n+x.reward,0)).toBe(1500);
 });
 it('LOW/MED does not count for underdog',()=>{
  const r=evaluateQuestRound([{id:5,name:'Underdog',difficulty:'Hard'}],{a:[mon({tier:'LOW/MED'})]});
  expect(r[0].score).toBe(0);
  expect(r[0].reward).toBe(0);
 });
});
