import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { CampaignBuilder } from './campaign-builder';

export default async function NewCampaignPage() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const { data: profile, error } = await supabase.from('nexora_profiles').select('onboarding_completed').eq('id', user.id).maybeSingle();
  if (error) throw new Error('Campaign creation could not be opened.');
  if (!profile?.onboarding_completed) redirect('/onboarding');
  return <main className="page-main"><span className="eyebrow">CREATE SOMETHING MEANINGFUL</span><h1 className="page-title display">Build a campaign.</h1><p className="muted" style={{ marginBottom: 25 }}>Write good questions, choose who can join and decide when results are revealed.</p><CampaignBuilder/></main>;
}
