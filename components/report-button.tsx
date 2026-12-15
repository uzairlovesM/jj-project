'use client';

import { useRef, useState, type FormEvent } from 'react';

export function ReportButton({ type, id, label = 'Report' }: { type: 'profile' | 'campaign' | 'message'; id: string; label?: string }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || reason.trim().length < 5 || reason.trim().length > 1000) return;
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/reports', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type, id, reason: reason.trim() }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Your report could not be submitted.');
      setStatus('Report submitted. Thank you for helping keep Nexora safe.');
      setReason('');
      dialogRef.current?.close();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Your report could not be submitted. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  return <span className="report-control">
    <button className="btn btn-ghost" type="button" onClick={() => { setError(''); dialogRef.current?.showModal(); }}>{label}</button>
    {status && <small className="subtle" role="status">{status}</small>}
    <dialog ref={dialogRef} className="report-dialog" aria-labelledby="report-dialog-title" onClose={() => setError('')}>
      <form onSubmit={submit} aria-busy={busy}>
        <span className="eyebrow">COMMUNITY SAFETY</span>
        <h2 id="report-dialog-title">Report this {type}.</h2>
        <p>Tell us what happened. Reports are reviewed privately.</p>
        <div className="field"><label htmlFor={`report-reason-${id}`}>Reason for report</label><textarea id={`report-reason-${id}`} value={reason} onChange={event => setReason(event.target.value)} minLength={5} maxLength={1000} required aria-describedby="report-reason-hint" placeholder="Describe the issue and include relevant context."/><small id="report-reason-hint">5–1,000 characters. Do not include passwords or sign-in codes.</small></div>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="form-actions"><button className="btn btn-primary" type="submit" disabled={busy || reason.trim().length < 5}>{busy ? 'Submitting…' : 'Submit report'}</button><button className="btn btn-secondary" type="button" onClick={() => dialogRef.current?.close()} disabled={busy}>Cancel</button></div>
      </form>
    </dialog>
  </span>;
}
