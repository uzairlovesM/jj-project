import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { CampaignPlayer, type SubmissionResult, type ReviewItem, type LeaderboardEntry, type LiveAttempt, type LiveAnswer, type CreatorCampaignResult } from './components/campaign-player';
import { StartAttempt } from './components/start-attempt';
import { JoinForm } from '@/app/join/join-form';
import { CopyButton } from '@/components/copy-button';
import { ReportButton } from '@/components/report-button';

export default async function CampaignPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ attempt?: string; code?: string; share?: string }> }) {
  const { id } = await params;
  const query = await searchParams;
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const { data: onboarding, error: onboardingError } = await supabase.from('nexora_profiles').select('onboarding_completed').eq('id', user.id).maybeSingle();
  if (onboardingError) throw new Error('Campaign could not be loaded.');
  if (!onboarding?.onboarding_completed) redirect('/onboarding');

  const campaignQuery = await supabase.from('nexora_campaigns').select('*').eq('id', id).maybeSingle();
  if (campaignQuery.error) throw new Error('Campaign could not be loaded.');
  if (!campaignQuery.data) {
    let accessError = '';
    if (query.code) {
      const { data, error } = await supabase.rpc('start_campaign_attempt', { p_campaign_id: id, p_join_code: query.code });
      if (!error && data?.attempt_id) redirect(`/campaigns/${id}?attempt=${data.attempt_id}`);
      accessError = 'That code could not be accepted. Check it and try again. Friends-only access still requires an accepted friendship.';
    }
    return <main className="page-main"><section className="panel panel-pad"><span className="eyebrow">CAMPAIGN ACCESS</span><h1 className="display page-title">Enter your invitation code.</h1><p className="muted">This campaign is unlisted. Use the code shared by its creator.</p><JoinForm initialCode={query.code ?? ''} initialError={accessError}/></section></main>;
  }
  const campaign = campaignQuery.data;
  const [ownAttemptResult, questionsResult] = await Promise.all([
    supabase.from('nexora_campaign_attempts').select('*').eq('campaign_id', id).eq('participant_id', user.id).maybeSingle(),
    supabase.from('nexora_campaign_questions').select('id,prompt,question_type,options,points,position').eq('campaign_id', id).order('position'),
  ]);
  if (ownAttemptResult.error || questionsResult.error) throw new Error('Campaign questions could not be loaded.');
  const ownAttempt = ownAttemptResult.data;
  const selectedAttemptResult = query.attempt ? await supabase.from('nexora_campaign_attempts').select('*').eq('id', query.attempt).eq('campaign_id', id).eq('participant_id', user.id).maybeSingle() : { data: ownAttempt, error: null };
  if (selectedAttemptResult.error) throw new Error('Your campaign attempt could not be loaded.');
  const attempt = selectedAttemptResult.data ?? ownAttempt;
  const questions = questionsResult.data ?? [];
  let answerRows: { question_id: string; selected_options: string[] }[] = [];
  if (attempt) {
    const result = await supabase.from('nexora_campaign_answers').select('question_id,selected_options').eq('attempt_id', attempt.id);
    if (result.error) throw new Error('Saved answers could not be loaded.');
    answerRows = result.data ?? [];
  }
  const initialAnswers = Object.fromEntries(answerRows.map(row => [row.question_id, row.selected_options]));
  const ownerView = campaign.owner_id === user.id;
  let resultData: SubmissionResult | null = null;
  let reviewData: ReviewItem[] = [];
  let leaderboardData: LeaderboardEntry[] = [];
  if (attempt?.status === 'completed') {
    const result = await supabase.rpc('get_campaign_result', { p_attempt_id: attempt.id });
    if (result.error) throw new Error('Campaign results could not be loaded.');
    resultData = result.data;
    if (resultData?.result_released && campaign.result_mode === 'full_review') {
      const review = await supabase.rpc('get_campaign_review', { p_attempt_id: attempt.id });
      if (review.error) throw new Error('The campaign review could not be loaded.');
      reviewData = review.data ?? [];
    }
    if (resultData?.result_released && campaign.result_mode === 'leaderboard') {
      const leaderboard = await supabase.rpc('get_campaign_leaderboard', { p_campaign_id: id });
      if (leaderboard.error) throw new Error('The campaign leaderboard could not be loaded.');
      leaderboardData = leaderboard.data ?? [];
    }
  }
  let creatorAttempts: LiveAttempt[] = [];
  let creatorAnswers: LiveAnswer[] = [];
  let creatorResults: CreatorCampaignResult[] = [];
  let participantNames: Record<string, string> = {};
  if (ownerView) {
    const attempts = await supabase.from('nexora_campaign_attempts').select('*').eq('campaign_id', id).order('started_at', { ascending: false });
    if (attempts.error) throw new Error('Participant attempts could not be loaded.');
    creatorAttempts = attempts.data ?? [];
    const attemptIds = creatorAttempts.map(row => row.id);
    const participantIds = [...new Set(creatorAttempts.map(row => row.participant_id))];
    if (attemptIds.length) {
      const answers = await supabase.from('nexora_campaign_answers').select('*').in('attempt_id', attemptIds).order('updated_at', { ascending: false }).limit(100);
      if (answers.error) throw new Error('Participant answers could not be loaded.');
      creatorAnswers = answers.data ?? [];
    }
    if (participantIds.length) {
      const people = await supabase.from('nexora_profiles').select('id,display_name').in('id', participantIds);
      if (people.error) throw new Error('Participant profiles could not be loaded.');
      participantNames = Object.fromEntries((people.data ?? []).map(person => [person.id, person.display_name]));
    }
    const results = await supabase.rpc('get_creator_campaign_results', { p_campaign_id: id });
    if (results.error) throw new Error('Creator results could not be loaded.');
    creatorResults = results.data ?? [];
  }

  return <main className="page-main"><div className="campaign-heading"><Link href="/dashboard" className="subtle" style={{ fontSize: 13 }}>← Dashboard</Link><div className="campaign-heading-content"><div><span className="eyebrow">{campaign.category} · {campaign.visibility.replace('_', ' ')}</span><h1 className="page-title display">{campaign.title}</h1>{campaign.cover_file_id && <Image src={`/api/campaign-cover/${campaign.cover_file_id}?campaign=${id}`} alt={`${campaign.title} cover`} width={1200} height={480} unoptimized className="campaign-detail-cover"/>}<p className="muted campaign-long-description">{campaign.description}</p><div className="campaign-detail-actions">{!ownerView && <ReportButton type="campaign" id={campaign.id} label="Report campaign"/>}</div><div className="campaign-meta"><span>{questions.length} questions</span><span>{campaign.time_limit_seconds ? `${Math.round(campaign.time_limit_seconds / 60)} minute limit` : 'No time limit'}</span><span>Results: {campaign.results_release.replace('_', ' ')}</span></div></div>{!ownerView && !attempt && campaign.visibility !== 'code_only' && <StartAttempt campaignId={id}/>}</div></div>
    {ownerView && query.share && <section className="panel panel-pad invitation-panel"><span className="eyebrow">CAMPAIGN INVITATION</span><h2 className="display invitation-title">Share this join code.</h2><div className="invitation-row"><strong className="mono invitation-code">{query.share}</strong><CopyButton value={query.share} label="Copy code"/><CopyButton value={`${process.env.NEXT_PUBLIC_APP_URL ?? 'https://nexora-xi-pied.vercel.app'}/join?code=${query.share}`} label="Copy invite link"/></div><p className="subtle invitation-note">For Friends-only campaigns, the code does not bypass the accepted-friend requirement.</p></section>}
    {ownerView ? <CampaignPlayer campaignId={id} attempt={null} questions={questions} initialAnswers={{}} ownerView attempts={creatorAttempts} answers={creatorAnswers} participantNames={participantNames} creatorResults={creatorResults}/> : <CampaignPlayer campaignId={id} attempt={attempt} questions={questions} initialAnswers={initialAnswers} ownerView={false} resultData={resultData} reviewData={reviewData} leaderboardData={leaderboardData} resultMode={campaign.result_mode} timeLimitSeconds={campaign.time_limit_seconds} shuffleQuestions={campaign.shuffle_questions} shuffleOptions={campaign.shuffle_options}/>}
    {!ownerView && campaign.visibility === 'code_only' && !attempt && <section className="panel panel-pad invitation-code-panel"><h2 className="display invitation-title">Join with a code</h2><JoinForm/></section>}
  </main>;
}
