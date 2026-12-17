import Link from 'next/link';
import { getSupabaseUserSafely } from '@/lib/supabase/server';

export default async function NotFound() {
  const user = await getSupabaseUserSafely();
  const homeHref = user ? '/dashboard' : '/';
  return (
    <main className="page-main error-page">
      <section className="panel panel-pad">
        <span className="eyebrow">404 · NOT FOUND</span>
        <h1 className="page-title display">This page isn’t here.</h1>
        <p className="muted">The link may be old, or the content may no longer be available. You can head back home or explore Nexora’s public guides below.</p>
        <div className="form-actions">
          <Link href={homeHref} className="btn btn-primary">{user ? 'Go to dashboard' : 'Go to home'}</Link>
          <Link href="/features" className="btn btn-secondary">Features</Link>
          <Link href="/topics" className="btn btn-secondary">Topic guides</Link>
          <Link href="/faq" className="btn btn-secondary">FAQ</Link>
          <Link href="/support" className="btn btn-secondary">Get support</Link>
        </div>
      </section>
    </main>
  );
}
