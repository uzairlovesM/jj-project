import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { verifyFirebaseSession } from '@/lib/dal/auth';
import { signInWithGoogle } from './actions';
import { AuthPendingButton } from '@/components/auth-pending-button';
import { NexoraIcon } from '@/components/ui/nexora-icon';
import { FirebaseEmailForm } from './firebase-email-form';

export const metadata: Metadata = {
  title: 'Sign in',
  description: 'Sign in or create your Nexora account.',
  robots: { index: false, follow: false, noarchive: true },
};

const messages: Record<string, string> = {
  oauth_callback: 'Google sign-in could not be completed. Please try again.',
  google_oauth: 'Google sign-in is not available yet. Check the OAuth provider settings.',
  missing_app_url: 'The application URL is missing from the server configuration.',
  logout: 'Your session could not be closed. Please try again.',
};

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" style={{ flexShrink: 0 }}>
      <path
        fill="#140f1d"
        d="M21.8 12.23c0-.7-.06-1.37-.18-2.02H12v3.82h5.5a4.7 4.7 0 0 1-2.04 3.09v2.56h3.3c1.93-1.78 3.04-4.4 3.04-7.45Z"
      />
      <path
        fill="#140f1d"
        fillOpacity="0.82"
        d="M12 22c2.76 0 5.07-.91 6.76-2.47l-3.3-2.56c-.91.61-2.08.97-3.46.97-2.66 0-4.91-1.8-5.72-4.21H2.87v2.64A10 10 0 0 0 12 22Z"
      />
      <path
        fill="#140f1d"
        fillOpacity="0.65"
        d="M6.28 13.73A6 6 0 0 1 5.97 12c0-.6.11-1.18.31-1.73V7.63H2.87A10 10 0 0 0 2 12c0 1.61.39 3.14 1.07 4.37l3.21-2.64Z"
      />
      <path
        fill="#140f1d"
        fillOpacity="0.9"
        d="M12 6.06c1.5 0 2.85.52 3.91 1.53l2.93-2.93C17.06 2.99 14.75 2 12 2a10 10 0 0 0-9.13 5.63l3.41 2.64C7.09 7.86 9.34 6.06 12 6.06Z"
      />
    </svg>
  );
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const fbSession = await verifyFirebaseSession();
  if (fbSession) redirect('/dashboard');
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) redirect('/dashboard');
  const { error } = await searchParams;

  return (
    <main className="nx-auth-stage">
      <div className="nx-aurora-field" aria-hidden="true">
        <span className="nx-aurora-orb-1" />
        <span className="nx-aurora-orb-2" />
        <span className="nx-aurora-orb-3" />
      </div>

      <div className="nx-auth-shell">
        <aside className="nx-auth-showcase" aria-label="Nexora highlights">
          <div style={{ display: 'grid', gap: '0.65rem' }}>
            <span className="eyebrow">NEXORA · SOCIAL QUIZ ARENA</span>
            <h2 className="display" style={{ margin: 0, fontSize: 'clamp(1.75rem, 3.2vw, 2.45rem)', lineHeight: 1.08 }}>
              Play smarter.{' '}
              <span className="nx-text-gold-gradient">Duel live.</span>
            </h2>
            <p className="muted" style={{ margin: 0, fontSize: '0.94rem', maxWidth: 440 }}>
              Launch controlled quiz campaigns, challenge friends in real-time board games, and keep conversations inside one private lounge.
            </p>
          </div>

          <div className="nx-auth-showcase-art" aria-hidden="true">
            <Image
              src="/art/eclipse-arena.webp"
              alt=""
              width={640}
              height={360}
              priority
              unoptimized
            />
          </div>

          <div className="nx-auth-feature-list nx-stagger">
            <div className="nx-auth-feature-item">
              <span className="nx-auth-feature-icon" aria-hidden="true">
                <NexoraIcon name="trophy" size={16} />
              </span>
              <div>
                <strong style={{ display: 'block', fontSize: '0.88rem' }}>Live Multiplayer Arena</strong>
                <span className="subtle" style={{ fontSize: '0.78rem' }}>Ludo Royal, Pro Chess, 74+ variants, Connect 4 &amp; daily word race.</span>
              </div>
            </div>
            <div className="nx-auth-feature-item">
              <span className="nx-auth-feature-icon" aria-hidden="true">
                <NexoraIcon name="spark" size={16} />
              </span>
              <div>
                <strong style={{ display: 'block', fontSize: '0.88rem' }}>Controlled Quiz Campaigns</strong>
                <span className="subtle" style={{ fontSize: '0.78rem' }}>Public, friends-only, or invite-code access with private answer keys.</span>
              </div>
            </div>
            <div className="nx-auth-feature-item">
              <span className="nx-auth-feature-icon" aria-hidden="true">
                <NexoraIcon name="message" size={16} />
              </span>
              <div>
                <strong style={{ display: 'block', fontSize: '0.88rem' }}>Private Direct &amp; Group Lounge</strong>
                <span className="subtle" style={{ fontSize: '0.78rem' }}>Voice notes, replies, reactions, pins &amp; privacy-first controls.</span>
              </div>
            </div>
          </div>
        </aside>

        <section className="nx-auth-panel nx-border-beam" aria-labelledby="login-heading">
          <div style={{ display: 'grid', gap: '0.5rem', textAlign: 'center', justifyItems: 'center' }}>
            <div
              style={{
                width: 56,
                height: 56,
                borderRadius: 16,
                display: 'grid',
                placeItems: 'center',
                background: 'linear-gradient(135deg, rgba(230,193,90,0.22), rgba(139,92,246,0.24))',
                border: '1px solid rgba(230,193,90,0.4)',
                color: '#e6c15a',
                marginBottom: 4,
              }}
              aria-hidden="true"
            >
              <NexoraIcon name="shield" size={24} />
            </div>
            <span className="eyebrow">SIGN IN OR JOIN</span>
            <h1 id="login-heading" className="display" style={{ margin: 0, fontSize: 'clamp(1.9rem, 3.6vw, 2.5rem)', lineHeight: 1.08 }}>
              Enter Nexora
            </h1>
            <p className="muted" style={{ margin: 0, fontSize: '0.92rem', maxWidth: 340 }}>
              One secure tap with Google or email creates your account or signs you straight back in.
            </p>
          </div>

          {error && (
            <div className="error-notice" role="alert">
              <span className="error-notice-icon" aria-hidden="true">!</span>
              <p>{messages[error] ?? 'Sign-in failed. Please try again.'}</p>
            </div>
          )}

          <form action={signInWithGoogle} style={{ width: '100%' }}>
            <AuthPendingButton className="nx-google-cta nx-nudge" pendingLabel="Connecting to Google…">
              <GoogleMark />
              <span>Continue with Google</span>
              <NexoraIcon name="arrow-up-right" size={16} className="nx-nudge-icon" />
            </AuthPendingButton>
          </form>

          <div
            aria-hidden="true"
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              fontSize: 11,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              color: 'rgba(255,255,255,0.45)',
            }}
          >
            <span style={{ flex: 1, height: 1, background: 'rgba(255,255,255,0.1)' }} />
            <span>or email</span>
            <span style={{ flex: 1, height: 1, background: 'rgba(255,255,255,0.1)' }} />
          </div>

          <FirebaseEmailForm />

          <div className="nx-auth-trust-row" aria-label="Security features">
            <span className="nx-auth-trust-chip">
              <NexoraIcon name="shield" size={12} /> RS256 + httpOnly
            </span>
            <span className="nx-auth-trust-chip">
              <NexoraIcon name="check" size={12} /> Zero localStorage
            </span>
            <span className="nx-auth-trust-chip">
              <NexoraIcon name="clock" size={12} /> CSRF protected
            </span>
          </div>

          <p className="subtle" style={{ margin: 0, fontSize: 12, textAlign: 'center', lineHeight: 1.55 }}>
            By continuing, you agree to our{' '}
            <Link href="/terms" className="nx-link-draw" style={{ color: '#e6c15a' }}>Terms</Link>
            {' '}and{' '}
            <Link href="/privacy" className="nx-link-draw" style={{ color: '#e6c15a' }}>Privacy Policy</Link>.
          </p>

          <div className="nx-auth-footer-links">
            <Link href="/" className="text-action nx-nudge" style={{ fontSize: 12 }}>
              <span className="nx-rtl-flip" aria-hidden="true">←</span> Back to home
            </Link>
            <Link href="/support" className="subtle nx-link-draw" style={{ fontSize: 12 }}>
              Need help?
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
