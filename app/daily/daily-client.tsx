'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { OrbitalRings } from '@/components/orbital-rings';
import { SpotlightGrid } from '@/components/spotlight-grid';
import { TiltCard } from '@/components/tilt-card';
import { NexoraIcon } from '@/components/ui/nexora-icon';

const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;

function getUtcCountdown() {
  const now = new Date();
  const next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0));
  const diff = Math.max(0, Math.floor((next.getTime() - now.getTime()) / 1000));
  const h = String(Math.floor(diff / 3600)).padStart(2, '0');
  const m = String(Math.floor((diff % 3600) / 60)).padStart(2, '0');
  const s = String(diff % 60).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

export function DailyClient() {
  const [countdown, setCountdown] = useState('--:--:--');
  const [todayIndex, setTodayIndex] = useState<number>(-1);

  useEffect(() => {
    setCountdown(getUtcCountdown());
    const d = new Date().getUTCDay();
    setTodayIndex(d === 0 ? 6 : d - 1);
    const id = window.setInterval(() => setCountdown(getUtcCountdown()), 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <main className="page-main nx-enter" style={{ display: 'grid', gap: '1.5rem', maxWidth: 1080 }}>
      <OrbitalRings
        rings={4}
        duration={14}
        className="panel panel-pad nx-border-beam"
      >
        <div style={{ display: 'grid', gap: '0.85rem', textAlign: 'center', justifyItems: 'center', padding: '1.5rem 0.5rem' }}>
          <span className="eyebrow">DAILY PULSE · RESETS AT 00:00 UTC</span>
          <h1 className="display page-title" style={{ margin: 0 }}>
            Today’s <span className="nx-text-gold-gradient">arena drop.</span>
          </h1>
          <p className="muted" style={{ margin: 0, maxWidth: 520, fontSize: 14 }}>
            One fresh set of challenges every single day. Play before the reset clock hits zero and keep your streak alive.
          </p>
          <div
            className="nx-tabular"
            aria-live="off"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              padding: '8px 18px',
              borderRadius: 999,
              background: 'rgba(17,12,30,0.85)',
              border: '1px solid rgba(230,193,90,0.38)',
              color: '#f2dc8c',
              fontSize: 20,
              fontWeight: 800,
              letterSpacing: '0.08em',
            }}
          >
            <NexoraIcon name="clock" size={18} />
            <span>{countdown}</span>
          </div>
          <div role="list" aria-label="Weekly streak days" style={{ display: 'flex', gap: 8, marginTop: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
            {DAYS.map((day, idx) => {
              const isToday = idx === todayIndex;
              return (
                <div
                  key={`${day}-${idx}`}
                  role="listitem"
                  className={isToday ? 'nx-streak-pulse' : undefined}
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 10,
                    display: 'grid',
                    placeItems: 'center',
                    fontSize: 12,
                    fontWeight: 700,
                    background: isToday ? 'linear-gradient(135deg, #f2dc8c, #c99a2e)' : 'rgba(255,255,255,0.05)',
                    color: isToday ? '#140f1d' : 'var(--nx-ink-muted)',
                    border: `1px solid ${isToday ? 'rgba(255,255,255,0.4)' : 'rgba(255,255,255,0.1)'}`,
                  }}
                >
                  {day}
                </div>
              );
            })}
          </div>
        </div>
      </OrbitalRings>

      <SpotlightGrid>
        <div className="nx-stagger" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1.1rem' }}>
          {[
            {
              title: 'Daily Word Race',
              tag: 'DAILY SEED',
              desc: 'Solve today’s secret 5-letter word in 6 tries and climb the daily podium.',
              href: '/arena/word-race',
              cta: 'Play Word Race',
              icon: 'target' as const,
            },
            {
              title: 'Daily Chess Puzzle',
              tag: 'LICHESS LIVE',
              desc: 'Sharp tactical puzzle refreshed every day inside Pro Arcade.',
              href: '/arena/arcade',
              cta: 'Open Puzzle',
              icon: 'crown' as const,
            },
            {
              title: 'Memory Matrix',
              tag: 'BRAIN SPRINT',
              desc: 'Push your sequence recall from 3×3 up to 6×6 glowing gold tiles.',
              href: '/arena/memory-matrix',
              cta: 'Start Matrix',
              icon: 'layers' as const,
            },
            {
              title: 'Reflex Orb',
              tag: '30S REACTION',
              desc: 'Beat your personal average ms score across 30 high-speed seconds.',
              href: '/arena/reflex-orb',
              cta: 'Test Reflex',
              icon: 'bolt' as const,
            },
          ].map((item) => (
            <TiltCard key={item.title} className="panel panel-pad nx-spotlight-card" style={{ display: 'grid', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="eyebrow">{item.tag}</span>
                <NexoraIcon name={item.icon} size={18} style={{ color: '#e6c15a' }} />
              </div>
              <h2 className="display" style={{ margin: 0, fontSize: '1.25rem' }}>{item.title}</h2>
              <p className="muted" style={{ margin: 0, fontSize: 13 }}>{item.desc}</p>
              <Link href={item.href} className="btn btn-primary nx-press nx-nudge" style={{ marginTop: 4 }}>
                {item.cta} <NexoraIcon name="arrow-up-right" size={15} className="nx-nudge-icon" />
              </Link>
            </TiltCard>
          ))}
        </div>
      </SpotlightGrid>
    </main>
  );
}
