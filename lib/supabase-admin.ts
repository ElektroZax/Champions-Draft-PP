import { createClient } from '@supabase/supabase-js';

/**
 * Server-only Supabase client.
 *
 * IMPORTANT: never import this module from a Client Component or expose this key
 * through a NEXT_PUBLIC_ variable. It intentionally requires the privileged key.
 */
const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

function readLegacyJwtRole(value: string): string | null {
  const parts = value.split('.');
  if (parts.length !== 3) {
    if (value.startsWith('sb_secret_')) return null;
    throw new Error('SUPABASE_SERVICE_ROLE_KEY is not a recognised Supabase server key.');
  }
  try {
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as {
      role?: unknown;
    };
    if (typeof payload.role !== 'string') {
      throw new Error('SUPABASE_SERVICE_ROLE_KEY JWT has no role claim.');
    }
    return payload.role;
  } catch (error) {
    if (error instanceof Error && error.message.includes('no role claim')) throw error;
    throw new Error('SUPABASE_SERVICE_ROLE_KEY is not a valid legacy Supabase JWT.');
  }
}

if (!url || !key) {
  throw new Error(
    'Supabase server configuration missing. Set NEXT_PUBLIC_SUPABASE_URL (or SUPABASE_URL) and SUPABASE_SERVICE_ROLE_KEY in the server environment.'
  );
}

const parsedUrl = new URL(url);
if (parsedUrl.protocol !== 'https:' && parsedUrl.hostname !== 'localhost') {
  throw new Error('Supabase URL must use HTTPS outside localhost.');
}

const keyRole = readLegacyJwtRole(key);
if (keyRole && keyRole !== 'service_role') {
  throw new Error(
    `SUPABASE_SERVICE_ROLE_KEY contains a key with role "${keyRole}", not "service_role". Copy the legacy service_role key from this same Supabase project.`
  );
}

export const adminDb = createClient(url, key, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
  global: {
    headers: {
      'x-application-name': 'cobbleasia-champions-draft',
    },
  },
});
