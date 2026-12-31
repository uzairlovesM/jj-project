import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { resolveNexoraActor } from '@/lib/dal/firebase-profile';
import { CommunityClient, type CommunityCampaign } from './community-client';

export default async function CommunityPage() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  const actor = await resolveNexoraActor(supabase);

  if (actor.status === 'firebase_unlinked') {
    return (
      <main className="page-main">
        <span className="eyebrow">COMMUNITY</span>
        <h1 className="page-title display">Link your Nexora profile.</h1>
        <p className="muted" style={{ marginBottom: 20 }}>Your Firebase Auth session is active, but it is not linked to a Nexora profile yet.</p>
        <Link href="/settings" className="btn btn-primary">Open Settings</Link>
      </main>
    );
  }
  if (actor.status !== 'authenticated') {
    if (!user) redirect('/login');
    redirect('/login');
  }

  const db = actor.db;
  if (actor.onboardingCompleted === false) redirect('/onboarding');
  if (actor.onboardingCompleted === null) {
    const { data: onboarding, error: onboardingError } = await db
      .from('nexora_profiles')
      .select('onboarding_completed')
      .eq('id', actor.userId)
      .maybeSingle();
    if (onboardingError) throw new Error('Community could not be loaded.');
    if (!onboarding?.onboarding_completed) redirect('/onboarding');
  }

  // Plain scalar query — avoids fragile nested PostgREST embed (PGRST200).
  const { data: campaigns, error } = await db
    .from('nexora_campaigns')
    .select('id,title,description,category,published_at,owner_id,time_limit_seconds,cover_file_id')
    .eq('visibility', 'public')
    .eq('status', 'published')
    .order('published_at', { ascending: false })
    .limit(30);
  if (error) throw new Error('Public campaigns could not be loaded.');

  const rows = campaigns ?? [];
  const ownerIds = [...new Set(rows.map((row) => row.owner_id).filter(Boolean))];
  let profilesById = new Map<string, { display_name: string | null; username: string }>();
  if (ownerIds.length) {
    const { data: owners, error: ownersError } = await db
      .from('nexora_profiles')
      .select('id,display_name,username')
      .in('id', ownerIds);
    if (!ownersError && owners) {
      profilesById = new Map(owners.map((p) => [p.id, { display_name: p.display_name, username: p.username }]));
    }
  }

  const hydrated = rows.map((row) => ({
    ...row,
    profiles: profilesById.get(row.owner_id) ?? null,
  }));

  return <CommunityClient campaigns={hydrated as unknown as CommunityCampaign[]} />;
}
