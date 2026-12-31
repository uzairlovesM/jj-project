'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ErrorNotice } from '@/components/error-notice';

export type FirebaseLinkState = {
  isLinked: boolean;
  linkedUidPreview: string | null;
  hasFirebaseSession: boolean;
  firebaseEmail: string | null;
  firebaseEmailVerified: boolean;
};

export function FirebaseLinkCard({ initial }: { initial: FirebaseLinkState }) {
  const router = useRouter();
  const [linked, setLinked] = useState(initial.isLinked);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function handleLink() {
    if (busy || linked) return;
    setBusy(true);
    setError('');
    setMessage('');

    try {
      const response = await fetch('/api/auth/firebase/link-profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        linked?: boolean;
        error?: string;
      };

      if (!response.ok || !payload.linked) {
        throw new Error(payload.error || 'Could not link Firebase account right now.');
      }

      setLinked(true);
      setMessage('Your Nexora profile is now linked to Firebase Auth.');
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : 'Could not link Firebase account. Check your connection and try again.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel panel-pad" style={{ marginTop: 20 }} aria-labelledby="firebase-link-heading">
      <span className="eyebrow">ACCOUNT SECURITY · FIREBASE AUTH</span>
      <h2 id="firebase-link-heading" className="display" style={{ marginTop: 6, marginBottom: 8 }}>
        Firebase Auth link
      </h2>

      {linked ? (
        <>
          <p className="success" role="status">
            Linked to Firebase Auth
            {initial.linkedUidPreview ? ` (${initial.linkedUidPreview})` : ''}.
          </p>
          <p className="muted" style={{ marginTop: 8 }}>
            Your existing Nexora username, Friend ID, campaigns, and friends stay connected when you sign in with Firebase.
          </p>
          {message && <p className="muted" style={{ marginTop: 6 }}>{message}</p>}
        </>
      ) : initial.hasFirebaseSession ? (
        <>
          <p className="muted">
            You have an active Firebase session
            {initial.firebaseEmail ? ` (${initial.firebaseEmail})` : ''}
            {' · '}
            {initial.firebaseEmailVerified ? 'Email verified' : 'Email verification pending'}.
          </p>
          <p className="muted" style={{ marginTop: 8 }}>
            Link it now so Firebase Auth recognizes your existing Nexora profile, username, and Friend ID.
          </p>
          <ErrorNotice message={error} onRetry={handleLink} />
          <div className="form-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleLink}
              disabled={busy}
            >
              {busy ? 'Linking…' : 'Link Firebase Account'}
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="muted">
            Connect your existing Nexora profile to Firebase Auth for unified sign-in across the dashboard and upcoming features.
          </p>
          <div className="form-actions">
            <Link href="/login" className="btn btn-secondary">
              Sign in with Firebase first
            </Link>
          </div>
        </>
      )}
    </section>
  );
}
