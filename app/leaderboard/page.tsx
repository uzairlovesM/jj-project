import Link from 'next/link';
import type { Metadata } from 'next';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { OrbitalRings } from '@/components/orbital-rings';
import { SpotlightGrid } from '@/components/spotlight-grid';
import { NexoraIcon } from '@/components/ui/nexora-icon';

export const metadata: Metadata = {
  title: 'Leaderboard',
  description: 'Daily Word Race top solvers, live Arena podium, and open public rooms on Nexora.',
};

export const dynamic = 'force-dynamic';

type ScoreRow = {
  profile_id: string;
  attempts: number;
  duration_ms: number | null;
  race_date: string;
};

export default async function LeaderboardPage() {
  const supabase = await createSupabaseServerClient();
  const today = new Date().toISOString().slice(0, 10);

  const [scoresRes, roomsRes] = await Promise.all([
    supabase
      .from('nexora_word_race_scores')
      .select('profile_id, attempts, duration_ms, race_date')
      .eq('race_date', today)
      .eq('solved', true)
      .order('attempts', { ascending: true })
      .order('duration_ms', { ascending: true })
      .limit(10),
    supabase
      .from('nexora_game_rooms')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'waiting')
      .eq('visibility', 'public'),
  ]);

  const rows = (scoresRes.data ?? []) as ScoreRow[];
  const openRooms = roomsRes.count ?? 0;

  return (
    <main className="page-main nx-enter" style={{ display: 'grid', gap: '1.5rem', maxWidth: 1040 }}>
      <OrbitalRings rings={3} duration={16} className="panel panel-pad nx-border-beam">
        <div style={{ display: 'grid', gap: '0.65rem', textAlign: 'center', justifyItems: 'center', padding: '1.25rem 0.5rem' }}>
          <span className="eyebrow">NEXORA STANDINGS · {today}</span>
          <h1 className="display page-title" style={{ margin: 0 }}>
            Climb the <span className="nx-text-gold-gradient">podium.</span>
          </h1>
          <p className="muted" style={{ margin: 0, maxWidth: 500, fontSize: 14 }}>
            Today’s fastest Daily Word Race solvers and live open Arena activity.
          </p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center', marginTop: 4 }}>
            <Link href="/arena/word-race" className="btn btn-primary nx-press">
              <NexoraIcon name="target" size={16} /> Play Today’s Word
            </Link>
            <Link href="/arena" className="btn btn-secondary nx-press">
              <NexoraIcon name="trophy" size={16} /> Open Rooms ({openRooms})
            </Link>
          </div>
        </div>
      </OrbitalRings>

      {rows.length > 0 ? (
        <SpotlightGrid>
          <div className="nx-stagger" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
            {rows.slice(0, 3).map((row, idx) => {
              const rank = idx + 1;
              const podiumClass = rank === 1 ? 'nx-podium-1' : rank === 2 ? 'nx-podium-2' : 'nx-podium-3';
              return (
                <article
                  key={`${row.profile_id}-${rank}`}
                  className={`panel panel-pad nx-spotlight-card ${podiumClass}`}
                  style={{ display: 'grid', gap: 8, textAlign: 'center', justifyItems: 'center' }}
                >
                  <span className="eyebrow">#{rank} PODIUM</span>
                  <div style={{ fontSize: 28, fontWeight: 800, color: rank === 1 ? '#f2dc8c' : rank === 2 ? '#e2e8f0' : '#f59e0b' }}>
                    {rank === 1 ? '🥇' : rank === 2 ? '🥈' : '🥉'}
                  </div>
                  <strong style={{ fontSize: 15 }}>Player #{rank}</strong>
                  <span className="subtle nx-tabular" style={{ fontSize: 13 }}>
                    {row.attempts}/6 tries{row.duration_ms ? ` · ${(row.duration_ms / 1000).toFixed(1)}s` : ''}
                  </span>
                </article>
              );
            })}
          </div>
        </SpotlightGrid>
      ) : (
        <section className="panel panel-pad" style={{ textAlign: 'center', display: 'grid', gap: 10, justifyItems: 'center' }}>
          <NexoraIcon name="crown" size={28} style={{ color: '#e6c15a' }} />
          <h2 className="display" style={{ margin: 0, fontSize: '1.35rem' }}>The #1 spot is wide open today.</h2>
          <p className="muted" style={{ margin: 0, maxWidth: 420, fontSize: 14 }}>
            Solve today’s Daily Word Race to claim the gold podium badge first.
          </p>
          <Link href="/arena/word-race" className="btn btn-primary nx-press">Claim #1 Spot</Link>
        </section>
      )}
    </main>
  );
}
