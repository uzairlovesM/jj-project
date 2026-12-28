'use client';

import Link from 'next/link';

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="page-main error-page">
      <section className="panel panel-pad">
        <span className="eyebrow">NEXORA</span>
        <h1 className="page-title display">That didn’t work.</h1>
        <p className="muted">The page could not be loaded. Check the result of any action you just submitted before trying it again.</p>
        {error?.digest ? <p className="subtle">Reference ID: <code>{error.digest}</code></p> : null}
        <div className="form-actions">
          <button className="btn btn-primary" type="button" onClick={reset}>Try again</button>
          <button className="btn btn-secondary" type="button" onClick={() => window.location.reload()}>Reload page</button>
          <Link href="/dashboard" className="btn btn-ghost">Go to dashboard</Link>
          <Link href="/support" className="btn btn-ghost">Contact support</Link>
        </div>
      </section>
    </main>
  );
}
