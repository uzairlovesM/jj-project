import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { signInWithGoogle } from './actions';
import { AuthPendingButton } from '@/components/auth-pending-button';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Sign in',
  description: 'Sign in to your Nexora account.',
  robots: { index: false, follow: false, noarchive: true },
};

const messages: Record<string, string> = {
  oauth_callback: 'Google sign-in could not be completed. Please try again.',
  google_oauth: 'Google sign-in is not available yet. Check the OAuth provider settings in Supabase.',
  missing_app_url: 'The application URL is missing from the server configuration.',
  logout: 'Your session could not be closed. Please try again.' ,
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) redirect('/dashboard');
  const { error } = await searchParams;
  return <main className="auth-wrap"><section className="panel auth-card"><span className="eyebrow">WELCOME TO NEXORA</span><h1 className="display">A better way<br/>to connect.</h1><p className="auth-subtitle">Sign in to create campaigns, find your people and join conversations.</p>{error && <p className="error" role="alert">{messages[error] ?? 'Sign-in failed. Please try again.'}</p>}<form action={signInWithGoogle} className="auth-form"><AuthPendingButton className="btn btn-primary auth-submit-btn" pendingLabel="Connecting…">Continue with Google <span aria-hidden="true">↗</span></AuthPendingButton></form><p className="subtle auth-legal-note">By continuing, you agree to use Nexora respectfully and follow its community safety rules.</p><Link href="/" className="text-action auth-back-link">← Back to home</Link></section></main>;
}
