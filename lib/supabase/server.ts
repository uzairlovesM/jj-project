import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

export async function createSupabaseServerClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error('Supabase is not configured. Add the project URL and publishable key to the deployment environment.');
  const cookieStore = await cookies();
  return createServerClient(url, key, {
    cookies: {
      getAll() { return cookieStore.getAll(); },
      setAll(cookiesToSet) {
        try { cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options)); }
        catch { /* Server Components cannot write cookies; proxy.ts refreshes sessions. */ }
      },
    },
  });
}

/**
 * Best-effort variant for UI shells (root layout, not-found) that only need to know
 * whether someone is signed in to pick a link or label. It must never throw: those
 * surfaces render during error handling and static generation, including builds and
 * environments where Supabase is temporarily unreachable or not yet configured, and a
 * failure here must not take down the page that is supposed to explain the failure.
 */
export async function getSupabaseUserSafely() {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    return user;
  } catch {
    return null;
  }
}
