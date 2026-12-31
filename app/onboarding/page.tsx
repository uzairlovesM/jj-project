import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getAuthenticatedFirebaseContext } from '@/lib/dal/firebase-profile';
import { OnboardingForm } from './onboarding-form';

export default async function OnboardingPage() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    const fbCtx = await getAuthenticatedFirebaseContext();
    if (fbCtx?.profile?.onboarding_completed) redirect('/dashboard');
    if (fbCtx) {
      return (
        <main className="page-main onboarding-page">
          <span className="eyebrow">FIREBASE AUTH SESSION</span>
          <h1 className="page-title display">Complete setup with your account.</h1>
          <p className="muted" style={{ marginBottom: 20 }}>
            Sign in with your Google/Nexora account in Settings to link this Firebase session to your profile.
          </p>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <Link href="/dashboard" className="btn btn-primary">Go to Dashboard</Link>
            <Link href="/settings" className="btn btn-secondary">Open Settings</Link>
          </div>
        </main>
      );
    }
  }
  if (!user) redirect('/login');
  const { data: profile, error } = await supabase.from('nexora_profiles').select('username,display_name,locale,onboarding_completed').eq('id', user.id).maybeSingle();
  if (error) throw new Error('Your profile could not be loaded.');
  if (profile?.onboarding_completed) redirect('/dashboard');
  return <main className="page-main onboarding-page"><span className="eyebrow">FIRST, A LITTLE ABOUT YOU</span><h1 className="page-title display">Make this space yours.</h1><p className="muted" style={{ marginBottom: 25 }}>Your profile helps people find you, connect around shared interests and build a safer community.</p><OnboardingForm defaults={{ username: profile?.username ?? `member_${user.id.slice(0, 5)}`, displayName: profile?.display_name ?? String(user.user_metadata?.full_name ?? 'Member'), locale: profile?.locale ?? 'en' }}/></main>;
}
