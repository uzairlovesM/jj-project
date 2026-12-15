import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { OnboardingForm } from './onboarding-form';

export default async function OnboardingPage() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const { data: profile, error } = await supabase.from('nexora_profiles').select('username,display_name,locale,onboarding_completed').eq('id', user.id).maybeSingle();
  if (error) throw new Error('Your profile could not be loaded.');
  if (profile?.onboarding_completed) redirect('/dashboard');
  return <main className="page-main onboarding-page"><span className="eyebrow">FIRST, A LITTLE ABOUT YOU</span><h1 className="page-title display">Make this space yours.</h1><p className="muted" style={{ marginBottom: 25 }}>Your profile helps people find you, connect around shared interests and build a safer community.</p><OnboardingForm defaults={{ username: profile?.username ?? `member_${user.id.slice(0, 5)}`, displayName: profile?.display_name ?? String(user.user_metadata?.full_name ?? 'Member'), locale: profile?.locale ?? 'en' }}/></main>;
}
