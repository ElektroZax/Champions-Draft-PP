import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import { hash } from 'bcryptjs';

// Load local settings for this standalone script. Existing shell variables win.
dotenv.config({ path: '.env.local' });
dotenv.config();

const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !key) {
  throw new Error('Set NEXT_PUBLIC_SUPABASE_URL (or SUPABASE_URL) and SUPABASE_SERVICE_ROLE_KEY.');
}
if (!process.env.ADMIN_INITIAL_PASSWORD) {
  throw new Error('Set ADMIN_INITIAL_PASSWORD explicitly in your shell or .env.local.');
}

const parts = key.split('.');
if (parts.length === 3) {
  try {
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    if (payload.role !== 'service_role') {
      throw new Error('SUPABASE_SERVICE_ROLE_KEY is not the legacy service_role key.');
    }
  } catch (error) {
    if (error instanceof Error && error.message.includes('not the legacy')) throw error;
    throw new Error('SUPABASE_SERVICE_ROLE_KEY is not a valid legacy JWT key.');
  }
}

const db = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function main() {
  const username = process.env.ADMIN_USERNAME || 'admin';
  const password = process.env.ADMIN_INITIAL_PASSWORD!;
  if (password.length < 10 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
    throw new Error('ADMIN_INITIAL_PASSWORD must be 10+ characters with uppercase, lowercase, and a number.');
  }

  const { data: existing, error: lookupError } = await db
    .from('players')
    .select('id,role')
    .eq('username', username)
    .maybeSingle();

  if (lookupError) throw lookupError;
  if (existing) {
    console.log(`Account "${username}" already exists (${existing.role}); refusing to overwrite it.`);
    return;
  }

  const { error } = await db.from('players').insert({
    username,
    password_hash: await hash(password, 12),
    role: 'admin',
    status: 'approved',
    credits: 0,
    must_change_password: true,
  });

  if (error) throw error;
  console.log(`Created admin "${username}". Sign in and change the initial password immediately.`);
}

main().catch((error) => {
  console.error('Admin seed failed:', error instanceof Error ? error.message : error);
  process.exit(1);
});
