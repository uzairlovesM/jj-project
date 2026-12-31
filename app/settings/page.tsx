import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { verifyFirebaseSession } from '@/lib/dal/auth';
import { SettingsForm, type Settings } from './settings-form';
import { FirebaseLinkCard, type FirebaseLinkState } from './firebase-link-card';

function maskUid(uid: string | null): string | null {
  if (!uid) return null;
  if (uid.length <= 10) return `${uid.slice(0, 3)}…`;
  return `${uid.slice(0, 6)}…${uid.slice(-4)}`;
}

export default async function SettingsPage() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const { data: onboarding, error: onboardingError } = await supabase.from('nexora_profiles').select('onboarding_completed').eq('id', user.id).maybeSingle();
  if (onboardingError) throw new Error('Settings could not be loaded.');
  if (!onboarding?.onboarding_completed) redirect('/onboarding');
  const [profileResult, privateResult, fbSession] = await Promise.all([
    supabase.from('nexora_profiles').select('profile_visibility,discoverable,friend_request_policy,stranger_message_policy,show_online_status,show_read_receipts,locale,firebase_uid').eq('id', user.id).maybeSingle(),
    supabase.rpc('get_private_profile_settings'),
    verifyFirebaseSession(),
  ]);
  if (profileResult.error || privateResult.error) throw new Error('Privacy settings could not be loaded.');
  const profileSettings = profileResult.data;
  if (!profileSettings) redirect('/onboarding');
  const privateSettings = privateResult.data;
  const initial: Settings = {
    profile_visibility: profileSettings.profile_visibility,
    discoverable: profileSettings.discoverable,
    friend_request_policy: profileSettings.friend_request_policy,
    stranger_message_policy: profileSettings.stranger_message_policy,
    show_online_status: profileSettings.show_online_status,
    show_read_receipts: profileSettings.show_read_receipts,
    locale: profileSettings.locale,
    birthday_visible: privateSettings?.birthday_visible ?? false,
    birth_date_visibility: privateSettings?.birth_date_visibility === 'public' ? 'private' : privateSettings?.birth_date_visibility ?? 'private',
  };
  const firebaseLinkState: FirebaseLinkState = {
    isLinked: Boolean(profileSettings.firebase_uid),
    linkedUidPreview: maskUid(profileSettings.firebase_uid ?? null),
    hasFirebaseSession: Boolean(fbSession),
    firebaseEmail: fbSession?.email ?? null,
    firebaseEmailVerified: Boolean(fbSession?.emailVerified),
  };
  return (
    <main className="page-main">
      <span className="eyebrow">YOUR CONTROL</span>
      <h1 className="page-title display">Privacy & settings.</h1>
      <p className="muted" style={{ marginBottom: 26 }}>Choose how people find you, contact you and see your activity.</p>
      <SettingsForm initial={initial}/>
      <FirebaseLinkCard initial={firebaseLinkState}/>
    </main>
  );
}
