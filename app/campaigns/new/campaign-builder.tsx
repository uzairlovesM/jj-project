'use client';
import type { FormEvent } from 'react';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { validateCampaignPayload, validateQuestionBankItem } from '@/lib/contracts.mjs';
import { ErrorNotice } from '@/components/error-notice';
import { QuestionBankPanel, type QuestionBankItem } from '@/components/question-bank-panel';
import { trackAppwriteEvent } from '@/lib/appwrite/analytics';

type QuestionType = 'single_choice' | 'multiple_select' | 'true_false' | 'short_text';
type Option = { id: string; text: string };
type Question = { localId: string; prompt: string; type: QuestionType; points: number; options: Option[]; correct: string[] };
const makeId = () => crypto.randomUUID();
const newQuestion = (): Question => ({ localId: makeId(), prompt: '', type: 'single_choice', points: 1, options: [{id:makeId(),text:''},{id:makeId(),text:''}], correct: [] });
const initialQuestion: Question = { localId: 'initial-question', prompt: '', type: 'single_choice', points: 1, options: [{id:'initial-option-1',text:''},{id:'initial-option-2',text:''}], correct: [] };

export function CampaignBuilder() {
  const formRef = useRef<HTMLFormElement>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('General knowledge');
  const [coverFileId, setCoverFileId] = useState('');
  const [coverPreview, setCoverPreview] = useState('');
  const [coverBusy, setCoverBusy] = useState(false);
  const [visibility, setVisibility] = useState('public');
  const [timeLimit, setTimeLimit] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [shuffleQuestions, setShuffleQuestions] = useState(false);
  const [shuffleOptions, setShuffleOptions] = useState(false);
  const [resultsRelease, setResultsRelease] = useState('instant');
  const [resultsReleaseAt, setResultsReleaseAt] = useState('');
  const [resultMode, setResultMode] = useState('score_only');
  const [leaderboard, setLeaderboard] = useState('creator');
  const [questions, setQuestions] = useState<Question[]>([initialQuestion]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [bankError, setBankError] = useState('');
  const [bankStatus, setBankStatus] = useState('');
  const [bankRefresh, setBankRefresh] = useState(0);
  const [savingQuestionId, setSavingQuestionId] = useState<string | null>(null);
  const [savedQuestionIds, setSavedQuestionIds] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!coverPreview) return;
    return () => URL.revokeObjectURL(coverPreview);
  }, [coverPreview]);

  function updateQuestion(localId: string, patch: Partial<Question>) {
    setQuestions(current => current.map(question => question.localId === localId ? {...question,...patch} : question));
  }
  function changeType(question: Question, type: QuestionType) {
    const options = type === 'true_false' ? [{id:'true',text:'True'},{id:'false',text:'False'}] : type === 'short_text' ? [] : question.options.length >= 2 ? question.options : [{id:makeId(),text:''},{id:makeId(),text:''}];
    updateQuestion(question.localId,{type,options,correct:[]});
  }
  function updateOption(question: Question, optionId: string, text: string) {
    updateQuestion(question.localId,{options:question.options.map(option=>option.id===optionId?{...option,text}:option)});
  }
  function toggleCorrect(question: Question, optionId: string) {
    const exists = question.correct.includes(optionId);
    const correct = question.type === 'multiple_select' ? (exists ? question.correct.filter(id=>id!==optionId) : [...question.correct,optionId]) : (exists ? [] : [optionId]);
    updateQuestion(question.localId,{correct});
  }
  async function uploadCover(file:File){setCoverBusy(true);setError('');setCoverPreview(URL.createObjectURL(file));try{const form=new FormData();form.set('file',file);const response=await fetch('/api/appwrite/campaign-cover',{method:'POST',body:form});const payload=await response.json();if(!response.ok)throw new Error(payload.error||'Cover upload failed.');setCoverFileId(payload.fileId);}catch(e){setCoverFileId('');setError(e instanceof Error?e.message:'Cover upload failed.');}finally{setCoverBusy(false);}}

  function addQuestionFromLibrary(item: QuestionBankItem) {
    if (questions.length >= 100) {
      setBankError('A campaign can contain up to 100 questions.');
      return;
    }
    const options = item.options.map(option => ({ id: makeId(), text: option.text }));
    const optionIds = new Map(item.options.map((option, index) => [option.id, options[index].id]));
    const correct = item.type === 'short_text' ? item.correct : item.correct.map(id => optionIds.get(id)).filter((id): id is string => Boolean(id));
    setQuestions(current => [...current, { localId: makeId(), prompt: item.prompt, type: item.type, points: item.points, options, correct }]);
    setBankError('');
    setBankStatus('Question added to this campaign. Review it before publishing.');
  }

  function handleBankItemDeleted(id: string) {
    setSavedQuestionIds(current => Object.fromEntries(Object.entries(current).filter(([, savedId]) => savedId !== id)));
  }

  async function saveQuestionToLibrary(question: Question) {
    if (savingQuestionId) return;
    const item = {
      id: savedQuestionIds[question.localId],
      prompt: question.prompt,
      type: question.type,
      points: question.points,
      category,
      options: question.options,
      correct: question.correct,
    };
    const validation = validateQuestionBankItem(item);
    if (Object.keys(validation).length) {
      setBankError(Object.values(validation)[0]);
      setBankStatus('');
      return;
    }
    setSavingQuestionId(question.localId);
    setBankError('');
    setBankStatus('');
    try {
      const response = await fetch('/api/question-bank', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ item }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Question could not be saved.');
      setSavedQuestionIds(current => ({ ...current, [question.localId]: payload.item.id }));
      setBankRefresh(value => value + 1);
      setBankStatus('Question saved to your private library.');
      trackAppwriteEvent('question_bank_item_saved', {
        question_type: question.type,
        category: category.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''),
      });
    } catch (caught) {
      setBankError(caught instanceof Error ? caught.message : 'Question could not be saved.');
    } finally {
      setSavingQuestionId(null);
    }
  }

  async function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || coverBusy) return;
    setError('');
    if (!title.trim()) return setError('Give your campaign a title.');
    if (questions.some(question => !question.prompt.trim() || !question.correct.length || (question.type !== 'short_text' && (question.options.length < 2 || question.options.some(option=>!option.text.trim()))))) return setError('Every question needs a prompt, at least two complete options when applicable, and one or more accepted answers.');
    const toIso = (value:string) => { if (!value) return null; const date = new Date(value); return Number.isNaN(date.getTime()) ? 'invalid' : date.toISOString(); };
    const campaignPayload = {title,description,category,visibility,cover_file_id:coverFileId||null,time_limit_seconds:timeLimit?Number(timeLimit)*60:null,starts_at:toIso(startsAt),ends_at:toIso(endsAt),shuffle_questions:shuffleQuestions,shuffle_options:shuffleOptions,results_release:resultsRelease,results_release_at:toIso(resultsReleaseAt),result_mode:resultMode,leaderboard_visibility:leaderboard};
    const questionPayload = questions.map((question,index)=>({prompt:question.prompt,type:question.type,points:question.points,position:index+1,options:question.options,correct:question.correct}));
    const validation = validateCampaignPayload(campaignPayload, questionPayload);
    if (Object.keys(validation).length) return setError(Object.values(validation)[0]);
    setBusy(true);
    try {
      const response = await fetch('/api/campaigns',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({
        campaign: campaignPayload,
        questions: questionPayload
      })});
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Campaign could not be published.');
      const campaign = payload.campaign;
      trackAppwriteEvent('campaign_published', {
        category: category.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''),
        visibility,
        question_count: questions.length,
      });
      window.location.assign(campaign.join_code ? `/campaigns/${campaign.id}?share=${encodeURIComponent(campaign.join_code)}` : `/campaigns/${campaign.id}`);
    } catch (caught) { setError(caught instanceof Error?caught.message:'Campaign could not be published.'); }
    finally { setBusy(false); }
  }

  return <form ref={formRef} onSubmit={publish} aria-busy={busy || coverBusy}>
    <div className="panel panel-pad">
      <span className="eyebrow">CAMPAIGN DETAILS</span>
      <div className="field"><label htmlFor="campaign-title">Campaign name</label><input id="campaign-title" maxLength={100} value={title} onChange={event=>setTitle(event.target.value)} placeholder="e.g. The Big General Knowledge Challenge" required /></div>
      <div className="field"><label htmlFor="campaign-description">Description</label><textarea id="campaign-description" maxLength={1000} value={description} onChange={event=>setDescription(event.target.value)} placeholder="Tell participants what this campaign is about." /></div>
      <div className="field"><label htmlFor="campaign-cover">Campaign cover image (optional)</label><input id="campaign-cover" type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={event=>{const file=event.target.files?.[0];if(file)uploadCover(file);}}/><small>JPG, PNG, WebP or AVIF · up to 10 MB · stored privately in Appwrite.</small>{coverBusy&&<small>Uploading cover…</small>}{coverPreview&&<Image src={coverPreview} alt="Campaign cover preview" width={720} height={360} unoptimized style={{width:'100%',height:190,objectFit:'cover',borderRadius:12,marginTop:8}}/>}{coverFileId&&<span className="success">Cover uploaded.</span>}</div>
      <div className="form-grid">
        <div className="field"><label htmlFor="campaign-category">Category</label><select id="campaign-category" value={category} onChange={event=>setCategory(event.target.value)}><option>General knowledge</option><option>Science</option><option>Technology</option><option>History</option><option>Education</option><option>Entertainment</option><option>Personal knowledge</option><option>Sports</option><option>Languages</option></select></div>
        <div className="field"><label htmlFor="campaign-visibility">Who can join?</label><select id="campaign-visibility" value={visibility} onChange={event=>setVisibility(event.target.value)}><option value="public">Public — community listing</option><option value="friends">Friends only</option><option value="code_only">Code only — unlisted</option></select></div>
        <div className="field"><label htmlFor="campaign-time">Time limit (minutes)</label><input id="campaign-time" type="number" min="1" max="240" value={timeLimit} onChange={event=>setTimeLimit(event.target.value)} placeholder="No time limit" /></div>
        <div className="field"><label htmlFor="campaign-start">Start time (optional)</label><input id="campaign-start" type="datetime-local" value={startsAt} onChange={event=>setStartsAt(event.target.value)} /></div>
        <div className="field"><label htmlFor="campaign-end">End time (optional)</label><input id="campaign-end" type="datetime-local" value={endsAt} onChange={event=>setEndsAt(event.target.value)} /></div>
        <div className="field"><label htmlFor="campaign-release">When to release results</label><select id="campaign-release" value={resultsRelease} onChange={event=>setResultsRelease(event.target.value)}><option value="instant">After each participant finishes</option><option value="after_all">After everyone finishes</option><option value="manual">When I release them</option><option value="scheduled">At a scheduled time</option></select></div>
        {resultsRelease==='scheduled'&&<div className="field"><label htmlFor="campaign-release-at">Release results at</label><input id="campaign-release-at" type="datetime-local" value={resultsReleaseAt} onChange={event=>setResultsReleaseAt(event.target.value)} required /></div>}
        <div className="field"><label htmlFor="campaign-result-mode">What participants can see</label><select id="campaign-result-mode" value={resultMode} onChange={event=>setResultMode(event.target.value)}><option value="score_only">Score only</option><option value="full_review">Score and answer review</option><option value="leaderboard">Score and leaderboard</option></select></div>
        <div className="field"><label htmlFor="campaign-leaderboard">Leaderboard visibility</label><select id="campaign-leaderboard" value={leaderboard} onChange={event=>setLeaderboard(event.target.value)}><option value="creator">Creator only</option><option value="participants">Participants after release</option><option value="public">Public after release</option><option value="hidden">No leaderboard</option></select></div>
      </div>
      <div style={{display:'flex',gap:22,flexWrap:'wrap',marginTop:8}}><label style={{display:'flex',gap:8,alignItems:'center',fontSize:13}}><input type="checkbox" checked={shuffleQuestions} onChange={event=>setShuffleQuestions(event.target.checked)} /> Shuffle questions</label><label style={{display:'flex',gap:8,alignItems:'center',fontSize:13}}><input type="checkbox" checked={shuffleOptions} onChange={event=>setShuffleOptions(event.target.checked)} /> Shuffle options</label></div>
    </div>
    <QuestionBankPanel onAdd={addQuestionFromLibrary} onDelete={handleBankItemDeleted} refreshKey={bankRefresh} />
    {bankError && <p className="error creator-bank-feedback" role="alert">{bankError}</p>}
    {bankStatus && <p className="success creator-bank-feedback" role="status">{bankStatus}</p>}
    <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:10,flexWrap:'wrap',margin:'34px 0 12px'}}><div><span className="eyebrow">THE QUESTIONS</span><h2 className="display" style={{fontSize:34,margin:'8px 0'}}>Build your challenge.</h2></div><span className="tag">{questions.length} question{questions.length===1?'':'s'}</span></div>
    {questions.map((question,index)=><section className="question-editor" key={question.localId}>
      <div className="question-head"><strong>QUESTION {String(index+1).padStart(2,'0')}</strong><div className="question-head-actions"><button className="btn btn-secondary" type="button" disabled={Boolean(savingQuestionId)} onClick={()=>void saveQuestionToLibrary(question)}>{savingQuestionId===question.localId?'Saving…':savedQuestionIds[question.localId]?'Update library':'Save to library'}</button>{questions.length>1&&<button className="btn btn-ghost" type="button" onClick={()=>setQuestions(current=>current.filter(item=>item.localId!==question.localId))}>Remove</button>}</div></div>
      <div className="field"><label htmlFor={`prompt-${question.localId}`}>Question prompt</label><textarea id={`prompt-${question.localId}`} maxLength={500} value={question.prompt} onChange={event=>updateQuestion(question.localId,{prompt:event.target.value})} placeholder="Write a clear question." required /></div>
      <div className="form-grid"><div className="field"><label htmlFor={`type-${question.localId}`}>Question type</label><select id={`type-${question.localId}`} value={question.type} onChange={event=>changeType(question,event.target.value as QuestionType)}><option value="single_choice">Single choice</option><option value="multiple_select">Select all that apply</option><option value="true_false">True / False</option><option value="short_text">Short text answer</option></select></div><div className="field"><label htmlFor={`points-${question.localId}`}>Points</label><input id={`points-${question.localId}`} type="number" min="1" max="100" value={question.points} onChange={event=>updateQuestion(question.localId,{points:Math.max(1,Number(event.target.value)||1)})}/></div></div>
      {question.type==='short_text'?<div className="field"><label htmlFor={`correct-${question.localId}`}>Accepted answer</label><input id={`correct-${question.localId}`} value={question.correct[0]??''} onChange={event=>updateQuestion(question.localId,{correct:event.target.value.trim()? [event.target.value.trim()]:[]})} placeholder="Exact answer (case-insensitive)"/><small>Participants can edit until final submission. Correctness is not shown while answering.</small></div>:<div><div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}><label style={{fontSize:13,color:'var(--ink-200)',fontWeight:700}}>Answer options</label><span className="subtle" style={{fontSize:11}}>Select the correct answer</span></div>{question.options.map((option,optionIndex)=><div className="option-row" key={option.id}><label className="option-label" htmlFor={`option-${question.localId}-${option.id}`}>Option {optionIndex+1}</label><input id={`correct-option-${question.localId}-${option.id}`} aria-label={`Correct option ${optionIndex+1}`} type={question.type==='multiple_select'?'checkbox':'radio'} name={`correct-${question.localId}`} checked={question.correct.includes(option.id)} onChange={()=>toggleCorrect(question,option.id)} /><label className="correct-option-label" htmlFor={`correct-option-${question.localId}-${option.id}`}>Correct</label><input id={`option-${question.localId}-${option.id}`} className="input" aria-label={`Option ${optionIndex+1}`} value={option.text} onChange={event=>updateOption(question,option.id,event.target.value)} placeholder={`Option ${optionIndex+1}`} required/><button className="icon-button" type="button" aria-label={`Remove option ${optionIndex+1}`} disabled={question.type==='true_false'||question.options.length<=2} onClick={()=>updateQuestion(question.localId,{options:question.options.filter(item=>item.id!==option.id),correct:question.correct.filter(id=>id!==option.id)})}>×</button></div>)}{question.type!=='true_false'&&<button className="btn btn-secondary" type="button" style={{minHeight:38,marginTop:8}} onClick={()=>updateQuestion(question.localId,{options:[...question.options,{id:makeId(),text:''}]})}>+ Add option</button>}</div>}
    </section>)}
    <button className="btn btn-secondary" type="button" style={{width:'100%',marginTop:8}} disabled={questions.length>=100} onClick={()=>setQuestions(current=>[...current,newQuestion()])}>+ Add another question</button>
    <div className="notice" style={{marginTop:20}}>Questions and answer keys lock automatically when the first participant starts. Correct answers stay private and are graded on the server after final submission.</div>
    {error&&<ErrorNotice message={error} onRetry={()=>formRef.current?.requestSubmit()}/>}
    <div className="form-actions"><button className="btn btn-primary" type="submit" disabled={busy||coverBusy}>{busy?'Publishing…':'Publish campaign'}</button><Link href="/dashboard" className="btn btn-secondary">Cancel</Link></div>
  </form>;
}
