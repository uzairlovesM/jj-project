import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getAuthenticatedFirebaseContext } from '@/lib/dal/firebase-profile';
import { FriendsClient } from './friends-client';

export default async function FriendsPage() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    const fbCtx = await getAuthenticatedFirebaseContext();
    if (fbCtx?.profile) {
      if (!fbCtx.profile.onboarding_completed) redirect('/onboarding');
      return (
        <main className="page-main">
          <span className="eyebrow">YOUR CIRCLE</span>
          <h1 className="page-title display">Friends & followers.</h1>
          <p className="muted" style={{ marginBottom: 28 }}>Build your circle with mutual friendships, follows and interest-based discovery.</p>
          <FriendsClient userId={fbCtx.profile.id}/>
        </main>
      );
    }
    if (fbCtx) {
      return (
        <main className="page-main">
          <span className="eyebrow">YOUR CIRCLE</span>
          <h1 className="page-title display">Link your Nexora profile.</h1>
          <p className="muted" style={{ marginBottom: 20 }}>Your Firebase Auth session is active, but it is not linked to a Nexora profile yet.</p>
          <Link href="/settings" className="btn btn-primary">Open Settings</Link>
        </main>
      );
    }
  }
  if (!user) redirect('/login');
  const { data: onboarding, error } = await supabase.from('nexora_profiles').select('onboarding_completed').eq('id', user.id).maybeSingle();
  if (error) throw new Error('Your circle could not be loaded.');
  if (!onboarding?.onboarding_completed) redirect('/onboarding');
  return <main className="page-main"><span className="eyebrow">YOUR CIRCLE</span><h1 className="page-title display">Friends & followers.</h1><p className="muted" style={{ marginBottom: 28 }}>Build your circle with mutual friendships, follows and interest-based discovery.</p><FriendsClient userId={user.id}/></main>;
}
