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

  const { data: campaigns, error } = await supabase
    .from('nexora_campaigns')
    .select('id,title,description,category,published_at,owner_id,time_limit_seconds,cover_file_id,profiles:nexora_profiles!nexora_campaigns_owner_id_fkey(display_name,username)')
    .eq('visibility', 'public')
    .eq('status', 'published')
    .order('published_at', { ascending: false })
    .limit(30);
  if (error) throw new Error('Public campaigns could not be loaded.');

  return <CommunityClient campaigns={(campaigns ?? []) as unknown as CommunityCampaign[]} />;
}
