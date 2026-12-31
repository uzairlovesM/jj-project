import Image from 'next/image';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { createSupabaseAdminClient, getAuthenticatedFirebaseContext } from '@/lib/dal/firebase-profile';
import { isSafeHttpUrl } from '@/lib/api-utils';
import { ProfileActions } from './profile-actions';

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase() ?? '').join('') || 'N';
}

export default async function PublicProfilePage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    const fbCtx = await getAuthenticatedFirebaseContext();
    if (fbCtx && !fbCtx.profile) {
      return (
        <main className="page-main profile-public-page">
          <span className="eyebrow">NEXORA PROFILE</span>
          <h1 className="page-title display">Link your Nexora profile.</h1>
          <p className="muted" style={{ marginBottom: 20 }}>Your Firebase Auth session is active, but it is not linked to a Nexora profile yet.</p>
          <Link href="/settings" className="btn btn-primary">Open Settings</Link>
        </main>
      );
    }
    if (fbCtx?.profile) {
      const admin = createSupabaseAdminClient();
      if (!admin) redirect('/login');
      const viewerId = fbCtx.profile.id;
      if (!fbCtx.profile.onboarding_completed) redirect('/onboarding');
      const { data: fbProfile, error: fbProfileError } = await admin.from('nexora_profiles').select('id,username,friend_id,display_name,bio,profile_visibility,avatar_file_id,website_url,location_label,cover_file_id,created_at').eq('username', username).maybeSingle();
      if (fbProfileError) throw new Error('Profile could not be loaded.');
      if (!fbProfile) notFound();

      const [interestsRes, friendshipRes, followingRes, followersRes, blockRes] = await Promise.all([
        admin.from('nexora_profile_interests').select('interest').eq('profile_id', fbProfile.id),
        admin.from('nexora_friendships').select('id,status,requester_id,addressee_id').or(`and(requester_id.eq.${viewerId},addressee_id.eq.${fbProfile.id}),and(requester_id.eq.${fbProfile.id},addressee_id.eq.${viewerId})`).maybeSingle(),
        admin.from('nexora_followers').select('follower_id').eq('follower_id', viewerId).eq('followed_id', fbProfile.id).maybeSingle(),
        admin.from('nexora_followers').select('follower_id', { count: 'exact', head: true }).eq('followed_id', fbProfile.id),
        fbProfile.id === viewerId ? Promise.resolve({ data: null }) : admin.from('nexora_blocks').select('blocker_id').or(`and(blocker_id.eq.${viewerId},blocked_id.eq.${fbProfile.id}),and(blocker_id.eq.${fbProfile.id},blocked_id.eq.${viewerId})`).limit(1).maybeSingle(),
      ]);
      const fbIsFriend = friendshipRes.data?.status === 'accepted';
      const fbIsOwn = fbProfile.id === viewerId;
      if (!fbIsOwn && (blockRes.data || fbProfile.profile_visibility === 'private' || (fbProfile.profile_visibility === 'friends' && !fbIsFriend))) {
        notFound();
      }
      const fbCoverUrl = fbProfile.cover_file_id ? `/api/profile/cover/${fbProfile.cover_file_id}?username=${encodeURIComponent(fbProfile.username)}` : '/nexora-hero-orbit.webp';
      return (
        <main className="page-main profile-public-page">
          <Link href="/friends" className="profile-back-link">← Back to people</Link>
          <section className="profile-hero panel">
            <div className="profile-cover-media">
              <Image src={fbCoverUrl} alt={`${fbProfile.display_name} profile cover`} fill sizes="(max-width: 900px) 100vw, 1200px" className="profile-cover-image" unoptimized={Boolean(fbProfile.cover_file_id)} />
              <div className="profile-cover-shade" />
              <div className="profile-identity-row">
                <div className="profile-avatar" aria-hidden="true">{initials(fbProfile.display_name)}</div>
                <div className="profile-identity-copy"><span className="profile-kicker">NEXORA MEMBER</span><h1>{fbProfile.display_name}</h1><p>@{fbProfile.username} <span aria-hidden="true">·</span> Friend ID {fbProfile.friend_id}</p></div>
              </div>
              <span className="profile-visibility-pill"><span className="visibility-dot"/> {fbProfile.profile_visibility === 'public' ? 'Public profile' : 'Friends only'}</span>
            </div>
            <div className="profile-hero-footer profile-public-footer">
              <p>{fbProfile.bio || 'A Nexora member exploring ideas and shared interests.'}</p>
              <div className="profile-hero-links">{fbIsOwn ? <Link href="/profile/edit" className="btn btn-primary">Edit profile <span aria-hidden="true">↗</span></Link> : <ProfileActions profileId={fbProfile.id} isFriend={fbIsFriend} isFollowing={Boolean(followingRes.data)}/>}</div>
            </div>
          </section>
          <section className="profile-stat-grid profile-public-stats" aria-label="Public profile details">
            <div className="profile-stat-card"><span>Followers</span><strong>{followersRes.count ?? 0}</strong><small>People following</small></div>
            <div className="profile-stat-card"><span>Interests</span><strong>{(interestsRes.data ?? []).length}</strong><small>Shared topics</small></div>
            <div className="profile-stat-card"><span>Connection</span><strong>{fbIsFriend ? 'Friend' : followingRes.data ? 'Following' : 'Open'}</strong><small>Relationship status</small></div>
          </section>
          <section className="panel panel-pad profile-content-card profile-public-details">
            <div className="profile-section-heading"><div><span className="eyebrow">GET TO KNOW THEM</span><h2 className="display">A little more.</h2></div></div>
            <div className="profile-detail-list">
              <div className="profile-detail-row"><span>Location</span><p>{fbProfile.location_label || 'Not shared'}</p></div>
              <div className="profile-detail-row"><span>Website</span><p>{isSafeHttpUrl(fbProfile.website_url) ? <a href={fbProfile.website_url} target="_blank" rel="noopener noreferrer">{fbProfile.website_url}</a> : 'Not added'}</p></div>
            </div>
            <h2 className="display profile-interests-heading">Interests</h2>
            {(interestsRes.data ?? []).length ? <div className="interest-tags profile-interest-tags">{(interestsRes.data ?? []).map(item => <span className="tag" key={item.interest}>{item.interest}</span>)}</div> : <p className="muted">No interests have been added yet.</p>}
          </section>
        </main>
      );
    }
  }

  if (!user) redirect('/login');
  const { data: onboarding, error: onboardingError } = await supabase.from('nexora_profiles').select('onboarding_completed').eq('id', user.id).maybeSingle();
  if (onboardingError) throw new Error('Profile could not be loaded.');
  if (!onboarding?.onboarding_completed) redirect('/onboarding');
  const { data: profile, error: profileError } = await supabase.from('nexora_profiles').select('id,username,friend_id,display_name,bio,profile_visibility,avatar_file_id,website_url,location_label,cover_file_id,created_at').eq('username', username).maybeSingle();
  if (profileError) throw new Error('Profile could not be loaded.');
  if (!profile) notFound();
  const [interestsResult, friendshipResult, followingResult, birthdayResult, followersResult] = await Promise.all([
    supabase.from('nexora_profile_interests').select('interest').eq('profile_id', profile.id),
    supabase.from('nexora_friendships').select('id,status,requester_id,addressee_id').or(`and(requester_id.eq.${user.id},addressee_id.eq.${profile.id}),and(requester_id.eq.${profile.id},addressee_id.eq.${user.id})`).maybeSingle(),
    supabase.from('nexora_followers').select('follower_id').eq('follower_id', user.id).eq('followed_id', profile.id).maybeSingle(),
    supabase.rpc('get_public_birthday', { p_profile_id: profile.id }),
    supabase.from('nexora_followers').select('follower_id', { count: 'exact', head: true }).eq('followed_id', profile.id),
  ]);
  if ([interestsResult, friendshipResult, followingResult, birthdayResult, followersResult].some(result => result.error)) throw new Error('Profile details could not be loaded.');
  const isFriend = friendshipResult.data?.status === 'accepted';
  const isOwnProfile = profile.id === user.id;
  const coverUrl = profile.cover_file_id ? `/api/profile/cover/${profile.cover_file_id}?username=${encodeURIComponent(profile.username)}` : '/nexora-hero-orbit.webp';

  return (
    <main className="page-main profile-public-page">
      <Link href="/friends" className="profile-back-link">← Back to people</Link>
      <section className="profile-hero panel">
        <div className="profile-cover-media">
          <Image src={coverUrl} alt={`${profile.display_name} profile cover`} fill sizes="(max-width: 900px) 100vw, 1200px" className="profile-cover-image" unoptimized={Boolean(profile.cover_file_id)} />
          <div className="profile-cover-shade" />
          <div className="profile-identity-row">
            <div className="profile-avatar" aria-hidden="true">{initials(profile.display_name)}</div>
            <div className="profile-identity-copy"><span className="profile-kicker">NEXORA MEMBER</span><h1>{profile.display_name}</h1><p>@{profile.username} <span aria-hidden="true">·</span> Friend ID {profile.friend_id}</p></div>
          </div>
          <span className="profile-visibility-pill"><span className="visibility-dot"/> {profile.profile_visibility === 'public' ? 'Public profile' : 'Friends only'}</span>
        </div>
        <div className="profile-hero-footer profile-public-footer">
          <p>{profile.bio || 'A Nexora member exploring ideas and shared interests.'}</p>
          <div className="profile-hero-links">{isOwnProfile ? <Link href="/profile/edit" className="btn btn-primary">Edit profile <span aria-hidden="true">↗</span></Link> : <ProfileActions profileId={profile.id} isFriend={isFriend} isFollowing={Boolean(followingResult.data)}/>}</div>
        </div>
      </section>

      <section className="profile-stat-grid profile-public-stats" aria-label="Public profile details">
        <div className="profile-stat-card"><span>Followers</span><strong>{followersResult.count ?? 0}</strong><small>People following</small></div>
        <div className="profile-stat-card"><span>Interests</span><strong>{(interestsResult.data ?? []).length}</strong><small>Shared topics</small></div>
        <div className="profile-stat-card"><span>Connection</span><strong>{isFriend ? 'Friend' : followingResult.data ? 'Following' : 'Open'}</strong><small>Relationship status</small></div>
      </section>

      <section className="panel panel-pad profile-content-card profile-public-details">
        <div className="profile-section-heading"><div><span className="eyebrow">GET TO KNOW THEM</span><h2 className="display">A little more.</h2></div></div>
        <div className="profile-detail-list">
          <div className="profile-detail-row"><span>Location</span><p>{profile.location_label || 'Not shared'}</p></div>
          <div className="profile-detail-row"><span>Website</span><p>{isSafeHttpUrl(profile.website_url) ? <a href={profile.website_url} target="_blank" rel="noopener noreferrer">{profile.website_url}</a> : 'Not added'}</p></div>
          {birthdayResult.data && <div className="profile-detail-row"><span>Birthday</span><p>{birthdayResult.data}</p></div>}
        </div>
        <h2 className="display profile-interests-heading">Interests</h2>
        {(interestsResult.data ?? []).length ? <div className="interest-tags profile-interest-tags">{(interestsResult.data ?? []).map(item => <span className="tag" key={item.interest}>{item.interest}</span>)}</div> : <p className="muted">No interests have been added yet.</p>}
      </section>
    </main>
  );
}
