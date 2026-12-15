import Link from 'next/link';
import { getSupabaseUserSafely } from '@/lib/supabase/server';

export default async function NotFound() {
  const user = await getSupabaseUserSafely();
  const homeHref = user ? '/dashboard' : '/';
  return <main className="page-main error-page"><section className="panel panel-pad"><span className="eyebrow">404 · NOT FOUND</span><h1 className="page-title display">This page isn’t here.</h1><p className="muted">The link may be old, or the content may no longer be available.</p><div className="form-actions"><Link href={homeHref} className="btn btn-primary">{user ? 'Go to dashboard' : 'Go to home'}</Link><Link href="/support" className="btn btn-secondary">Get support</Link></div></section></main>;
}
