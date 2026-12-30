'use client';

import { useCallback, useEffect, useState } from 'react';
import { SpotlightGrid } from '@/components/spotlight-grid';
import { NexoraIcon } from '@/components/ui/nexora-icon';

type ProbeState = {
  label: string;
  url: string;
  ok: boolean | null;
  ms: number | null;
};

const EDGE_HEALTH_URL = 'https://ogbmuobajeyjluxklifv.supabase.co/functions/v1/nexora-health';

export function StatusClient() {
  const [probes, setProbes] = useState<ProbeState[]>([
    { label: 'Next.js Web API', url: '/api/health', ok: null, ms: null },
    { label: 'Supabase Edge (Deno)', url: EDGE_HEALTH_URL, ok: null, ms: null },
  ]);
  const [checking, setChecking] = useState(false);
  const [lastChecked, setLastChecked] = useState('');

  const runChecks = useCallback(async () => {
    setChecking(true);
    const results = await Promise.all(
      [
        { label: 'Next.js Web API', url: '/api/health' },
        { label: 'Supabase Edge (Deno)', url: EDGE_HEALTH_URL },
      ].map(async (target) => {
        const start = performance.now();
        try {
          const res = await fetch(target.url, { cache: 'no-store' });
          const ms = Math.round(performance.now() - start);
          return { ...target, ok: res.ok, ms };
        } catch {
          return { ...target, ok: false, ms: null };
        }
      }),
    );
    setProbes(results);
    setLastChecked(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    setChecking(false);
  }, []);

  useEffect(() => {
    void runChecks();
  }, [runChecks]);

  return (
    <main className="page-main nx-enter" style={{ display: 'grid', gap: '1.25rem', maxWidth: 960 }}>
      <section className="panel panel-pad nx-border-beam" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <span className="eyebrow">LIVE SYSTEM STATUS</span>
          <h1 className="display page-title" style={{ margin: '4px 0 0' }}>Nexora Speed &amp; Health</h1>
          <p className="muted" style={{ margin: '6px 0 0', fontSize: 14 }}>
            Real-time latency checks directly from your browser to our web API and Supabase Edge Functions.
          </p>
        </div>
        <button type="button" className="btn btn-primary nx-press" disabled={checking} onClick={() => void runChecks()}>
          <NexoraIcon name="bolt" size={16} /> {checking ? 'Checking…' : 'Re-check'}
        </button>
      </section>

      <SpotlightGrid>
        <div className="nx-stagger" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem' }}>
          {probes.map((probe) => (
            <article key={probe.label} className="panel panel-pad nx-spotlight-card" style={{ display: 'grid', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: 15 }}>{probe.label}</strong>
                <span
                  style={{
                    padding: '3px 9px',
                    borderRadius: 999,
                    fontSize: 11,
                    fontWeight: 700,
                    background: probe.ok === null ? 'rgba(255,255,255,0.08)' : probe.ok ? 'rgba(74,222,128,0.16)' : 'rgba(248,113,113,0.16)',
                    color: probe.ok === null ? '#aea6c2' : probe.ok ? '#4ade80' : '#f87171',
                  }}
                >
                  {probe.ok === null ? 'Checking' : probe.ok ? 'Operational' : 'Issue'}
                </span>
              </div>
              <div className="nx-tabular" style={{ fontSize: 28, fontWeight: 800, color: '#f2dc8c' }}>
                {probe.ms !== null ? `${probe.ms} ms` : '—'}
              </div>
              <span className="subtle" style={{ fontSize: 12 }}>Round-trip latency from your device</span>
            </article>
          ))}

          <article className="panel panel-pad nx-spotlight-card" style={{ display: 'grid', gap: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: 15 }}>Static Asset Cache</strong>
              <span style={{ padding: '3px 9px', borderRadius: 999, fontSize: 11, fontWeight: 700, background: 'rgba(230,193,90,0.16)', color: '#e6c15a' }}>
                Cache-First
              </span>
            </div>
            <div style={{ fontSize: 22, fontWeight: 800, color: '#f6f3fb' }}>SW + 31d TTL</div>
            <span className="subtle" style={{ fontSize: 12 }}>Optimized for slow 2G/3G repeat loads</span>
          </article>
        </div>
      </SpotlightGrid>

      {lastChecked && (
        <p className="subtle" style={{ margin: 0, fontSize: 12, textAlign: 'right' }}>
          Last checked at {lastChecked}
        </p>
      )}
    </main>
  );
}
