'use client';
import type { FormEvent } from 'react';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ErrorNotice } from '@/components/error-notice';
import { trackAppwriteEvent } from '@/lib/appwrite/analytics';

export function JoinForm({ initialCode = '', initialError = '' }: { initialCode?: string; initialError?: string }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [code, setCode] = useState(initialCode);
  const [error, setError] = useState(initialError);
  const [busy, setBusy] = useState(false);

  async function join(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/join', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }) });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Could not join.');
      trackAppwriteEvent('campaign_joined', { join_method: 'code' });
      router.push(`/campaigns/${payload.result.campaign_id}?attempt=${payload.result.attempt_id}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not join. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  return <form ref={formRef} onSubmit={join} aria-busy={busy}>
    <div className="field"><label htmlFor="join-code">Campaign code</label><input id="join-code" value={code} onChange={event => setCode(event.target.value.toUpperCase())} maxLength={12} minLength={6} placeholder="ENTER CODE" autoCapitalize="characters" autoComplete="off" required aria-describedby="join-code-hint"/><small id="join-code-hint">Enter the 6–12 character code shared by the creator.</small></div>
    <ErrorNotice message={error} onRetry={() => formRef.current?.requestSubmit()}/>
    <button className="btn btn-primary" type="submit" disabled={busy || code.trim().length < 6}>{busy ? 'Joining…' : 'Join campaign'}</button>
  </form>;
}
