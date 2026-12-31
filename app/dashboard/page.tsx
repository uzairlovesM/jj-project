import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { verifyFirebaseSession } from '@/lib/dal/auth';
import { getProfileByFirebaseUid } from '@/lib/dal/firebase-profile';
import { signOut } from '@/app/login/actions';
import { NexoraIcon } from '@/components/ui/nexora-icon';
import { SpotlightGrid } from '@/components/spotlight-grid';

function formatDate(value: string | null) {
  if (!value) return 'Not published';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date unavailable';
  return new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
}

function firstName(value: string | null) {
  return value?.trim().split(/\s+/)[0] || 'Creator';
}

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error: queryError } = await searchParams;
  const fbSession = await verifyFirebaseSession();
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user && fbSession) {
    const linkedProfile = await getProfileByFirebaseUid(fbSession.uid);
    return (
      <main className="page-main dashboard-main nx-enter">
        <div className="dashboard-heading">
          <div className="dashboard-heading-copy">
            <span className="eyebrow">NEXORA · FIREBASE AUTH SESSION</span>
            <h1 className="page-title display">Welcome, {firstName(linkedProfile?.display_name || fbSession.name || fbSession.email)}.</h1>
            <p className="muted">
              Signed in securely via <strong>Firebase Auth</strong> ({fbSession.email ?? 'Verified user'})
              {' · '}
              {fbSession.emailVerified ? 'Email verified' : 'Check inbox to verify email'}.
            </p>
            {linkedProfile && (
              <p className="dashboard-identity">@{linkedProfile.username} <span aria-hidden="true">/</span> Friend ID <strong>{linkedProfile.friend_id}</strong></p>
            )}
          </div>
          <div className="dashboard-heading-actions">
            <Link href="/arena" className="btn btn-primary"><NexoraIcon name="trophy" size={18}/> Live Arena</Link>
            <Link href="/daily" className="btn btn-secondary"><NexoraIcon name="spark" size={18}/> Daily Challenge</Link>
            <form action={signOut}>
              <button type="submit" className="btn btn-secondary">Sign out</button>
            </form>
          </div>
        </div>
        <SpotlightGrid className="dashboard-stat-grid">
          <Link href="/arena" className="dashboard-stat-card nx-lift nx-spotlight-card nx-press" style={{ textDecoration: 'none' }}>
            <span className="dashboard-stat-icon"><NexoraIcon name="trophy"/></span>
            <div><strong>Arena</strong><span>Ludo, Chess &amp; Duels</span></div>
          </Link>
          <Link href="/leaderboard" className="dashboard-stat-card nx-lift nx-spotlight-card nx-press" style={{ textDecoration: 'none' }}>
            <span className="dashboard-stat-icon"><NexoraIcon name="spark"/></span>
            <div><strong>Leaderboard</strong><span>Top players</span></div>
          </Link>
          <Link href="/achievements" className="dashboard-stat-card nx-lift nx-spotlight-card nx-press" style={{ textDecoration: 'none' }}>
            <span className="dashboard-stat-icon"><NexoraIcon name="shield"/></span>
            <div><strong>Badges</strong><span>Achievements</span></div>
          </Link>
          <Link href="/status" className="dashboard-stat-card nx-lift nx-spotlight-card nx-press" style={{ textDecoration: 'none' }}>
            <span className="dashboard-stat-icon"><NexoraIcon name="clock"/></span>
            <div><strong>Status</strong><span>System health</span></div>
          </Link>
        </SpotlightGrid>
      </main>
    );
  }
  if (!user) redirect('/login');

  // Plain scalar queries only — avoids fragile nested PostgREST embed (PGRST200).
  const [profileResult, campaignResult, attemptResult, friendsResult, followersResult] = await Promise.all([
    supabase.from('nexora_profiles').select('username,friend_id,display_name,avatar_file_id,locale,onboarding_completed').eq('id', user.id).maybeSingle(),
    supabase.from('nexora_campaigns').select('id,title,visibility,status,published_at,created_at').eq('owner_id', user.id).order('created_at', { ascending: false }).limit(12),
    supabase.from('nexora_campaign_attempts').select('id,status,result_released,campaign_id,started_at').eq('participant_id', user.id).order('started_at', { ascending: false }).limit(8),
    supabase.from('nexora_friendships').select('id', { count: 'exact', head: true }).or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`).eq('status', 'accepted'),
    supabase.from('nexora_followers').select('follower_id', { count: 'exact', head: true }).eq('followed_id', user.id),
  ]);
  if ([profileResult, campaignResult, attemptResult, friendsResult, followersResult].some(result => result.error)) throw new Error('Dashboard data could not be loaded.');
  const profile = profileResult.data;
  if (!profile?.onboarding_completed) redirect('/onboarding');

  const campaigns = campaignResult.data ?? [];
  const rawAttempts = attemptResult.data ?? [];
  const attemptCampaignIds = [...new Set(rawAttempts.map(item => item.campaign_id).filter(Boolean))];
  const campaignTitles = new Map<string, string>();
  for (const c of campaigns) campaignTitles.set(c.id, c.title);

  const missingCampaignIds = attemptCampaignIds.filter(id => !campaignTitles.has(id));
  if (missingCampaignIds.length) {
    const { data: extraCampaigns, error: extraError } = await supabase
      .from('nexora_campaigns')
      .select('id,title')
      .in('id', missingCampaignIds);
    if (!extraError && extraCampaigns) {
      for (const c of extraCampaigns) campaignTitles.set(c.id, c.title);
    }
  }

  const attempts = rawAttempts.map(item => ({
    ...item,
    campaignTitle: campaignTitles.get(item.campaign_id) ?? 'Campaign',
  }));

  const completedRecent = attempts.filter(item => item.status === 'completed').length;
  const inProgress = attempts.find(item => item.status !== 'completed');
  const nextHref = inProgress ? `/campaigns/${inProgress.campaign_id}` : '/community';
  const nextTitle = inProgress ? 'Continue your campaign' : 'Explore a new challenge';
  const nextDescription = inProgress
    ? (inProgress.campaignTitle !== 'Campaign' ? inProgress.campaignTitle : 'Pick up your latest attempt where you left it.')
    : 'Find a public quiz, meet a creator and test what you know.';

  return (
    <main className="page-main dashboard-main nx-enter">
      {queryError === 'logout' && <p className="error-notice" role="alert">Sign out could not be completed. Check your connection and try again.</p>}

      <div className="dashboard-heading">
        <div className="dashboard-heading-copy">
          <span className="eyebrow">YOUR NEXORA PLAY HUB</span>
          <h1 className="page-title display">Welcome back, {firstName(profile.display_name)}.</h1>
          <p className="muted">Your next great challenge starts with one move.</p>
          <p className="dashboard-identity">@{profile.username} <span aria-hidden="true">/</span> Friend ID <strong>{profile.friend_id}</strong></p>
        </div>
        <div className="dashboard-heading-actions">
          <Link href="/arena" className="btn btn-secondary"><NexoraIcon name="trophy" size={18}/> Live Arena</Link>
          <Link href="/join" className="btn btn-secondary"><NexoraIcon name="target" size={18}/> Join with code</Link>
          <Link href="/campaigns/new" className="btn btn-primary"><NexoraIcon name="plus" size={18}/> Create campaign</Link>
        </div>
      </div>

      <section className="play-hub-feature nx-glow-frame nx-border-beam" aria-labelledby="play-hub-feature-title">
        <div className="play-hub-art" aria-hidden="true"><Image src="/art/eclipse-arena.webp" alt="" width={640} height={520} priority unoptimized /></div>
        <div className="play-hub-copy">
          <span className="play-hub-kicker"><NexoraIcon name="spark" size={15}/> YOUR NEXT MOVE</span>
          <h2 id="play-hub-feature-title" className="display">{nextTitle}</h2>
          <p>{nextDescription}</p>
          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
            <Link href={nextHref} className="btn btn-primary">{inProgress ? 'Continue playing' : 'Explore challenges'} <NexoraIcon name="arrow-up-right" size={17}/></Link>
            <Link href="/arena" className="btn btn-secondary">Open Live Arena</Link>
          </div>
        </div>
        <div className="play-hub-index" aria-hidden="true"><span>NX</span><span>01 / PLAY</span></div>
      </section>

      <SpotlightGrid className="dashboard-stat-grid">
        <article className="dashboard-stat-card nx-lift nx-spotlight-card nx-press"><span className="dashboard-stat-icon"><NexoraIcon name="layers"/></span><div><strong>{campaigns.length}</strong><span>Recent campaigns</span></div><small>Last 12</small></article>
        <article className="dashboard-stat-card nx-lift nx-spotlight-card nx-press"><span className="dashboard-stat-icon"><NexoraIcon name="users"/></span><div><strong>{friendsResult.count ?? 0}</strong><span>Friends</span></div><small>Your circle</small></article>
        <article className="dashboard-stat-card nx-lift nx-spotlight-card nx-press"><span className="dashboard-stat-icon"><NexoraIcon name="check"/></span><div><strong>{completedRecent}</strong><span>Recent completions</span></div><small>Last 8 attempts</small></article>
        <article className="dashboard-stat-card nx-lift nx-spotlight-card nx-press"><span className="dashboard-stat-icon"><NexoraIcon name="user"/></span><div><strong>{followersResult.count ?? 0}</strong><span>Followers</span></div><small>Creator reach</small></article>
      </SpotlightGrid>

      <div className="dashboard-content-grid">
        <div className="dashboard-primary-column">
          <section className="dashboard-section" aria-labelledby="dashboard-campaigns-title">
            <div className="dashboard-section-heading">
              <div><span className="eyebrow">BUILT BY YOU</span><h2 id="dashboard-campaigns-title" className="display">Your campaigns</h2></div>
              <Link href="/campaigns/new" className="text-action">Create new <NexoraIcon name="arrow-up-right" size={15}/></Link>
            </div>
            {campaigns.length ? <div className="dashboard-campaign-list nx-stagger">{campaigns.map((campaign, index) => (
              <article className="dashboard-campaign-row nx-lift" key={campaign.id}>
                <span className="dashboard-campaign-number">{String(index + 1).padStart(2, '0')}</span>
                <div className="dashboard-campaign-info">
                  <h3>{campaign.title}</h3>
                  <div className="dashboard-campaign-meta">
                    <span>{campaign.visibility.replaceAll('_', ' ')}</span>
                    <span className={`dashboard-status-pill${campaign.status === 'published' ? ' is-published' : ''}`}>{campaign.status}</span>
                    <span>{formatDate(campaign.published_at ?? campaign.created_at)}</span>
                  </div>
                </div>
                <Link href={`/campaigns/${campaign.id}`} className="dashboard-row-action" aria-label={`Open ${campaign.title}`}><NexoraIcon name="arrow-up-right" size={18}/></Link>
              </article>
            ))}</div> : <div className="dashboard-empty"><span className="dashboard-empty-symbol"><NexoraIcon name="layers" size={25}/></span><h3>Your first campaign is waiting.</h3><p>Build a quiz around something you know, then share it with your circle.</p><Link href="/campaigns/new" className="btn btn-primary">Create your first campaign</Link></div>}
          </section>

          <section className="dashboard-section dashboard-attempts-section nx-defer-render" aria-labelledby="dashboard-attempts-title">
            <div className="dashboard-section-heading">
              <div><span className="eyebrow">YOUR PLAY HISTORY</span><h2 id="dashboard-attempts-title" className="display">Recent attempts</h2></div>
              <Link href="/community" className="text-action">Explore <NexoraIcon name="arrow-up-right" size={15}/></Link>
            </div>
            {attempts.length ? <div className="dashboard-attempt-list nx-stagger">{attempts.map(item => (
              <article className="dashboard-attempt-row nx-lift" key={item.id}>
                <span className={`attempt-state-mark${item.status === 'completed' ? ' is-complete' : ''}`}><NexoraIcon name={item.status === 'completed' ? 'check' : 'clock'} size={17}/></span>
                <div className="dashboard-attempt-info"><h3>{item.campaignTitle}</h3><span>{item.status === 'completed' ? (item.result_released ? 'Completed · results released' : 'Completed · results pending') : 'In progress'}</span></div>
                <Link href={`/campaigns/${item.campaign_id}`} className="dashboard-row-action" aria-label="Open campaign"><NexoraIcon name="chevron-right" size={18}/></Link>
              </article>
            ))}</div> : <div className="dashboard-empty dashboard-empty-compact"><h3>Your play history starts here.</h3><p>Join a public campaign or use a code shared by a friend.</p><Link href="/community" className="text-action">Browse community <NexoraIcon name="arrow-up-right" size={15}/></Link></div>}
          </section>
        </div>

        <aside className="dashboard-side-column" aria-label="Quick links">
          <section className="dashboard-quick-panel">
            <span className="eyebrow">QUICK ACCESS</span>
            <h2 className="display">Make a move.</h2>
            <div className="dashboard-quick-links">
              <Link href="/arena" className="dashboard-quick-link nx-lift nx-press nx-nudge"><span className="quick-link-icon"><NexoraIcon name="trophy"/></span><span><strong>Live Arena</strong><small>Ludo, Chess, Connect 4, Matrix &amp; Reflex</small></span><NexoraIcon name="chevron-right" size={17}/></Link>
              <Link href="/join" className="dashboard-quick-link nx-lift nx-press nx-nudge"><span className="quick-link-icon"><NexoraIcon name="target"/></span><span><strong>Join a challenge</strong><small>Enter a campaign code</small></span><NexoraIcon name="chevron-right" size={17}/></Link>
              <Link href="/community" className="dashboard-quick-link nx-lift nx-press nx-nudge"><span className="quick-link-icon"><NexoraIcon name="compass"/></span><span><strong>Explore community</strong><small>Find your next quiz</small></span><NexoraIcon name="chevron-right" size={17}/></Link>
              <Link href="/friends" className="dashboard-quick-link nx-lift nx-press nx-nudge"><span className="quick-link-icon"><NexoraIcon name="users"/></span><span><strong>Grow your circle</strong><small>Friends and followers</small></span><NexoraIcon name="chevron-right" size={17}/></Link>
              <Link href="/messages" className="dashboard-quick-link nx-lift nx-press nx-nudge"><span className="quick-link-icon"><NexoraIcon name="message"/></span><span><strong>Open your inbox</strong><small>Private conversations</small></span><NexoraIcon name="chevron-right" size={17}/></Link>
            </div>
          </section>
          <section className="dashboard-creator-panel">
            <div className="dashboard-creator-art" aria-hidden="true">
              <Image src="/art/creator-studio.webp" alt="" width={240} height={180} />
            </div>
            <span className="creator-panel-mark"><NexoraIcon name="crown" size={20}/></span>
            <span className="eyebrow">CREATOR MODE</span>
            <h2 className="display">Your ideas deserve a stage.</h2>
            <p>Turn what you know into a campaign people can play and share.</p>
            <Link href="/campaigns/new" className="text-action nx-nudge">Open creator studio <NexoraIcon name="arrow-up-right" size={15} className="nx-nudge-icon"/></Link>
          </section>
        </aside>
      </div>
    </main>
  );
}
