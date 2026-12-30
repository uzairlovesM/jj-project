'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { FIREBASE_SESSION_COOKIE_NAME } from '@/lib/dal/auth';

export async function signInWithGoogle() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) redirect('/dashboard');
  const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (!appUrl) redirect('/login?error=missing_app_url');
  let callbackUrl: string;
  try {
    const parsed = new URL('/auth/callback', appUrl);
    if (process.env.NODE_ENV === 'production' && parsed.protocol !== 'https:') {
      redirect('/login?error=missing_app_url');
    }
    callbackUrl = parsed.toString();
  } catch {
    redirect('/login?error=missing_app_url');
  }
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: callbackUrl,
      queryParams: { access_type: 'offline', prompt: 'consent' },
    },
  });
  if (error || !data.url) redirect('/login?error=google_oauth');
  try {
    const target = new URL(data.url);
    if (target.protocol !== 'https:') redirect('/login?error=google_oauth');
  } catch {
    redirect('/login?error=google_oauth');
  }
  redirect(data.url);
}

export async function signOut() {
  const cookieStore = await cookies();
  cookieStore.set(FIREBASE_SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signOut();
  if (error) redirect('/dashboard?error=logout');
  redirect('/');
}
