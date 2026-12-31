import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getAuthenticatedFirebaseContext } from '@/lib/dal/firebase-profile';
import { CampaignBuilder } from './campaign-builder';

export default async function NewCampaignPage() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    const fbCtx = await getAuthenticatedFirebaseContext();
    if (fbCtx?.profile) {
      if (!fbCtx.profile.onboarding_completed) redirect('/onboarding');
      return <main className="page-main"><span className="eyebrow">CREATE SOMETHING MEANINGFUL</span><h1 className="page-title display">Build a campaign.</h1><p className="muted" style={{ marginBottom: 25 }}>Write good questions, choose who can join and decide when results are revealed.</p><CampaignBuilder/></main>;
    }
    if (fbCtx) {
      return (
        <main className="page-main">
          <span className="eyebrow">CREATE SOMETHING MEANINGFUL</span>
          <h1 className="page-title display">Link your Nexora profile.</h1>
          <p className="muted" style={{ marginBottom: 20 }}>Your Firebase Auth session is active, but it is not linked to a Nexora profile yet.</p>
          <Link href="/settings" className="btn btn-primary">Open Settings</Link>
        </main>
      );
    }
  }
  if (!user) redirect('/login');
  const { data: profile, error } = await supabase.from('nexora_profiles').select('onboarding_completed').eq('id', user.id).maybeSingle();
  if (error) throw new Error('Campaign creation could not be opened.');
  if (!profile?.onboarding_completed) redirect('/onboarding');
  return <main className="page-main"><span className="eyebrow">CREATE SOMETHING MEANINGFUL</span><h1 className="page-title display">Build a campaign.</h1><p className="muted" style={{ marginBottom: 25 }}>Write good questions, choose who can join and decide when results are revealed.</p><CampaignBuilder/></main>;
}
