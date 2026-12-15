'use client';
import type { FormEvent } from 'react';
import { useRef, useState } from 'react';
import { validateProfileSettings } from '@/lib/contracts.mjs';
import { ErrorNotice } from '@/components/error-notice';

export type Settings = {
  profile_visibility: string;
  discoverable: boolean;
  friend_request_policy: string;
  stranger_message_policy: string;
  show_online_status: boolean;
  show_read_receipts: boolean;
  locale: string;
  birthday_visible: boolean;
  birth_date_visibility: string;
};

export function SettingsForm({ initial }: { initial: Settings }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [value, setValue] = useState(initial);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);
  const [savedMessage, setSavedMessage] = useState('Settings saved.');
  const [busy, setBusy] = useState(false);

  function update<K extends keyof Settings>(key: K, next: Settings[K]) {
    setValue(current => ({ ...current, [key]: next }));
    setFieldErrors(current => ({ ...current, [key]: '' }));
    setError('');
    setSaved(false);
    setSavedMessage('Settings saved.');
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const validation = validateProfileSettings({
      profileVisibility: value.profile_visibility,
      friendRequestPolicy: value.friend_request_policy,
      strangerMessagePolicy: value.stranger_message_policy,
      locale: value.locale,
      birthDateVisibility: value.birth_date_visibility,
    });
    setFieldErrors(validation);
    if (Object.keys(validation).length) {
      setError('Review the highlighted settings before saving.');
      return;
    }

    setBusy(true);
    setError('');
    setSaved(false);
    setSavedMessage('Settings saved.');
    try {
      const response = await fetch('/api/profile/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profileVisibility: value.profile_visibility,
          discoverable: value.discoverable,
          friendRequestPolicy: value.friend_request_policy,
          strangerMessagePolicy: value.stranger_message_policy,
          birthdayVisible: value.birthday_visible,
          birthDateVisibility: value.birth_date_visibility,
          showOnlineStatus: value.show_online_status,
          showReadReceipts: value.show_read_receipts,
          locale: value.locale,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Settings could not be saved. Please try again.');
      window.localStorage.setItem('nexora-locale', value.locale);
      if (payload.effectiveStrangerMessagePolicy && payload.effectiveStrangerMessagePolicy !== value.stranger_message_policy) {
        setValue(current => ({ ...current, stranger_message_policy: payload.effectiveStrangerMessagePolicy }));
        setSavedMessage('Settings saved. Accounts under 18 remain friends-only for messages from non-friends.');
      } else {
        setSavedMessage('Settings saved.');
      }
      setSaved(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Settings could not be saved. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form ref={formRef} className="panel panel-pad" onSubmit={submit} aria-busy={busy}>
      <div className="field"><label htmlFor="profile-visibility">Profile visibility</label><select id="profile-visibility" value={value.profile_visibility} onChange={event => update('profile_visibility', event.target.value)} aria-invalid={Boolean(fieldErrors.profileVisibility)} aria-describedby={fieldErrors.profileVisibility ? 'profile-visibility-error' : undefined}><option value="public">Public</option><option value="friends">Friends only</option><option value="private">Private</option></select>{fieldErrors.profileVisibility && <small id="profile-visibility-error" className="field-error">{fieldErrors.profileVisibility}</small>}</div>
      <label className="check-row"><input type="checkbox" checked={value.discoverable} onChange={event => update('discoverable', event.target.checked)} /> Allow people to find me in search and suggestions</label>
      <div className="field"><label htmlFor="friend-requests">Who can send friend requests?</label><select id="friend-requests" value={value.friend_request_policy} onChange={event => update('friend_request_policy', event.target.value)} aria-invalid={Boolean(fieldErrors.friendRequestPolicy)} aria-describedby={fieldErrors.friendRequestPolicy ? 'friend-requests-error' : undefined}><option value="everyone">Everyone</option><option value="friends_of_friends">Friends of friends</option><option value="nobody">Nobody</option></select>{fieldErrors.friendRequestPolicy && <small id="friend-requests-error" className="field-error">{fieldErrors.friendRequestPolicy}</small>}</div>
      <div className="field"><label htmlFor="stranger-messages">Messages from non-friends</label><select id="stranger-messages" value={value.stranger_message_policy} onChange={event => update('stranger_message_policy', event.target.value)} aria-invalid={Boolean(fieldErrors.strangerMessagePolicy)} aria-describedby={fieldErrors.strangerMessagePolicy ? 'stranger-messages-error stranger-messages-hint' : 'stranger-messages-hint'}><option value="everyone">Allow direct messages</option><option value="requests">Message requests</option><option value="friends">Friends only</option><option value="nobody">Nobody</option></select>{fieldErrors.strangerMessagePolicy && <small id="stranger-messages-error" className="field-error">{fieldErrors.strangerMessagePolicy}</small>}<small id="stranger-messages-hint">Accounts under 18 are restricted to friends-only messaging by default.</small></div>
      <div className="field"><label htmlFor="locale-setting">Language</label><select id="locale-setting" value={value.locale} onChange={event => update('locale', event.target.value)} aria-invalid={Boolean(fieldErrors.locale)} aria-describedby={fieldErrors.locale ? 'locale-setting-error' : undefined}><option value="en">English</option><option value="ur">اردو</option><option value="roman">Roman Urdu</option></select>{fieldErrors.locale && <small id="locale-setting-error" className="field-error">{fieldErrors.locale}</small>}</div>
      <div className="field"><label htmlFor="birthday-visibility">Birthday privacy</label><select id="birthday-visibility" value={value.birth_date_visibility} onChange={event => update('birth_date_visibility', event.target.value)} aria-invalid={Boolean(fieldErrors.birthDateVisibility)} aria-describedby={fieldErrors.birthDateVisibility ? 'birthday-visibility-error' : undefined}><option value="private">Only me — private</option><option value="friends">Friends may see day and month only</option></select>{fieldErrors.birthDateVisibility && <small id="birthday-visibility-error" className="field-error">{fieldErrors.birthDateVisibility}</small>}</div>
      <label className="check-row"><input type="checkbox" checked={value.birthday_visible} onChange={event => update('birthday_visible', event.target.checked)} /> Show my birthday to friends (day and month only)</label>
      <label className="check-row"><input type="checkbox" checked={value.show_online_status} onChange={event => update('show_online_status', event.target.checked)} /> Show my online status</label>
      <label className="check-row"><input type="checkbox" checked={value.show_read_receipts} onChange={event => update('show_read_receipts', event.target.checked)} /> Share read receipts</label>
      <div className="notice">Your exact date of birth remains private. Public birthday displays, when enabled, show only the day and month — never the year.</div>
      <ErrorNotice message={error} onRetry={() => formRef.current?.requestSubmit()} />
      {saved && <p className="success" role="status">{savedMessage}</p>}
      <div className="form-actions"><button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save settings'}</button></div>
    </form>
  );
}
