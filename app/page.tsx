import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { verifyFirebaseSession } from '@/lib/dal/auth';
import HomePageClient from './home-client';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const fbSession = await verifyFirebaseSession();
  if (fbSession) redirect('/dashboard');
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) redirect('/dashboard');
  return <HomePageClient />;
}
