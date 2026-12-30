'use client';

import { useState, useEffect, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { firebasePublicConfig } from '@/lib/firebase/config';

type Mode = 'signin' | 'signup' | 'otp' | 'reset';

const FIREBASE_AUTH_BASE = 'https://identitytoolkit.googleapis.com/v1';

function mapFirebaseError(rawCode: string, mode: Mode): string {
  if (mode === 'signin') {
    if (
      rawCode.includes('INVALID_LOGIN_CREDENTIALS') ||
      rawCode.includes('EMAIL_NOT_FOUND') ||
      rawCode.includes('INVALID_PASSWORD')
    ) {
      return 'Invalid email or password. Please try again.';
    }
  }
  if (rawCode.includes('TOO_MANY_ATTEMPTS_TRY_LATER')) {
    return 'Too many attempts. Please wait a few minutes and try again.';
  }
  if (rawCode.includes('INVALID_EMAIL')) {
    return 'Please enter a valid email address.';
  }
  if (rawCode.includes('WEAK_PASSWORD')) {
    return 'Password must be at least 6 characters long.';
  }
  if (rawCode.includes('EMAIL_EXISTS')) {
    return 'Unable to create account with these details. Try signing in instead.';
  }
  if (rawCode.includes('USER_DISABLED')) {
    return 'This account has been disabled. Contact support for help.';
  }
  return 'Authentication could not be completed. Please try again.';
}

export function FirebaseEmailForm() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  async function sendSixDigitOtp(targetEmail: string): Promise<boolean> {
    const otpRes = await fetch('/api/auth/otp/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ email: targetEmail }),
    });
    const otpData = (await otpRes.json().catch(() => null)) as {
      error?: string;
      cooldownSeconds?: number;
    } | null;
    if (!otpRes.ok) {
      setError(otpData?.error ?? 'Could not send 6-digit verification code.');
      return false;
    }
    setCooldown(otpData?.cooldownSeconds ?? 60);
    setNotice('A 6-digit verification code has been sent to your email.');
    return true;
  }

  async function completeFirebaseAuth(endpoint: 'accounts:signUp' | 'accounts:signInWithPassword', targetEmail: string) {
    const apiKey = encodeURIComponent(firebasePublicConfig.apiKey);
    const authRes = await fetch(`${FIREBASE_AUTH_BASE}/${endpoint}?key=${apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: targetEmail,
        password,
        returnSecureToken: true,
      }),
    });

    const authData = (await authRes.json().catch(() => null)) as {
      idToken?: string;
      error?: { message?: string };
    } | null;

    if (!authRes.ok || !authData?.idToken) {
      setError(mapFirebaseError(authData?.error?.message ?? '', endpoint === 'accounts:signUp' ? 'signup' : 'signin'));
      return false;
    }

    const sessionRes = await fetch('/api/auth/firebase/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ idToken: authData.idToken }),
    });

    if (!sessionRes.ok) {
      const sessionErr = (await sessionRes.json().catch(() => null)) as { error?: string } | null;
      setError(sessionErr?.error ?? 'Could not start a secure session. Please try again.');
      return false;
    }

    setPassword('');
    setOtpCode('');
    router.replace('/dashboard');
    router.refresh();
    return true;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }

    setPending(true);
    try {
      const apiKey = encodeURIComponent(firebasePublicConfig.apiKey);

      if (mode === 'reset') {
        const res = await fetch(`${FIREBASE_AUTH_BASE}/accounts:sendOobCode?key=${apiKey}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ requestType: 'PASSWORD_RESET', email: trimmedEmail }),
        });
        if (!res.ok) {
          const data = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
          setError(mapFirebaseError(data?.error?.message ?? '', mode));
          return;
        }
        setNotice('If an account exists for that email, a password reset link has been sent.');
        return;
      }

      if (mode === 'otp') {
        const cleanedCode = otpCode.replace(/\D/g, '').slice(0, 6);
        if (cleanedCode.length !== 6) {
          setError('Please enter the 6-digit verification code.');
          return;
        }
        const verifyRes = await fetch('/api/auth/otp/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ email: trimmedEmail, code: cleanedCode }),
        });
        const verifyData = (await verifyRes.json().catch(() => null)) as {
          verified?: boolean;
          error?: string;
        } | null;
        if (!verifyRes.ok || !verifyData?.verified) {
          setError(verifyData?.error ?? 'Verification code is invalid.');
          return;
        }
        await completeFirebaseAuth('accounts:signUp', trimmedEmail);
        return;
      }

      if (password.length < 6) {
        setError('Password must be at least 6 characters long.');
        return;
      }

      if (mode === 'signup') {
        const sent = await sendSixDigitOtp(trimmedEmail);
        if (sent) setMode('otp');
        return;
      }

      await completeFirebaseAuth('accounts:signInWithPassword', trimmedEmail);
    } catch {
      setError('Network error. Please check your connection and try again.');
    } finally {
      setPending(false);
    }
  }

  return (
    <div style={{ width: '100%', display: 'grid', gap: '0.75rem' }}>
      {mode !== 'otp' && (
        <div
          role="tablist"
          aria-label="Email authentication mode"
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 4,
            padding: 4,
            borderRadius: 12,
            background: 'rgba(255,255,255,0.04)',
            border: '1px solid rgba(255,255,255,0.09)',
          }}
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signin'}
            onClick={() => { setMode('signin'); setError(null); setNotice(null); }}
            style={{
              padding: '0.45rem 0.65rem',
              borderRadius: 9,
              border: 'none',
              cursor: 'pointer',
              fontSize: 12,
              fontWeight: 600,
              background: mode === 'signin' ? 'rgba(230,193,90,0.18)' : 'transparent',
              color: mode === 'signin' ? '#f5dc93' : 'rgba(255,255,255,0.68)',
            }}
          >
            Sign in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signup'}
            onClick={() => { setMode('signup'); setError(null); setNotice(null); }}
            style={{
              padding: '0.45rem 0.65rem',
              borderRadius: 9,
              border: 'none',
              cursor: 'pointer',
              fontSize: 12,
              fontWeight: 600,
              background: mode === 'signup' ? 'rgba(230,193,90,0.18)' : 'transparent',
              color: mode === 'signup' ? '#f5dc93' : 'rgba(255,255,255,0.68)',
            }}
          >
            Create account
          </button>
        </div>
      )}

      {error && (
        <div className="error-notice" role="alert" style={{ padding: '0.55rem 0.75rem', fontSize: 12 }}>
          <span className="error-notice-icon" aria-hidden="true">!</span>
          <p>{error}</p>
        </div>
      )}

      {notice && (
        <div
          role="status"
          style={{
            padding: '0.55rem 0.75rem',
            borderRadius: 10,
            fontSize: 12,
            background: 'rgba(16,185,129,0.14)',
            border: '1px solid rgba(16,185,129,0.35)',
            color: '#a7f3d0',
          }}
        >
          {notice}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate style={{ display: 'grid', gap: '0.6rem' }}>
        {mode === 'otp' ? (
          <label style={{ display: 'grid', gap: 6, fontSize: 12, color: 'rgba(255,255,255,0.82)', textAlign: 'center' }}>
            <span>Enter 6-digit code sent to <strong style={{ color: '#f5dc93' }}>{email}</strong></span>
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="000000"
              disabled={pending}
              style={{
                width: '100%',
                padding: '0.8rem',
                borderRadius: 12,
                border: '1px solid rgba(230,193,90,0.45)',
                background: 'rgba(12,10,19,0.9)',
                color: '#f5dc93',
                fontSize: 24,
                fontWeight: 800,
                textAlign: 'center',
                letterSpacing: '0.35em',
                fontVariantNumeric: 'tabular-nums',
                outline: 'none',
              }}
            />
          </label>
        ) : (
          <>
            <label style={{ display: 'grid', gap: 4, fontSize: 12, color: 'rgba(255,255,255,0.78)' }}>
              <span>Email</span>
              <input
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                disabled={pending}
                style={{
                  width: '100%',
                  padding: '0.62rem 0.8rem',
                  borderRadius: 10,
                  border: '1px solid rgba(255,255,255,0.14)',
                  background: 'rgba(12,10,19,0.8)',
                  color: '#f8fafc',
                  fontSize: 14,
                  outline: 'none',
                }}
              />
            </label>

            {mode !== 'reset' && (
              <label style={{ display: 'grid', gap: 4, fontSize: 12, color: 'rgba(255,255,255,0.78)' }}>
                <span>Password</span>
                <input
                  type="password"
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  disabled={pending}
                  style={{
                    width: '100%',
                    padding: '0.62rem 0.8rem',
                    borderRadius: 10,
                    border: '1px solid rgba(255,255,255,0.14)',
                    background: 'rgba(12,10,19,0.8)',
                    color: '#f8fafc',
                    fontSize: 14,
                    outline: 'none',
                  }}
                />
              </label>
            )}
          </>
        )}

        <button
          type="submit"
          disabled={pending}
          className="nx-press"
          style={{
            marginTop: 2,
            width: '100%',
            padding: '0.7rem 1rem',
            borderRadius: 12,
            border: '1px solid rgba(230,193,90,0.42)',
            background: 'rgba(230,193,90,0.14)',
            color: '#f5dc93',
            fontWeight: 600,
            fontSize: 13.5,
            cursor: pending ? 'wait' : 'pointer',
            opacity: pending ? 0.72 : 1,
          }}
        >
          {pending
            ? 'Verifying…'
            : mode === 'otp'
              ? 'Verify code & create account'
              : mode === 'signup'
                ? 'Send 6-digit code'
                : mode === 'reset'
                  ? 'Send reset link'
                  : 'Sign in with Email'}
        </button>
      </form>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        {mode === 'otp' ? (
          <>
            <button
              type="button"
              onClick={() => { setMode('signup'); setOtpCode(''); setError(null); setNotice(null); }}
              style={{ background: 'none', border: 'none', padding: 0, fontSize: 12, color: 'rgba(255,255,255,0.6)', cursor: 'pointer' }}
            >
              Change email
            </button>
            <button
              type="button"
              disabled={pending || cooldown > 0}
              onClick={async () => {
                setError(null);
                setPending(true);
                await sendSixDigitOtp(email.trim().toLowerCase());
                setPending(false);
              }}
              style={{
                background: 'none',
                border: 'none',
                padding: 0,
                fontSize: 12,
                color: cooldown > 0 ? 'rgba(255,255,255,0.45)' : 'rgba(230,193,90,0.88)',
                cursor: cooldown > 0 ? 'not-allowed' : 'pointer',
              }}
            >
              {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
            </button>
          </>
        ) : (
          <div style={{ marginLeft: 'auto' }}>
            <button
              type="button"
              onClick={() => {
                setMode(mode === 'reset' ? 'signin' : 'reset');
                setError(null);
                setNotice(null);
              }}
              style={{
                background: 'none',
                border: 'none',
                padding: 0,
                fontSize: 12,
                color: 'rgba(230,193,90,0.88)',
                cursor: 'pointer',
              }}
            >
              {mode === 'reset' ? 'Back to sign in' : 'Forgot password?'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
