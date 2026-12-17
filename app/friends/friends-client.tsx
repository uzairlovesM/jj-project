'use client';
import type { FormEvent } from 'react';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ErrorNotice } from '@/components/error-notice';
import { trackAppwriteEvent } from '@/lib/appwrite/analytics';

type Profile = {
  id: string;
  username: string;
  friend_id: string;
  display_name: string;
  bio: string | null;
  profile_visibility?: string;
  friend_request_policy?: string;
  instantAdd?: boolean;
  sharedInterestCount?: number;
  mutualCount?: number;
};
type Friendship = { id: string; requester_id: string; addressee_id: string; status: string };
type Follower = { follower_id: string; followed_id: string };
type FriendRequest = { id: string; requester_id: string; addressee_id: string; status: string };
type Data = {
  profiles: Profile[];
  friendships: Friendship[];
  followers: Follower[];
  requests: FriendRequest[];
  friendProfiles: Profile[];
  requesterProfiles: Profile[];
};
type FriendGroup = { id: string; name: string; nexora_friend_group_members: { profile_id: string }[] };

export function FriendsClient({ userId }: { userId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<Data>({
    profiles: [],
    friendships: [],
    followers: [],
    requests: [],
    friendProfiles: [],
    requesterProfiles: [],
  });
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState('');
  const [groups, setGroups] = useState<FriendGroup[]>([]);
  const [groupName, setGroupName] = useState('');
  const [groupMembers, setGroupMembers] = useState<string[]>([]);

  const load = useCallback(async (q: string, signal?: AbortSignal) => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch(`/api/friends?q=${encodeURIComponent(q)}`, { signal, cache: 'no-store' });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Could not load friends.');
      setData(payload);
    } catch (caught) {
      if (caught instanceof Error && caught.name === 'AbortError') return;
      setError(caught instanceof Error ? caught.message : 'Could not load friends. Check your connection and try again.');
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    async function loadGroups() {
      try {
        const response = await fetch('/api/friend-groups', { signal: controller.signal, cache: 'no-store' });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || 'Friend lists could not be loaded.');
        setGroups(Array.isArray(payload.groups) ? payload.groups : []);
      } catch (caught) {
        if (caught instanceof Error && caught.name === 'AbortError') return;
        setError('Friend lists could not be loaded. Check your connection and retry.');
      }
    }
    void loadGroups();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional: initial data fetch on mount.
    void load('', controller.signal);
    return () => controller.abort();
  }, [load]);

  async function createGroup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy('group');
    setError('');
    setNotice('');
    try {
      const response = await fetch('/api/friend-groups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: groupName, memberIds: groupMembers }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Group could not be created.');
      const refresh = await fetch('/api/friend-groups', { cache: 'no-store' });
      const result = await refresh.json();
      if (!refresh.ok || !Array.isArray(result.groups)) {
        throw new Error('The group was created, but the updated group list could not be loaded. Refresh to see it.');
      }
      setGroups(result.groups);
      setGroupName('');
      setGroupMembers([]);
      setNotice('Circle group created!');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Group could not be created.');
    } finally {
      setBusy('');
    }
  }

  async function act(action: string, values: Record<string, string>) {
    if (busy) return;
    setBusy(action + (values.targetId ?? values.requestId ?? ''));
    setError('');
    setNotice('');
    try {
      const response = await fetch('/api/friends', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...values }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Action failed.');

      if (action === 'request') {
        trackAppwriteEvent('friend_request_sent');
        setNotice(
          payload.instant
            ? 'Added instantly as friends! They have been notified.'
            : 'Friend request sent! They will be notified to accept.',
        );
      } else if (action === 'accept') {
        setNotice('Friend request accepted! They have been notified.');
      } else if (action === 'reject') {
        setNotice('Friend request declined.');
      } else if (action === 'remove') {
        setNotice('Friend connection updated.');
      } else if (action === 'follow') {
        setNotice('Now following!');
      } else if (action === 'unfollow') {
        setNotice('Unfollowed.');
      }

      await load(query);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Action failed.');
    } finally {
      setBusy('');
    }
  }

  async function challengeFriend() {
    if (busy) return;
    setBusy('duel');
    setError('');
    try {
      const res = await fetch('/api/arena/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'create', visibility: 'private', gameType: 'connect4' }),
      });
      const payload = await res.json();
      if (!res.ok || !payload.room?.code) throw new Error(payload.error || 'Could not start duel.');
      router.push(`/arena/connect-4?room=${payload.room.code}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not start duel.');
    } finally {
      setBusy('');
    }
  }

  const incoming = data.requests;

  return (
    <div>
      <div className="panel panel-pad">
        <span className="eyebrow">FIND YOUR PEOPLE</span>
        <h2 className="display" style={{ fontSize: 30, margin: '8px 0' }}>Search by username or Friend ID.</h2>
        <p className="subtle" style={{ fontSize: 13, marginBottom: 12 }}>
          Public profiles connect instantly. Private profiles receive a friend request first.
        </p>
        <form onSubmit={(e) => { e.preventDefault(); void load(query); }} style={{ display: 'flex', gap: 10, alignItems: 'end', flexWrap: 'wrap' }}>
          <div className="field" style={{ flex: 1, margin: 0 }}>
            <label htmlFor="friend-search">Search profiles</label>
            <input id="friend-search" className="input" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="@username or Friend ID" />
          </div>
          <button className="btn btn-primary" type="submit" disabled={loading}>Search</button>
        </form>
        {notice && <p className="success" role="status" style={{ marginTop: 12, marginBottom: 0 }}>{notice}</p>}
      </div>

      {incoming.length > 0 && (
        <section style={{ marginTop: 30 }}>
          <h2 className="display" style={{ fontSize: 27 }}>Friend requests ({incoming.length})</h2>
          <div className="campaign-list">
            {incoming.map((item) => {
              const requester = data.requesterProfiles.find((profile) => profile.id === item.requester_id);
              return (
                <article className="campaign-row" key={item.id}>
                  <div>
                    <h3>Request from {requester?.display_name ?? item.requester_id}</h3>
                    <div className="campaign-meta">
                      {requester?.username && <span>@{requester.username}</span>}
                      <span className="tag">Pending</span>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button className="btn btn-primary" onClick={() => void act('accept', { requestId: item.id })} disabled={Boolean(busy)}>Accept</button>
                    <button className="btn btn-secondary" onClick={() => void act('reject', { requestId: item.id })} disabled={Boolean(busy)}>Decline</button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      <section style={{ marginTop: 30 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <h2 className="display" style={{ fontSize: 27 }}>Your friends</h2>
          <span className="subtle" style={{ fontSize: 12 }}>{data.friendProfiles.length} connected</span>
        </div>
        {loading ? (
          <p className="muted" role="status">Loading your circle…</p>
        ) : data.friendProfiles.length > 0 ? (
          <div className="campaign-list">
            {data.friendProfiles.map((profile) => (
              <article className="campaign-row" key={profile.id}>
                <div>
                  <h3>{profile.display_name}</h3>
                  <div className="campaign-meta">
                    <span>@{profile.username}</span>
                    <span>{profile.friend_id}</span>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button type="button" className="btn btn-primary" disabled={Boolean(busy)} onClick={() => void challengeFriend()}>
                    ⚔ Duel
                  </button>
                  <Link href={`/profile/${profile.username}`} className="btn btn-secondary">View</Link>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="muted" style={{ fontSize: 14 }}>No friends connected yet. Discover people below!</p>
        )}
      </section>

      <section style={{ marginTop: 30 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <h2 className="display" style={{ fontSize: 27 }}>Your groups</h2>
          <span className="subtle" style={{ fontSize: 12 }}>{groups.length} lists</span>
        </div>
        <form className="panel panel-pad" onSubmit={createGroup} style={{ marginTop: 12 }}>
          <div className="field">
            <label htmlFor="friend-group-name">Create a list (e.g. Close Friends)</label>
            <input id="friend-group-name" value={groupName} onChange={(e) => setGroupName(e.target.value)} maxLength={60} placeholder="Group name" required />
          </div>
          <div className="field">
            <label>Select accepted friends</label>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              {data.friendProfiles.map((profile) => (
                <label key={profile.id} style={{ display: 'flex', gap: 6, fontSize: 12 }}>
                  <input
                    type="checkbox"
                    checked={groupMembers.includes(profile.id)}
                    onChange={(e) =>
                      setGroupMembers((current) =>
                        e.target.checked ? [...current, profile.id] : current.filter((id) => id !== profile.id),
                      )
                    }
                  />
                  {profile.display_name}
                </label>
              ))}
            </div>
          </div>
          <button className="btn btn-secondary" disabled={busy === 'group'}>{busy === 'group' ? 'Creating…' : 'Create group'}</button>
        </form>
        {groups.map((group) => (
          <div className="campaign-row" key={group.id}>
            <strong>{group.name}</strong>
            <span className="subtle" style={{ fontSize: 12 }}>{group.nexora_friend_group_members?.length ?? 0} members</span>
          </div>
        ))}
      </section>

      <section style={{ marginTop: 30 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <h2 className="display" style={{ fontSize: 27 }}>People to discover</h2>
          <span className="subtle" style={{ fontSize: 12 }}>{data.profiles.length} profiles</span>
        </div>
        <div className="campaign-list">
          {data.profiles.length === 0 ? (
            <div className="empty-state">
              <h3>No profiles found.</h3>
              <p>Try another username or Friend ID.</p>
            </div>
          ) : (
            data.profiles.map((profile) => {
              const existing = data.friendships.find((item) => item.requester_id === profile.id || item.addressee_id === profile.id);
              const isFollowing = data.followers.some((item) => item.follower_id === userId && item.followed_id === profile.id);
              const isPublicInstant = Boolean(profile.instantAdd);

              return (
                <article className="campaign-row" key={profile.id}>
                  <div>
                    <h3>{profile.display_name}</h3>
                    <div className="campaign-meta">
                      <span>@{profile.username}</span>
                      <span>ID {profile.friend_id}</span>
                      <span className="tag">{isPublicInstant ? '🌐 Public · Instant' : '🔒 Private · Request'}</span>
                      {(profile.mutualCount ?? 0) > 0 && <span>{profile.mutualCount} mutual</span>}
                      {(profile.sharedInterestCount ?? 0) > 0 && <span>{profile.sharedInterestCount} shared</span>}
                    </div>
                    {profile.bio && <p className="muted" style={{ fontSize: 13, margin: '7px 0 0' }}>{profile.bio}</p>}
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {existing?.status === 'accepted' ? (
                      <>
                        <span className="tag">Friends</span>
                        <button className="btn btn-ghost" onClick={() => void act('remove', { friendshipId: existing.id })} disabled={Boolean(busy)}>Remove</button>
                      </>
                    ) : existing?.status === 'pending' ? (
                      <>
                        <span className="tag">Request pending</span>
                        {existing.requester_id === userId && (
                          <button className="btn btn-ghost" onClick={() => void act('remove', { friendshipId: existing.id })} disabled={Boolean(busy)}>Cancel</button>
                        )}
                      </>
                    ) : (
                      <button className="btn btn-primary" onClick={() => void act('request', { targetId: profile.id })} disabled={Boolean(busy)}>
                        {isPublicInstant ? 'Add friend' : 'Send request'}
                      </button>
                    )}
                    <button className="btn btn-secondary" onClick={() => void act(isFollowing ? 'unfollow' : 'follow', { targetId: profile.id })} disabled={Boolean(busy)}>
                      {isFollowing ? 'Following' : 'Follow'}
                    </button>
                    <Link href={`/profile/${profile.username}`} className="btn btn-ghost">View</Link>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </section>

      {error && <ErrorNotice message={error} onRetry={() => void load(query)} />}
    </div>
  );
}
