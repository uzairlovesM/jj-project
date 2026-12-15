import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { FriendsClient } from './friends-client';

export default async function FriendsPage() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const { data: onboarding, error } = await supabase.from('nexora_profiles').select('onboarding_completed').eq('id', user.id).maybeSingle();
  if (error) throw new Error('Your circle could not be loaded.');
  if (!onboarding?.onboarding_completed) redirect('/onboarding');
  return <main className="page-main"><span className="eyebrow">YOUR CIRCLE</span><h1 className="page-title display">Friends & followers.</h1><p className="muted" style={{ marginBottom: 28 }}>Build your circle with mutual friendships, follows and interest-based discovery.</p><FriendsClient userId={user.id}/></main>;
}
