'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { NexoraIcon } from '@/components/ui/nexora-icon';
import { SpotlightGrid } from '@/components/spotlight-grid';

export type CommunityCampaign = {
  id: string;
  title: string;
  description: string | null;
  category: string;
  published_at: string;
  owner_id: string;
  time_limit_seconds: number | null;
  cover_file_id: string | null;
  profiles: { display_name?: string | null; username?: string | null } | null;
};

type TimingFilter = 'all' | 'timed' | 'untimed';
type SortOrder = 'newest' | 'fastest';

function formatPublishedDate(value: string) {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return 'Recently published';
  return new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short', year: 'numeric' }).format(parsed);
}

export function CommunityClient({ campaigns }: { campaigns: CommunityCampaign[] }) {
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [timing, setTiming] = useState<TimingFilter>('all');
  const [sortBy, setSortBy] = useState<SortOrder>('newest');

  const categories = useMemo(() => {
    const unique = Array.from(new Set(campaigns.map(item => item.category).filter(Boolean)));
    return ['All', ...unique.sort((a, b) => a.localeCompare(b))];
  }, [campaigns]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const list = campaigns.filter(item => {
      if (selectedCategory !== 'All' && item.category !== selectedCategory) return false;
      if (timing === 'timed' && !item.time_limit_seconds) return false;
      if (timing === 'untimed' && Boolean(item.time_limit_seconds)) return false;
      if (!needle) return true;
      const creatorName = item.profiles?.display_name ?? '';
      const creatorHandle = item.profiles?.username ?? '';
      return (
        item.title.toLowerCase().includes(needle) ||
        (item.description ?? '').toLowerCase().includes(needle) ||
        item.category.toLowerCase().includes(needle) ||
        creatorName.toLowerCase().includes(needle) ||
        creatorHandle.toLowerCase().includes(needle)
      );
    });

    if (sortBy === 'fastest') {
      return [...list].sort((a, b) => {
        const aTime = a.time_limit_seconds ?? Number.MAX_SAFE_INTEGER;
        const bTime = b.time_limit_seconds ?? Number.MAX_SAFE_INTEGER;
        return aTime - bTime;
      });
    }
    return list;
  }, [campaigns, query, selectedCategory, timing, sortBy]);

  const hasFilters = query.trim() !== '' || selectedCategory !== 'All' || timing !== 'all';

  return (
    <main className="page-main community-main nx-enter">
      <section className="community-hero panel nx-border-beam">
        <div className="community-hero-copy">
          <span className="eyebrow">THE PUBLIC SQUARE</span>
          <h1 className="page-title display">Community challenges.</h1>
          <p className="muted">Discover public campaigns created by people around the world, or launch your own into the arena.</p>
          <div className="community-hero-actions">
            <Link href="/campaigns/new" className="btn btn-primary nx-press nx-nudge">
              <NexoraIcon name="plus" size={17} /> Create campaign
            </Link>
            <Link href="/join" className="btn btn-secondary">
              <NexoraIcon name="target" size={17} /> Join with code
            </Link>
          </div>
        </div>
        <div className="community-hero-art" aria-hidden="true">
          <Image src="/art/community-square.webp" alt="" width={480} height={360} priority />
        </div>
      </section>

      {campaigns.length > 0 && (
        <section className="community-toolbar panel panel-pad" aria-label="Filter public campaigns">
          <div className="community-search-row">
            <div className="community-search-field">
              <NexoraIcon name="search" size={17} />
              <label htmlFor="community-search" className="sr-only">Search public campaigns</label>
              <input
                id="community-search"
                type="search"
                value={query}
                onChange={event => setQuery(event.target.value)}
                placeholder="Search by title, topic, or creator…"
              />
            </div>
            <div className="community-select-group">
              <label htmlFor="community-timing" className="sr-only">Timing filter</label>
              <select id="community-timing" value={timing} onChange={event => setTiming(event.target.value as TimingFilter)}>
                <option value="all">All pacing</option>
                <option value="timed">Timed only</option>
                <option value="untimed">Untimed only</option>
              </select>
              <label htmlFor="community-sort" className="sr-only">Sort campaigns</label>
              <select id="community-sort" value={sortBy} onChange={event => setSortBy(event.target.value as SortOrder)}>
                <option value="newest">Newest first</option>
                <option value="fastest">Shortest time limit</option>
              </select>
            </div>
          </div>

          {categories.length > 2 && (
            <div className="community-category-pills" role="group" aria-label="Filter by category">
              {categories.map(category => (
                <button
                  key={category}
                  type="button"
                  onClick={() => setSelectedCategory(category)}
                  className={`community-pill${selectedCategory === category ? ' is-active' : ''}`}
                  aria-pressed={selectedCategory === category}
                >
                  {category}
                </button>
              ))}
            </div>
          )}

          <div className="community-result-bar">
            <span className="subtle">Showing {filtered.length} of {campaigns.length} public campaigns</span>
            {hasFilters && (
              <button
                type="button"
                className="text-action"
                onClick={() => {
                  setQuery('');
                  setSelectedCategory('All');
                  setTiming('all');
                  setSortBy('newest');
                }}
              >
                Reset filters
              </button>
            )}
          </div>
        </section>
      )}

      {campaigns.length === 0 ? (
        <div className="empty-state community-empty-state">
          <Image src="/art/empty-horizon.webp" alt="" width={260} height={186} aria-hidden="true" />
          <h3>The community is warming up.</h3>
          <p>There are no public campaigns to show yet. Create the first one and invite people to join.</p>
          <Link href="/campaigns/new" className="btn btn-primary nx-press nx-nudge">Create a campaign</Link>
        </div>
      ) : filtered.length === 0 ? (
        <div className="empty-state community-empty-state">
          <Image src="/art/empty-horizon.webp" alt="" width={240} height={172} aria-hidden="true" />
          <h3>No matching challenges found.</h3>
          <p>Try clearing your search or switching category filters to see all public campaigns.</p>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setQuery('');
              setSelectedCategory('All');
              setTiming('all');
            }}
          >
            Show all campaigns
          </button>
        </div>
      ) : (
        <SpotlightGrid className="community-card-grid nx-stagger">
          {filtered.map(campaign => {
            const creatorName = campaign.profiles?.display_name ?? 'Nexora creator';
            const creatorHandle = campaign.profiles?.username;
            return (
              <article className="community-card panel nx-spotlight-card" key={campaign.id}>
                <div className="community-card-media">
                  {campaign.cover_file_id ? (
                    <Image
                      src={`/api/campaign-cover/${campaign.cover_file_id}?campaign=${campaign.id}`}
                      alt={`${campaign.title} cover`}
                      width={640}
                      height={300}
                      unoptimized
                      className="community-card-cover"
                    />
                  ) : (
                    <div className="community-card-fallback" aria-hidden="true">
                      <Image src="/art/campaign-forge.webp" alt="" width={280} height={210} />
                    </div>
                  )}
                  <span className="tag community-card-tag">{campaign.category}</span>
                </div>
                <div className="community-card-body">
                  <h2>{campaign.title}</h2>
                  <p className="muted campaign-description">{campaign.description || 'Test your knowledge and see how your circle compares.'}</p>
                  <div className="campaign-meta">
                    <span>
                      By{' '}
                      {creatorHandle ? (
                        <Link href={`/profile/${creatorHandle}`} className="community-creator-link">
                          {creatorName}
                        </Link>
                      ) : (
                        creatorName
                      )}
                    </span>
                    <span>
                      <NexoraIcon name="clock" size={13} />{' '}
                      {campaign.time_limit_seconds ? `${Math.round(campaign.time_limit_seconds / 60)} min` : 'Untimed'}
                    </span>
                    <span>{formatPublishedDate(campaign.published_at)}</span>
                  </div>
                </div>
                <div className="community-card-footer">
                  <Link className="btn btn-primary nx-press nx-nudge" href={`/campaigns/${campaign.id}`}>
                    View challenge <NexoraIcon name="arrow-up-right" size={16} className="nx-nudge-icon" />
                  </Link>
                </div>
              </article>
            );
          })}
        </SpotlightGrid>
      )}
    </main>
  );
}
