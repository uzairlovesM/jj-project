import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { CommunityClient, type CommunityCampaign } from './community-client';

export default async function CommunityPage() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: onboarding, error: onboardingError } = await supabase
    .from('nexora_profiles')
    .select('onboarding_completed')
    .eq('id', user.id)
    .maybeSingle();
  if (onboardingError) throw new Error('Community could not be loaded.');
  if (!onboarding?.onboarding_completed) redirect('/onboarding');

  // Plain scalar query — avoids fragile nested PostgREST embed (PGRST200).
  const { data: campaigns, error } = await supabase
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
    const { data: owners, error: ownersError } = await supabase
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
