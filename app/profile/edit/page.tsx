import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { resolveNexoraActor } from '@/lib/dal/firebase-profile';
import { ProfileEditForm } from './profile-edit-form';

export default async function EditProfilePage() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  const actor = await resolveNexoraActor(supabase);

  if (actor.status === 'firebase_unlinked') {
    return (
      <main className="page-main profile-edit-page">
        <span className="eyebrow">PROFILE STUDIO</span>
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
  const userId = actor.userId;
  const db = actor.db;

  const [profileResult, interestsResult] = await Promise.all([
    db.from('nexora_profiles').select('username,display_name,bio,locale,onboarding_completed,website_url,location_label,cover_file_id').eq('id', userId).maybeSingle(),
    db.from('nexora_profile_interests').select('interest').eq('profile_id', userId),
  ]);
  if (profileResult.error || interestsResult.error) throw new Error('Profile details could not be loaded.');
  const profile = profileResult.data;
  if (!profile?.onboarding_completed) redirect('/onboarding');
  return (
    <main className="page-main profile-edit-page">
      <span className="eyebrow">PROFILE STUDIO</span>
      <h1 className="page-title display">Make your space yours.</h1>
      <p className="muted profile-edit-intro">Update the details people see, choose what feels right to share, and give your Nexora profile a cover image.</p>
      <ProfileEditForm initial={{
        username: profile.username,
        displayName: profile.display_name,
        bio: profile.bio ?? '',
        locale: profile.locale,
        interests: (interestsResult.data ?? []).map(item => item.interest),
        websiteUrl: profile.website_url ?? '',
        locationLabel: profile.location_label ?? '',
        coverUrl: profile.cover_file_id ? `/api/profile/cover/${profile.cover_file_id}?username=${encodeURIComponent(profile.username)}` : '/nexora-hero-orbit.webp',
      }}/>
    </main>
  );
}
