'use server';
import { requireAdmin } from '@/lib/auth';
import { adminDb } from '@/lib/supabase-admin';
import { revalidatePath } from 'next/cache';
export async function startNextAuction(){const admin=await requireAdmin();const {error}=await adminDb.rpc('start_next_auction',{p_admin_id:admin.id});if(error)throw new Error(error.message);revalidatePath('/dashboard');revalidatePath('/admin');}
export async function sendAnnouncement(form:FormData){const admin=await requireAdmin();const message=String(form.get('message')||'').trim();if(!message||message.length>500)throw new Error('Announcement must be 1–500 characters');const {error}=await adminDb.from('chat_messages').insert({player_id:admin.id,username_snapshot:'ADMIN',message,message_type:'admin'});if(error)throw error;await adminDb.from('admin_audit_logs').insert({admin_id:admin.id,action:'send_announcement',target_type:'chat',details:{message}});revalidatePath('/admin');}
export async function moderateMessage(form:FormData){const admin=await requireAdmin();const messageId=String(form.get('messageId'));const {error}=await adminDb.from('chat_messages').update({deleted_at:new Date().toISOString()}).eq('id',messageId);if(error)throw error;await adminDb.from('admin_audit_logs').insert({admin_id:admin.id,action:'delete_chat_message',target_type:'chat_message',target_id:messageId});revalidatePath('/admin');}

export async function approvePlayer(form:FormData){const admin=await requireAdmin();const playerId=String(form.get('playerId'));const {error}=await adminDb.rpc('admin_approve_player',{p_admin_id:admin.id,p_player_id:playerId});if(error)throw error;await adminDb.from('admin_audit_logs').insert({admin_id:admin.id,action:'approve_player',target_type:'player',target_id:playerId});revalidatePath('/admin');}

export async function forceStopAuction(form: FormData) {
  const admin = await requireAdmin();
  const auctionId = String(form.get('auctionId') || '');
  if (!/^[0-9a-f-]{36}$/i.test(auctionId)) throw new Error('Invalid auction ID');
  const { error } = await adminDb.rpc('admin_force_stop_auction', { p_admin_id: admin.id, p_auction_id: auctionId });
  if (error) throw new Error(error.message);
  revalidatePath('/admin'); revalidatePath('/auction'); revalidatePath('/dashboard');
}

export async function adminAddPokemon(form: FormData) {
  const admin = await requireAdmin();
  const playerId = String(form.get('playerId') || '');
  const pokemonId = String(form.get('pokemonId') || '');
  if (!/^[0-9a-f-]{36}$/i.test(playerId) || !/^[0-9a-f-]{36}$/i.test(pokemonId)) throw new Error('Select a valid player and Pokémon.');
  const { error } = await adminDb.rpc('admin_add_pokemon', { p_admin_id: admin.id, p_player_id: playerId, p_pokemon_id: pokemonId });
  if (error) throw new Error(error.message || 'Unable to add Pokémon.');
  revalidatePath('/admin'); revalidatePath('/players'); revalidatePath('/roster'); revalidatePath('/dashboard'); revalidatePath('/quests');
}

export async function adminRemovePokemon(form: FormData) {
  const admin = await requireAdmin();
  const rosterId = String(form.get('rosterId') || '');
  if (!/^[0-9a-f-]{36}$/i.test(rosterId)) throw new Error('Select a valid roster entry.');
  const { error } = await adminDb.rpc('admin_remove_pokemon', { p_admin_id: admin.id, p_roster_id: rosterId });
  if (error) throw new Error(error.message || 'Unable to remove Pokémon.');
  revalidatePath('/admin'); revalidatePath('/players'); revalidatePath('/roster'); revalidatePath('/dashboard'); revalidatePath('/quests');
}
