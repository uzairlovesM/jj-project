import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { ProfileEditForm } from './profile-edit-form';

export default async function EditProfilePage() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const [profileResult, interestsResult] = await Promise.all([
    supabase.from('nexora_profiles').select('username,display_name,bio,locale,onboarding_completed,website_url,location_label,cover_file_id').eq('id', user.id).maybeSingle(),
    supabase.from('nexora_profile_interests').select('interest').eq('profile_id', user.id),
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
