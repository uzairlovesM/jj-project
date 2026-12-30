import Link from 'next/link';
import type { Metadata } from 'next';
import { OrbitalRings } from '@/components/orbital-rings';
import { SpotlightGrid } from '@/components/spotlight-grid';
import { NexoraIcon, type NexoraIconName } from '@/components/ui/nexora-icon';

export const metadata: Metadata = {
  title: 'Achievements',
  description: 'Explore collectible Nexora badges, rarity tiers, and unlock milestones.',
};

type BadgeItem = {
  title: string;
  rarity: 'Common' | 'Rare' | 'Epic' | 'Royal';
  criteria: string;
  icon: NexoraIconName;
  accent: string;
  href: string;
};

const BADGES: BadgeItem[] = [
  { title: 'First Spark', rarity: 'Common', criteria: 'Create and publish your first quiz campaign.', icon: 'spark', accent: '#93c5fd', href: '/campaigns/new' },
  { title: 'Word Sprinter', rarity: 'Common', criteria: 'Solve a Daily Word Race in 6 tries or fewer.', icon: 'target', accent: '#93c5fd', href: '/arena/word-race' },
  { title: 'Inner Circle', rarity: 'Rare', criteria: 'Connect with 5 mutual friends on Nexora.', icon: 'users', accent: '#b794f4', href: '/friends' },
  { title: 'Sharp Reflex', rarity: 'Rare', criteria: 'Score 25+ hits in a single 30s Reflex Orb run.', icon: 'bolt', accent: '#b794f4', href: '/arena/reflex-orb' },
  { title: 'Matrix Master', rarity: 'Epic', criteria: 'Reach the 6×6 grid inside Memory Matrix.', icon: 'layers', accent: '#f5b942', href: '/arena/memory-matrix' },
  { title: 'Board Tactician', rarity: 'Epic', criteria: 'Win a match in Pro Chess or 74+ Variants Arcade.', icon: 'swords', accent: '#f5b942', href: '/arena/arcade' },
  { title: 'Royal Roller', rarity: 'Royal', criteria: 'Claim victory in a live multiplayer Ludo Royal room.', icon: 'crown', accent: '#e6c15a', href: '/arena/ludo' },
  { title: 'Daily Legend', rarity: 'Royal', criteria: 'Maintain a 7-day Daily Pulse play streak.', icon: 'trophy', accent: '#e6c15a', href: '/daily' },
];

export default function AchievementsPage() {
  return (
    <main className="page-main nx-enter" style={{ display: 'grid', gap: '1.5rem', maxWidth: 1080 }}>
      <OrbitalRings rings={4} duration={15} className="panel panel-pad nx-border-beam">
        <div style={{ display: 'grid', gap: '0.65rem', textAlign: 'center', justifyItems: 'center', padding: '1.25rem 0.5rem' }}>
          <span className="eyebrow">BADGE &amp; RARITY VAULT</span>
          <h1 className="display page-title" style={{ margin: 0 }}>
            Collect <span className="nx-text-gold-gradient">rare honors.</span>
          </h1>
          <p className="muted" style={{ margin: 0, maxWidth: 520, fontSize: 14 }}>
            Hover or tap any 3D badge card to flip it and see the exact unlock challenge.
          </p>
        </div>
      </OrbitalRings>

      <SpotlightGrid>
        <div className="nx-stagger" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '1.1rem' }}>
          {BADGES.map((badge) => (
            <div key={badge.title} className="nx-flip" data-hover-flip="true">
              <div className="nx-flip-inner">
                <article
                  className="panel panel-pad nx-flip-face nx-spotlight-card"
                  style={{ display: 'grid', gap: 10, justifyItems: 'center', textAlign: 'center', minHeight: 196, alignContent: 'center' }}
                >
                  <div
                    style={{
                      width: 52,
                      height: 52,
                      borderRadius: 16,
                      display: 'grid',
                      placeItems: 'center',
                      background: 'rgba(255,255,255,0.05)',
                      border: `1px solid ${badge.accent}`,
                      color: badge.accent,
                    }}
                  >
                    <NexoraIcon name={badge.icon} size={24} />
                  </div>
                  <strong style={{ fontSize: 16 }}>{badge.title}</strong>
                  <span className="eyebrow" style={{ color: badge.accent }}>{badge.rarity}</span>
                </article>

                <article
                  className="panel panel-pad nx-flip-face nx-flip-back"
                  style={{
                    display: 'grid',
                    gap: 10,
                    justifyItems: 'center',
                    textAlign: 'center',
                    minHeight: 196,
                    alignContent: 'center',
                    borderColor: badge.accent,
                  }}
                >
                  <span className="eyebrow" style={{ color: badge.accent }}>HOW TO UNLOCK</span>
                  <p className="muted" style={{ margin: 0, fontSize: 13 }}>{badge.criteria}</p>
                  <Link href={badge.href} className="btn btn-primary nx-press" style={{ minHeight: 34, fontSize: 12 }}>
                    Try Now
                  </Link>
                </article>
              </div>
            </div>
          ))}
        </div>
      </SpotlightGrid>
    </main>
  );
}
