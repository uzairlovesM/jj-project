'use server';

import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function signInWithGoogle() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) redirect('/dashboard');
  const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (!appUrl) redirect('/login?error=missing_app_url');
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: new URL('/auth/callback', appUrl).toString(), queryParams: { access_type: 'offline', prompt: 'consent' } },
  });
  if (error || !data.url) redirect('/login?error=google_oauth');
  redirect(data.url);
}

export async function signOut() {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signOut();
  if (error) redirect('/dashboard?error=logout');
  redirect('/');
}
