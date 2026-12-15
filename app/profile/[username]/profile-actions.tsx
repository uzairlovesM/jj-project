'use client';
import { useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { ReportButton } from '@/components/report-button';

export function ProfileActions({ profileId, isFriend = false, isFollowing = false }: { profileId: string; isFriend?: boolean; isFollowing?: boolean }) {
  const router = useRouter();
  const messageDialog = useRef<HTMLDialogElement>(null);
  const blockDialog = useRef<HTMLDialogElement>(null);
  const [initialMessage, setInitialMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  async function run(action: 'request' | 'message' | 'block' | 'follow' | 'unfollow', message: string | null = null) {
    if (busy) return false;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const endpoint = action === 'message' ? '/api/conversations' : '/api/friends';
      const body = action === 'message' ? { recipientId: profileId, initialMessage: message } : { action, targetId: profileId };
      const response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'The action could not be completed.');
      if (action === 'request') setNotice('Friend request sent.');
      else if (action === 'block') setNotice('Profile blocked.');
      else if (action === 'follow') setNotice('You are now following this profile.');
      else if (action === 'unfollow') setNotice('You unfollowed this profile.');
      else if (payload.conversationId) router.push(`/messages?conversation=${payload.conversationId}`);
      else setNotice('Message request sent.');
      return true;
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The action could not be completed. Check your connection and try again.');
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = initialMessage.trim();
    if (!trimmed || trimmed.length > 2000 || busy) return;
    const sent = await run('message', trimmed);
    if (sent) { setInitialMessage(''); messageDialog.current?.close(); }
  }

  async function confirmBlock() {
    const blocked = await run('block');
    if (blocked) blockDialog.current?.close();
  }

  return <div className="form-actions">
    {!isFriend && <button className="btn btn-primary" type="button" onClick={() => void run('request')} disabled={busy}>{busy ? 'Working…' : 'Add friend'}</button>}
    <button className="btn btn-secondary" type="button" onClick={() => { if (isFriend) void run('message'); else { setError(''); messageDialog.current?.showModal(); } }} disabled={busy}>Message</button>
    <button className="btn btn-secondary" type="button" onClick={() => void run(isFollowing ? 'unfollow' : 'follow')} disabled={busy}>{isFollowing ? 'Unfollow' : 'Follow'}</button>
    <button className="btn btn-ghost" type="button" onClick={() => { setError(''); blockDialog.current?.showModal(); }} disabled={busy}>Block</button>
    <ReportButton type="profile" id={profileId}/>
    {error && <p className="error" role="alert" style={{ width: '100%' }}>{error}</p>}
    {notice && <p className="muted" role="status" style={{ width: '100%', fontSize: 12 }}>{notice}</p>}

    <dialog ref={messageDialog} className="report-dialog" aria-labelledby="profile-message-title" onClose={() => setError('')}>
      <form onSubmit={sendMessage} aria-busy={busy}>
        <span className="eyebrow">MESSAGE REQUEST</span><h2 id="profile-message-title">Start with an introduction.</h2>
        <p>This person may need to accept your message request before you can continue the conversation.</p>
        <div className="field"><label htmlFor={`profile-intro-${profileId}`}>Your message</label><textarea id={`profile-intro-${profileId}`} value={initialMessage} onChange={event => setInitialMessage(event.target.value)} minLength={1} maxLength={2000} required aria-describedby="profile-intro-hint" placeholder="Introduce yourself and explain why you would like to connect."/><small id="profile-intro-hint">1–2,000 characters. Keep personal contact details private.</small></div>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="form-actions"><button className="btn btn-primary" type="submit" disabled={busy || !initialMessage.trim()}>{busy ? 'Sending…' : 'Send request'}</button><button className="btn btn-secondary" type="button" onClick={() => messageDialog.current?.close()} disabled={busy}>Cancel</button></div>
      </form>
    </dialog>

    <dialog ref={blockDialog} className="report-dialog" aria-labelledby="profile-block-title">
      <span className="eyebrow">YOUR SAFETY</span><h2 id="profile-block-title">Block this profile?</h2>
      <p>They will no longer be able to contact you or interact with your profile. Your friendship and follower links will be removed.</p>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="form-actions"><button className="btn btn-primary" type="button" onClick={() => void confirmBlock()} disabled={busy}>{busy ? 'Blocking…' : 'Block profile'}</button><button className="btn btn-secondary" type="button" onClick={() => blockDialog.current?.close()} disabled={busy}>Cancel</button></div>
    </dialog>
  </div>;
}
