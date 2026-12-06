'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { compare, hash } from 'bcryptjs';
import { adminDb } from '@/lib/supabase-admin';
import { createSession, destroySession, requireAdmin, requireUser } from '@/lib/auth';
import { passwordSchema, usernameSchema } from '@/lib/validation';

function logDatabaseFailure(operation: string, error: {
  code?: string;
  message?: string;
  details?: string;
  hint?: string;
}) {
  // Never log submitted passwords, hashes, cookies, or API keys.
  console.error(`${operation} failed:`, {
    code: error.code,
    message: error.message,
    details: error.details,
    hint: error.hint,
  });
}

export async function registerAction(form: FormData) {
  const usernameResult = usernameSchema.safeParse(form.get('username'));
  const passwordResult = passwordSchema.safeParse(form.get('password'));
  const confirm = String(form.get('confirm') ?? '');

  if (!usernameResult.success) redirect('/register?error=username');
  if (!passwordResult.success) redirect('/register?error=password');
  if (passwordResult.data !== confirm) redirect('/register?error=password_mismatch');

  const { error } = await adminDb.from('players').insert({
    username: usernameResult.data,
    password_hash: await hash(passwordResult.data, 12),
    role: 'player',
    status: 'pending',
    credits: 0,
  });

  if (error) {
    logDatabaseFailure('Registration insert', error);
    if (error.code === '23505') redirect('/register?error=username_taken');
    redirect('/register?error=database');
  }

  redirect('/login?registered=1');
}

export async function loginAction(form: FormData) {
  const usernameResult = usernameSchema.safeParse(form.get('username'));
  if (!usernameResult.success) redirect('/login?error=credentials');

  const password = String(form.get('password') ?? '');
  if (!password || password.length > 128) redirect('/login?error=credentials');

  const { data, error } = await adminDb
    .from('players')
    .select('id,password_hash,status,role')
    .eq('username', usernameResult.data)
    .maybeSingle();

  if (error) {
    logDatabaseFailure('Login player lookup', error);
    redirect('/login?error=database');
  }

  if (!data) redirect('/login?error=credentials');

  let passwordMatches = false;
  try {
    passwordMatches = await compare(password, data.password_hash);
  } catch (cause) {
    console.error('Password hash verification failed:', cause instanceof Error ? cause.message : 'Unknown error');
  }
  if (!passwordMatches) redirect('/login?error=credentials');

  if (data.status !== 'approved') {
    if (data.status === 'pending') redirect('/login?error=pending');
    redirect('/login?error=inactive');
  }

  try {
    await createSession(data.id);
  } catch {
    redirect('/login?error=session');
  }
  redirect('/dashboard');
}

export async function logoutAction() {
  await destroySession();
  redirect('/login');
}

export async function approvePlayerAction(form: FormData) {
  const admin = await requireAdmin();
  const playerId = String(form.get('playerId') ?? '');
  if (!/^[0-9a-f-]{36}$/i.test(playerId)) throw new Error('Invalid player ID');
  const { error } = await adminDb.rpc('admin_approve_player', {
    p_admin_id: admin.id,
    p_player_id: playerId,
  });
  if (error) {
    logDatabaseFailure('Player approval RPC', error);
    throw new Error('Unable to approve player.');
  }
}

export async function changePasswordAction(form: FormData) {
  const user = await requireUser();
  const oldPassword = String(form.get('oldPassword') ?? '');
  const newPasswordResult = passwordSchema.safeParse(form.get('newPassword'));

  if (!newPasswordResult.success) redirect('/account/password?error=password');
  if (oldPassword === newPasswordResult.data) redirect('/account/password?error=same');

  const { data, error: readError } = await adminDb
    .from('players')
    .select('password_hash')
    .eq('id', user.id)
    .single();

  if (readError || !data) {
    if (readError) logDatabaseFailure('Password lookup', readError);
    redirect('/account/password?error=database');
  }

  const matches = await compare(oldPassword, data.password_hash);
  if (!matches) redirect('/account/password?error=current');

  const { error } = await adminDb
    .from('players')
    .update({
      password_hash: await hash(newPasswordResult.data, 12),
      must_change_password: false,
      updated_at: new Date().toISOString(),
    })
    .eq('id', user.id);

  if (error) {
    logDatabaseFailure('Password update', error);
    redirect('/account/password?error=database');
  }

  redirect('/dashboard');
}


export async function sellPokemonAction(form: FormData) {
  const user = await requireUser();
  if (user.role !== 'player') throw new Error('Only players can sell roster Pokémon.');
  const rosterId = String(form.get('rosterId') ?? '');
  if (!/^[0-9a-f-]{36}$/i.test(rosterId)) throw new Error('Invalid roster entry.');
  const { data, error } = await adminDb.rpc('sell_pokemon', { p_player_id: user.id, p_roster_id: rosterId });
  if (error) throw new Error(error.message || 'Unable to sell Pokémon.');
  revalidatePath('/roster');
  revalidatePath('/dashboard');
  revalidatePath('/players');
  revalidatePath('/quests');
  return data;
}
