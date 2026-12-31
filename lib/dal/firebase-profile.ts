import { createClient } from '@supabase/supabase-js';
import { verifyFirebaseSession } from '@/lib/dal/auth';

if (typeof window !== 'undefined') {
  throw new Error('lib/dal/firebase-profile.ts must only run on the server.');
}

export type LinkedProfileDTO = {
  id: string;
  username: string;
  friend_id: string;
  display_name: string | null;
  avatar_file_id: string | null;
  locale: string | null;
  onboarding_completed: boolean;
  firebase_uid: string | null;
};

export function createSupabaseAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  return createClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

/**
 * Resolves a Nexora profile linked to a verified Firebase UID.
 * Returns null if SUPABASE_SERVICE_ROLE_KEY is not configured or no profile is linked yet.
 */
export async function getProfileByFirebaseUid(firebaseUid: string): Promise<LinkedProfileDTO | null> {
  if (!firebaseUid || firebaseUid.length > 128) return null;
  const admin = createSupabaseAdminClient();
  if (!admin) return null;

  const { data, error } = await admin
    .from('nexora_profiles')
    .select('id,username,friend_id,display_name,avatar_file_id,locale,onboarding_completed,firebase_uid')
    .eq('firebase_uid', firebaseUid)
    .maybeSingle();

  if (error || !data) return null;
  return data as LinkedProfileDTO;
}

/**
 * Safely links a verified Firebase UID to an existing Supabase profile UUID.
 * Refuses to overwrite a profile already linked to a different Firebase UID,
 * and treats duplicate-key violations (23505) as already_linked.
 */
export async function linkFirebaseUidToProfile(
  firebaseUid: string,
  profileId: string,
): Promise<{ ok: true } | { ok: false; reason: 'not_configured' | 'already_linked' | 'db_error' }> {
  if (!firebaseUid || firebaseUid.length > 128 || !profileId) {
    return { ok: false, reason: 'db_error' };
  }
  const admin = createSupabaseAdminClient();
  if (!admin) return { ok: false, reason: 'not_configured' };

  const { data: existing, error: readErr } = await admin
    .from('nexora_profiles')
    .select('id,firebase_uid')
    .eq('id', profileId)
    .maybeSingle();

  if (readErr || !existing) return { ok: false, reason: 'db_error' };
  if (existing.firebase_uid === firebaseUid) {
    return { ok: true };
  }
  if (existing.firebase_uid && existing.firebase_uid !== firebaseUid) {
    return { ok: false, reason: 'already_linked' };
  }

  const { error: updateErr } = await admin
    .from('nexora_profiles')
    .update({ firebase_uid: firebaseUid })
    .eq('id', profileId)
    .is('firebase_uid', null);

  if (updateErr) {
    if (updateErr.code === '23505') return { ok: false, reason: 'already_linked' };
    return { ok: false, reason: 'db_error' };
  }
  return { ok: true };
}

/**
 * Unified server-side helper returning the authenticated Firebase session and
 * any linked Nexora Postgres profile DTO.
 */
export async function getAuthenticatedFirebaseContext() {
  const session = await verifyFirebaseSession();
  if (!session) return null;
  const profile = await getProfileByFirebaseUid(session.uid);
  return { session, profile };
}
