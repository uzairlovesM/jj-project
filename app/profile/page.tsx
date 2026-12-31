import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { resolveNexoraActor } from '@/lib/dal/firebase-profile';
import { isSafeHttpUrl } from '@/lib/api-utils';

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase() ?? '').join('') || 'N';
}

export default async function MyProfilePage() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  const actor = await resolveNexoraActor(supabase);

  if (actor.status === 'firebase_unlinked') {
    return (
      <main className="page-main profile-page">
        <span className="eyebrow">YOUR NEXORA IDENTITY</span>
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

  if (actor.onboardingCompleted === false) redirect('/onboarding');
  if (actor.onboardingCompleted === null) {
    const { data: onboarding, error: onboardingError } = await db.from('nexora_profiles').select('onboarding_completed').eq('id', userId).maybeSingle();
    if (onboardingError) throw new Error('Your profile could not be loaded.');
    if (!onboarding?.onboarding_completed) redirect('/onboarding');
  }

  const [profileResult, interestsResult, followersResult, followingResult, friendsResult] = await Promise.all([
    db.from('nexora_profiles').select('display_name,username,friend_id,bio,website_url,location_label,cover_file_id,profile_visibility,created_at').eq('id', userId).maybeSingle(),
    db.from('nexora_profile_interests').select('interest').eq('profile_id', userId),
    db.from('nexora_followers').select('follower_id', { count: 'exact', head: true }).eq('followed_id', userId),
    db.from('nexora_followers').select('followed_id', { count: 'exact', head: true }).eq('follower_id', userId),
    db.from('nexora_friendships').select('id', { count: 'exact', head: true }).eq('status', 'accepted').or(`requester_id.eq.${userId},addressee_id.eq.${userId}`),
  ]);
  if ([profileResult, interestsResult, followersResult, followingResult, friendsResult].some(result => result.error)) throw new Error('Your profile details could not be loaded.');
  const profile = profileResult.data;
  if (!profile) redirect('/onboarding');
  const interests = interestsResult.data ?? [];
  const completionItems = [Boolean(profile.display_name), Boolean(profile.bio?.trim()), interests.length > 0, Boolean(profile.website_url), Boolean(profile.location_label), Boolean(profile.cover_file_id)];
  const completion = Math.round((completionItems.filter(Boolean).length / completionItems.length) * 100);
  const coverUrl = profile.cover_file_id ? `/api/profile/cover/${profile.cover_file_id}?username=${encodeURIComponent(profile.username)}` : '/nexora-hero-orbit.webp';
  const memberSince = new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric' }).format(new Date(profile.created_at));
  const visibility = profile.profile_visibility === 'public' ? 'Public profile' : profile.profile_visibility === 'friends' ? 'Friends only' : 'Private profile';

  return (
    <main className="page-main profile-page">
      <div className="profile-page-heading">
        <div><span className="eyebrow">YOUR NEXORA IDENTITY</span><h1 className="page-title display">Your profile.</h1><p className="muted">A home for your interests, connections and introductions.</p></div>
        <Link href="/profile/edit" className="btn btn-primary">Edit profile <span aria-hidden="true">↗</span></Link>
      </div>

      <section className="profile-hero panel">
        <div className="profile-cover-media">
          <Image src={coverUrl} alt="Nexora profile cover" fill priority sizes="(max-width: 900px) 100vw, 1200px" className="profile-cover-image" unoptimized={Boolean(profile.cover_file_id)} />
          <div className="profile-cover-shade" />
          <div className="profile-identity-row">
            <div className="profile-avatar" aria-hidden="true">{initials(profile.display_name)}</div>
            <div className="profile-identity-copy"><span className="profile-kicker">NEXORA MEMBER</span><h2>{profile.display_name}</h2><p>@{profile.username} <span aria-hidden="true">·</span> Friend ID {profile.friend_id}</p></div>
          </div>
          <span className="profile-visibility-pill"><span className="visibility-dot"/> {visibility}</span>
        </div>
        <div className="profile-hero-footer">
          <p>{profile.bio || 'Add a short introduction so your circle knows what you are interested in.'}</p>
          <div className="profile-hero-links"><Link href={`/profile/${profile.username}`} className="btn btn-secondary">View public profile</Link><Link href="/settings" className="profile-text-link">Privacy settings</Link></div>
        </div>
      </section>

      <section className="profile-stat-grid" aria-label="Profile statistics">
        <div className="profile-stat-card"><span>Followers</span><strong>{followersResult.count ?? 0}</strong><small>People following you</small></div>
        <div className="profile-stat-card"><span>Following</span><strong>{followingResult.count ?? 0}</strong><small>Members you follow</small></div>
        <div className="profile-stat-card"><span>Friends</span><strong>{friendsResult.count ?? 0}</strong><small>Accepted connections</small></div>
        <div className="profile-stat-card"><span>Interests</span><strong>{interests.length}</strong><small>Topics on your profile</small></div>
      </section>

      <div className="profile-content-grid">
        <div className="profile-main-column">
          <section className="panel panel-pad profile-content-card">
            <div className="profile-section-heading"><div><span className="eyebrow">A LITTLE ABOUT YOU</span><h2 className="display">The details.</h2></div><Link href="/profile/edit" className="profile-text-link">Edit details ↗</Link></div>
            <div className="profile-detail-list">
              <div className="profile-detail-row"><span>Introduction</span><p>{profile.bio || 'Nothing here yet. Add a short introduction.'}</p></div>
              <div className="profile-detail-row"><span>Location</span><p>{profile.location_label || 'Not shared'}</p></div>
              <div className="profile-detail-row"><span>Website</span><p>{isSafeHttpUrl(profile.website_url) ? <a href={profile.website_url} target="_blank" rel="noopener noreferrer">{profile.website_url}</a> : 'Not added'}</p></div>
              <div className="profile-detail-row"><span>Member since</span><p>{memberSince}</p></div>
            </div>
          </section>
          <section className="panel panel-pad profile-content-card">
            <div className="profile-section-heading"><div><span className="eyebrow">WHAT YOU ARE INTO</span><h2 className="display">Your interests.</h2></div><Link href="/profile/edit" className="profile-text-link">Manage ↗</Link></div>
            {interests.length ? <div className="interest-tags profile-interest-tags">{interests.map(item => <span className="tag" key={item.interest}>{item.interest}</span>)}</div> : <div className="profile-empty-inline"><p>Your interests help people discover shared topics.</p><Link href="/profile/edit" className="btn btn-secondary">Add interests</Link></div>}
          </section>
        </div>
        <aside className="profile-side-column">
          <section className="panel panel-pad profile-progress-card">
            <span className="eyebrow">PROFILE COMPLETION</span><div className="profile-progress-value"><strong>{completion}%</strong><span>Complete</span></div>
            <div className="profile-progress-track" role="progressbar" aria-label="Profile completion" aria-valuemin={0} aria-valuemax={100} aria-valuenow={completion}><span style={{ width: `${completion}%` }}/></div>
            <p>A few thoughtful details make it easier for your circle to recognise you.</p>
            <Link href="/profile/edit" className="btn btn-primary" style={{ width: '100%' }}>Complete your profile</Link>
          </section>
          <section className="panel panel-pad profile-quick-card">
            <span className="eyebrow">YOUR SPACE</span><h2 className="display">Keep it moving.</h2>
            <Link href="/friends">Manage friends <span>↗</span></Link>
            <Link href="/messages">Open messages <span>↗</span></Link>
            <Link href="/campaigns/new">Create a campaign <span>↗</span></Link>
            <Link href="/settings">Account settings <span>↗</span></Link>
          </section>
        </aside>
      </div>
      <p className="profile-privacy-note">Your exact date of birth is kept in private account details and is not displayed on this profile.</p>
    </main>
  );
}
