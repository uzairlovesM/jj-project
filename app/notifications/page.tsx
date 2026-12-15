import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { NotificationsClient } from './notifications-client';

export default async function NotificationsPage() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const { data: onboarding, error } = await supabase.from('nexora_profiles').select('onboarding_completed').eq('id', user.id).maybeSingle();
  if (error) throw new Error('Notifications could not be loaded.');
  if (!onboarding?.onboarding_completed) redirect('/onboarding');
  return <main className="page-main"><span className="eyebrow">YOUR UPDATES</span><h1 className="page-title display">Notifications.</h1><p className="muted" style={{ marginBottom: 25 }}>Friend requests, message requests and important account activity.</p><NotificationsClient/></main>;
}
