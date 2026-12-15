'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createSupabaseBrowserClient } from '@/lib/supabase/browser';
import { trackAppwriteEvent } from '@/lib/appwrite/analytics';
import { NexoraIcon } from '@/components/ui/nexora-icon';

export type Option = { id: string; text: string };
export type Question = {
  id: string;
  prompt: string;
  question_type: 'single_choice' | 'multiple_select' | 'true_false' | 'short_text';
  options: Option[];
  points: number;
  position: number;
};
export type Attempt = { id: string; status: string; result_released: boolean; submitted_at: string | null; started_at: string };
export type LiveAttempt = { id: string; participant_id: string; status: string; started_at: string; [extra: string]: unknown };
export type LiveAnswer = { id: string; attempt_id: string; question_id: string; selected_options: string[] | null; updated_at: string; [extra: string]: unknown };
export type ReviewItem = {
  question_id: string;
  prompt: string;
  question_type: string;
  points: number;
  options: Option[];
  selected_options: string[];
  correct_options: string[];
  is_correct: boolean;
};
export type CreatorCampaignResult = {
  attempt_id: string;
  participant_id: string;
  status: string;
  score: number | null;
  max_score: number | null;
  correct_count: number | null;
  result_released: boolean;
};
export type LeaderboardEntry = { participant_id: string; rank: number; display_name: string; score: number; max_score: number };
export type SubmissionResult = { result_released: boolean; score: number | null; max_score: number | null };

const hash = (value: string) => {
  let result = 2166136261;
  for (let i = 0; i < value.length; i++) {
    result ^= value.charCodeAt(i);
    result = Math.imul(result, 16777619);
  }
  return result >>> 0;
};

