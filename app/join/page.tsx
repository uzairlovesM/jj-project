import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getAuthenticatedFirebaseContext } from '@/lib/dal/firebase-profile';
import { JoinForm } from './join-form';
import { NexoraIcon } from '@/components/ui/nexora-icon';

export default async function JoinPage() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    const fbCtx = await getAuthenticatedFirebaseContext();
    if (fbCtx?.profile) {
      if (!fbCtx.profile.onboarding_completed) redirect('/onboarding');
    } else if (fbCtx) {
      return (
        <main className="page-main">
          <span className="eyebrow">JOIN A CAMPAIGN</span>
          <h1 className="page-title display">Link your Nexora profile.</h1>
          <p className="muted" style={{ marginBottom: 20 }}>Your Firebase Auth session is active, but it is not linked to a Nexora profile yet.</p>
          <Link href="/settings" className="btn btn-primary">Open Settings</Link>
        </main>
      );
    } else {
      if (!user) redirect('/login');
    }
  } else {
    const { data: profile, error } = await supabase.from('nexora_profiles').select('onboarding_completed').eq('id', user.id).maybeSingle();
    if (error) throw new Error('Campaign access could not be opened.');
    if (!profile?.onboarding_completed) redirect('/onboarding');
  }

  return (
    <main className="page-main">
      <div className="join-portal-grid">
        <section className="panel panel-pad join-portal-card">
          <span className="eyebrow">JOIN A CAMPAIGN</span>
          <h1 className="page-title display">Enter a join code.</h1>
          <p className="muted" style={{ marginBottom: 24 }}>
            Ask the campaign creator for the 6–12 character code. Friends-only access still requires an accepted friendship.
          </p>
          <JoinForm />
          <div className="join-portal-footer">
            <Link href="/community" className="text-action">
              Or browse public challenges <NexoraIcon name="arrow-up-right" size={15} />
            </Link>
          </div>
        </section>
        <aside className="panel panel-pad join-portal-aside" aria-hidden="true">
          <Image src="/art/join-portal.webp" alt="" width={480} height={360} priority />
          <p className="subtle">Private codes unlock direct access without spoiling answers before completion.</p>
        </aside>
      </div>
    </main>
  );
}