export function CampaignPlayer({
  campaignId,
  attempt,
  questions,
  initialAnswers,
  ownerView,
  attempts = [],
  answers = [],
  participantNames = {},
  creatorResults = [],
  timeLimitSeconds = null,
  shuffleQuestions = false,
  shuffleOptions = false,
  resultData = null,
  reviewData = [],
  leaderboardData = [],
  resultMode = 'score_only',
}: {
  campaignId: string;
  attempt: Attempt | null;
  questions: Question[];
  initialAnswers: Record<string, string[]>;
  ownerView: boolean;
  attempts?: LiveAttempt[];
  answers?: LiveAnswer[];
  participantNames?: Record<string, string>;
  creatorResults?: CreatorCampaignResult[];
  timeLimitSeconds?: number | null;
  shuffleQuestions?: boolean;
  shuffleOptions?: boolean;
  resultData?: SubmissionResult | null;
  reviewData?: ReviewItem[];
  leaderboardData?: LeaderboardEntry[];
  resultMode?: string;
}) {
  const [answerMap, setAnswerMap] = useState(initialAnswers);
  const [saving, setSaving] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<SubmissionResult | null>(resultData);
  const [review, setReview] = useState<ReviewItem[]>(reviewData);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>(leaderboardData);
  const [remaining, setRemaining] = useState<number | null>(null);
  const submitted = useRef(false);

  const ordered = useMemo(() => {
    const seed = attempt?.id ?? campaignId;
    const items = [...questions];
    if (shuffleQuestions) items.sort((a, b) => hash(`${seed}:${a.id}`) - hash(`${seed}:${b.id}`));
    return items.map(question => ({
      ...question,
      options: shuffleOptions
        ? [...question.options].sort((a, b) => hash(`${seed}:${question.id}:${a.id}`) - hash(`${seed}:${question.id}:${b.id}`))
        : question.options,
    }));
  }, [questions, attempt?.id, campaignId, shuffleQuestions, shuffleOptions]);

  const answeredCount = useMemo(
    () => ordered.filter(question => (answerMap[question.id] ?? []).some(value => value.trim().length > 0)).length,
    [ordered, answerMap]
  );
  const progressPercent = ordered.length ? Math.round((answeredCount / ordered.length) * 100) : 0;

  async function save(question: Question, values: string[]) {
    setAnswerMap(current => ({ ...current, [question.id]: values }));
    setSaving(question.id);
    setError('');
    try {
      const response = await fetch(`/api/campaigns/${attempt?.id}/answers`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questionId: question.id, selectedOptions: values }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Answer not saved.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Answer not saved.');
    } finally {
      setSaving('');
    }
  }

  async function submit(autoSubmit = false) {
    if (!attempt || submitted.current) return;
    submitted.current = true;
    setSubmitting(true);
    setError('');
    try {
      if (!autoSubmit) {
        for (const question of questions) {
          const values = answerMap[question.id] ?? [];
          const saved = await fetch(`/api/campaigns/${attempt.id}/answers`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ questionId: question.id, selectedOptions: values }),
          });
          const savePayload = await saved.json();
          if (!saved.ok) {
            if (String(savePayload.error ?? '').toLowerCase().includes('time limit expired')) break;
            throw new Error(savePayload.error || 'One or more answers could not be saved.');
          }
        }
      }
      const response = await fetch(`/api/campaigns/${attempt.id}/submit`, { method: 'POST' });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Submission failed.');
      trackAppwriteEvent('campaign_attempt_submitted', { auto_submitted: autoSubmit });
      setResult(payload.result);
      setSubmitting(false);
      if (payload.result?.result_released && resultMode === 'full_review') {
        const reviewResponse = await fetch(`/api/campaigns/${campaignId}/review?attempt=${attempt.id}`);
        const reviewPayload = await reviewResponse.json();
        if (reviewResponse.ok && Array.isArray(reviewPayload.review)) setReview(reviewPayload.review);
      }
      if (payload.result?.result_released && resultMode === 'leaderboard') {
        const leaderboardResponse = await fetch(`/api/campaigns/${campaignId}/leaderboard`);
        const leaderboardPayload = await leaderboardResponse.json();
        if (leaderboardResponse.ok && Array.isArray(leaderboardPayload.leaderboard)) setLeaderboard(leaderboardPayload.leaderboard);
      }
    } catch (e) {
      submitted.current = false;
      setSubmitting(false);
      setError(e instanceof Error ? e.message : 'Submission failed.');
    }
  }

  const submitRef = useRef(submit);
  useEffect(() => {
    submitRef.current = submit;
  });

  useEffect(() => {
    if (!attempt || attempt.status !== 'in_progress' || !timeLimitSeconds) return;
    const deadline = new Date(attempt.started_at).getTime() + timeLimitSeconds * 1000;
    const update = () => {
      const seconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setRemaining(seconds);
      if (seconds === 0) submitRef.current(true);
    };
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [attempt, timeLimitSeconds]);

  if (ownerView) {
    return (
      <CreatorMonitor
        campaignId={campaignId}
        attempts={attempts}
        answers={answers}
        questions={questions}
        participantNames={participantNames}
        creatorResults={creatorResults}
      />
    );
  }
  if (!attempt) return <div className="notice">Join this campaign to begin. Your progress will be saved automatically.</div>;

  if (attempt.status === 'completed' || result) {
    const released = result?.result_released ?? attempt.result_released;
    const score = result?.score;
    const max = result?.max_score;
    const scoreRatio = released && typeof score === 'number' && typeof max === 'number' && max > 0 ? Math.round((score / max) * 100) : null;

    return (
      <section className="panel panel-pad player-result-panel">
        <span className="eyebrow">SUBMISSION RECEIVED</span>
        <h2 className="display" style={{ fontSize: 38 }}>You have finished.</h2>
        {released ? (
          <div className="player-score-summary">
            <p className="muted">
              Your score: <strong className="mono" style={{ color: 'var(--gold-400)', fontSize: 26 }}>{score} / {max}</strong>
              {scoreRatio !== null && <span className="tag" style={{ marginLeft: 10 }}>{scoreRatio}%</span>}
            </p>
            {scoreRatio !== null && (
              <div className="player-progress-track" role="progressbar" aria-label="Score percentage" aria-valuemin={0} aria-valuemax={100} aria-valuenow={scoreRatio}>
                <span style={{ width: `${scoreRatio}%` }} />
              </div>
            )}
          </div>
        ) : (
          <p className="muted">Your answers are saved. The creator has not released the results yet.</p>
        )}

        {released && leaderboard.length > 0 && (
          <div style={{ marginTop: 24 }}>
            <h3 className="display" style={{ fontSize: 27 }}>Leaderboard</h3>
            <div className="campaign-list" style={{ marginTop: 12 }}>
              {leaderboard.map(item => (
                <div className="campaign-row" key={item.participant_id}>
                  <strong>#{item.rank} · {item.display_name}</strong>
                  <span className="tag">{item.score}/{item.max_score}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {released && review.length > 0 && (
          <div style={{ marginTop: 24 }}>
            <h3 className="display" style={{ fontSize: 27 }}>Answer review</h3>
            {review.map((item, index) => {
              const selected =
                item.question_type === 'short_text'
                  ? item.selected_options
                  : item.options.filter(option => item.selected_options.includes(option.id)).map(option => option.text);
              const correct =
                item.question_type === 'short_text'
                  ? item.correct_options
                  : item.options.filter(option => item.correct_options.includes(option.id)).map(option => option.text);
              return (
                <article className="question-editor" key={item.question_id}>
                  <div className="question-head">
                    <strong>QUESTION {index + 1}</strong>
                    <span className={`tag${item.is_correct ? ' is-correct' : ''}`}>{item.is_correct ? 'Correct' : 'Incorrect'}</span>
                  </div>
                  <h4>{item.prompt}</h4>
                  <p className="muted" style={{ fontSize: 13 }}>Your answer: {selected.join(', ') || 'No answer'}</p>
                  <p className="success" style={{ fontSize: 13 }}>Correct answer: {correct.join(', ')}</p>
                </article>
              );
            })}
          </div>
        )}
      </section>
    );
  }

  return (
    <div className="panel panel-pad">
      <div className="player-header-bar">
        <div>
          <span className="eyebrow">YOUR ATTEMPT</span>
          <p className="subtle player-progress-label">{answeredCount} of {ordered.length} answered ({progressPercent}%)</p>
        </div>
        <div className="player-header-badges">
          {remaining !== null && (
            <span className={`tag mono player-timer-pill${remaining <= 60 ? ' is-urgent' : ''}`}>
              <NexoraIcon name="clock" size={13} /> {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')}
            </span>
          )}
          <span className="tag">Auto-save on</span>
        </div>
      </div>

      <div className="player-progress-track" role="progressbar" aria-label="Attempt progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progressPercent}>
        <span style={{ width: `${progressPercent}%` }} />
      </div>

      {ordered.map((question, index) => (
        <section className="question-editor" key={question.id}>
          <span className="subtle" style={{ fontSize: 11, letterSpacing: '.12em' }}>
            QUESTION {index + 1} · {question.points} POINT{question.points === 1 ? '' : 'S'}
          </span>
          <h3 style={{ fontSize: 20, margin: '10px 0 17px' }}>{question.prompt}</h3>
          {question.question_type === 'short_text' ? (
            <div className="field">
              <label htmlFor={`answer-${question.id}`}>Your answer</label>
              <input
                id={`answer-${question.id}`}
                value={answerMap[question.id]?.[0] ?? ''}
                onChange={event =>
                  setAnswerMap(current => ({
                    ...current,
                    [question.id]: event.target.value ? [event.target.value] : [],
                  }))
                }
                onBlur={event => save(question, event.target.value ? [event.target.value] : [])}
              />
            </div>
          ) : (
            question.options.map(option => {
              const checked = (answerMap[question.id] ?? []).includes(option.id);
              return (
                <label key={option.id} className={`answer-line player-option-card${checked ? ' is-selected' : ''}`}>
                  <input
                    type={question.question_type === 'multiple_select' ? 'checkbox' : 'radio'}
                    name={`question-${question.id}`}
                    checked={checked}
                    onChange={event => {
                      const current = answerMap[question.id] ?? [];
                      const values =
                        question.question_type === 'multiple_select'
                          ? event.target.checked
                            ? [...current, option.id]
                            : current.filter(id => id !== option.id)
                          : [option.id];
                      save(question, values);
                    }}
                  />
                  <span className="answer-label">{option.text}</span>
                </label>
              );
            })
          )}
          {saving === question.id && <small className="subtle">Saving…</small>}
        </section>
      ))}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="form-actions">
        <button className="btn btn-primary" onClick={() => submit()} disabled={submitting || saving !== ''}>
          {submitting ? 'Submitting…' : 'Submit final answers'}
        </button>
        <span className="subtle" style={{ fontSize: 12 }}>You can edit answers until you submit. Correctness stays hidden.</span>
      </div>
    </div>
  );
}

function CreatorMonitor({
  campaignId,
  attempts,
  answers,
  questions,
  participantNames,
  creatorResults,
}: {
  campaignId: string;
  attempts: LiveAttempt[];
  answers: LiveAnswer[];
  questions: Question[];
  participantNames: Record<string, string>;
  creatorResults: CreatorCampaignResult[];
}) {
  const [liveAttempts, setLiveAttempts] = useState(attempts);
  const [liveAnswers, setLiveAnswers] = useState(answers);
  const [liveResults, setLiveResults] = useState(creatorResults);
  const [releaseState, setReleaseState] = useState('');

  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    const channel = supabase
      .channel(`campaign-${campaignId}-monitor`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'nexora_campaign_attempts', filter: `campaign_id=eq.${campaignId}` },
        (payload: { new: Record<string, unknown>; old: Record<string, unknown>; eventType: string }) => {
          const row = payload.new as unknown as LiveAttempt;
          if (!row?.id) return;
          setLiveAttempts(current =>
            current.some(item => item.id === row.id) ? current.map(item => (item.id === row.id ? { ...item, ...row } : item)) : [row, ...current]
          );
          if (row.status === 'completed') {
            void (async () => {
              const { data: latestResults } = await supabase.rpc('get_creator_campaign_results', { p_campaign_id: campaignId });
              if (Array.isArray(latestResults)) setLiveResults(latestResults as CreatorCampaignResult[]);
            })();
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'nexora_campaign_answers' },
        (payload: { new: Record<string, unknown>; old: Record<string, unknown>; eventType: string }) => {
          const row = (payload.new ?? payload.old) as unknown as LiveAnswer;
          if (!row?.id) return;
          setLiveAnswers(current =>
            payload.eventType === 'DELETE'
              ? current.filter(item => item.id !== row.id)
              : current.some(item => item.id === row.id)
              ? current.map(item => (item.id === row.id ? { ...item, ...row } : item))
              : [row, ...current].slice(0, 100)
          );
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [campaignId]);

  async function release() {
    setReleaseState('Releasing…');
    const response = await fetch(`/api/campaigns/${campaignId}/release`, { method: 'POST' });
    const payload = await response.json();
    if (response.ok) {
      const latest = await getSupabaseResults();
      setLiveResults(latest);
      setReleaseState(`${payload.released} results released.`);
    } else setReleaseState(payload.error || 'Release failed.');
  }

  async function getSupabaseResults() {
    const supabase = createSupabaseBrowserClient();
    const { data } = await supabase.rpc('get_creator_campaign_results', { p_campaign_id: campaignId });
    return Array.isArray(data) ? (data as CreatorCampaignResult[]) : [];
  }

  const questionMap = new Map(questions.map(question => [question.id, question]));
  const attemptMap = new Map<string, LiveAttempt>(liveAttempts.map(item => [item.id, item] as const));

  return (
    <section className="panel panel-pad">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <div>
          <span className="eyebrow">LIVE CREATOR VIEW</span>
          <h2 className="display" style={{ fontSize: 32, margin: '8px 0' }}>Participant activity</h2>
        </div>
        <span className="tag">{liveAttempts.length} joined</span>
      </div>
      <div className="campaign-list" style={{ marginTop: 20 }}>
        {liveAttempts.length === 0 ? (
          <div className="empty-state">
            <h3>Waiting for participants.</h3>
            <p>As soon as someone starts, their progress and answers will appear here.</p>
          </div>
        ) : (
          liveAttempts.map(item => (
            <article className="campaign-row" key={item.id}>
              <div>
                <h3>{participantNames[item.participant_id] ?? `Participant ${item.participant_id.slice(0, 8)}`}</h3>
                <div className="campaign-meta">
                  <span>{item.status === 'completed' ? 'Completed' : 'In progress'}</span>
                  <span>{new Date(item.started_at).toLocaleString()}</span>
                </div>
              </div>
              {item.status === 'completed' && (
                <span className="tag">
                  {(() => {
                    const result = liveResults.find(value => value.attempt_id === item.id);
                    return result ? `${result.score}/${result.max_score}` : 'Completed';
                  })()}
                </span>
              )}
            </article>
          ))
        )}
      </div>
      <div style={{ marginTop: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <h3 style={{ fontSize: 15 }}>Live answers</h3>
          <span className="subtle" style={{ fontSize: 11 }}>Updates as participants answer</span>
        </div>
        {liveAnswers.length === 0 ? (
          <p className="muted" style={{ fontSize: 13 }}>No answers have been submitted yet.</p>
        ) : (
          liveAnswers.slice(0, 40).map(answer => {
            const question = questionMap.get(answer.question_id);
            const attempt = attemptMap.get(answer.attempt_id);
            const chosen =
              question?.question_type === 'short_text'
                ? answer.selected_options?.[0]
                : question?.options
                    ?.filter(option => answer.selected_options?.includes(option.id))
                    .map(option => option.text)
                    .join(', ');
            return (
              <div key={answer.id} className="campaign-row" style={{ marginTop: 8 }}>
                <div>
                  <strong style={{ fontSize: 13 }}>{(attempt?.participant_id ? participantNames[attempt.participant_id] : undefined) ?? 'Participant'}</strong>
                  <p className="muted" style={{ fontSize: 12, margin: '4px 0' }}>{question?.prompt ?? 'Question'}</p>
                  <span style={{ fontSize: 13 }}>{chosen || 'No answer'}</span>
                </div>
                <span className="subtle" style={{ fontSize: 10 }}>{new Date(answer.updated_at).toLocaleTimeString()}</span>
              </div>
            );
          })
        )}
      </div>
      <div style={{ marginTop: 25, display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <button className="btn btn-primary" onClick={release}>Release results now</button>
        {releaseState && <span className="subtle" style={{ fontSize: 12 }} role="status">{releaseState}</span>}
      </div>
    </section>
  );
}
