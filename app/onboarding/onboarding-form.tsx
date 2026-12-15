'use client';
import type { FormEvent } from 'react';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { validateProfileBasics } from '@/lib/contracts.mjs';
import { ErrorNotice } from '@/components/error-notice';
import { trackAppwriteEvent } from '@/lib/appwrite/analytics';

export function OnboardingForm({ defaults }: { defaults: { username: string; displayName: string; locale: string } }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [username, setUsername] = useState(defaults.username);
  const [displayName, setDisplayName] = useState(defaults.displayName);
  const [bio, setBio] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [locale, setLocale] = useState(defaults.locale);
  const [interests, setInterests] = useState('Technology, Science, Learning');
  const [birthdayVisible, setBirthdayVisible] = useState(false);
  const [birthDateVisibility, setBirthDateVisibility] = useState('private');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const interestList = interests.split(',').map(value => value.trim()).filter(Boolean);
    const validation = validateProfileBasics({ username, displayName, bio, locale, birthDateVisibility, interests: interestList });
    const date = new Date(`${birthDate}T00:00:00.000Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate) || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== birthDate) {
      validation.birthDate = 'Enter a valid date of birth.';
    } else {
      const today = new Date();
      let age = today.getUTCFullYear() - date.getUTCFullYear();
      if (today.getUTCMonth() < date.getUTCMonth() || (today.getUTCMonth() === date.getUTCMonth() && today.getUTCDate() < date.getUTCDate())) age -= 1;
      if (age < 13) validation.birthDate = 'Nexora is available to people aged 13 and over.';
      else if (age > 120) validation.birthDate = 'Enter a valid date of birth.';
    }
    setFieldErrors(validation);
    if (Object.keys(validation).length) {
      setError('Review the highlighted details before continuing.');
      return;
    }

    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, displayName, bio, birthDate, locale, interests: interestList, birthdayVisible, birthDateVisibility }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Profile could not be saved. Please try again.');
      trackAppwriteEvent('signup_completed', { locale });
      window.localStorage.setItem('nexora-locale', locale);
      router.push('/dashboard');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Profile could not be saved. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form ref={formRef} onSubmit={submit} className="panel panel-pad" aria-busy={busy}>
      <div className="form-grid">
        <div className="field"><label htmlFor="display-name">Display name</label><input id="display-name" value={displayName} onChange={event => setDisplayName(event.target.value)} maxLength={80} required aria-invalid={Boolean(fieldErrors.displayName)} aria-describedby={fieldErrors.displayName ? 'display-name-error' : undefined}/>{fieldErrors.displayName && <small id="display-name-error" className="field-error">{fieldErrors.displayName}</small>}</div>
        <div className="field"><label htmlFor="username">Unique username</label><input id="username" value={username} onChange={event => setUsername(event.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))} minLength={3} maxLength={24} required aria-invalid={Boolean(fieldErrors.username)} aria-describedby={fieldErrors.username ? 'username-error username-hint' : 'username-hint'}/>{fieldErrors.username && <small id="username-error" className="field-error">{fieldErrors.username}</small>}<small id="username-hint">3–24 lowercase letters, numbers or underscores.</small></div>
        <div className="field"><label htmlFor="birth-date">Date of birth</label><input id="birth-date" type="date" value={birthDate} onChange={event => setBirthDate(event.target.value)} max={new Date().toISOString().slice(0, 10)} required aria-invalid={Boolean(fieldErrors.birthDate)} aria-describedby={fieldErrors.birthDate ? 'birth-date-error birth-date-hint' : 'birth-date-hint'}/>{fieldErrors.birthDate && <small id="birth-date-error" className="field-error">{fieldErrors.birthDate}</small>}<small id="birth-date-hint">Use the date shown on your birth record. Your exact date is private.</small></div>
        <div className="field"><label htmlFor="locale">Preferred language</label><select id="locale" value={locale} onChange={event => setLocale(event.target.value)} aria-invalid={Boolean(fieldErrors.locale)} aria-describedby={fieldErrors.locale ? 'locale-error' : undefined}><option value="en">English</option><option value="ur">اردو</option><option value="roman">Roman Urdu</option></select>{fieldErrors.locale && <small id="locale-error" className="field-error">{fieldErrors.locale}</small>}</div>
      </div>
      <div className="field"><label htmlFor="bio">About you</label><textarea id="bio" value={bio} onChange={event => setBio(event.target.value)} maxLength={240} placeholder="A short introduction (optional)." aria-invalid={Boolean(fieldErrors.bio)} aria-describedby={fieldErrors.bio ? 'bio-error' : undefined}/>{fieldErrors.bio && <small id="bio-error" className="field-error">{fieldErrors.bio}</small>}</div>
      <div className="field"><label htmlFor="interests">Hobbies and interests</label><input id="interests" value={interests} onChange={event => setInterests(event.target.value)} placeholder="Technology, books, football" aria-invalid={Boolean(fieldErrors.interests)} aria-describedby={fieldErrors.interests ? 'interests-error interests-hint' : 'interests-hint'}/>{fieldErrors.interests && <small id="interests-error" className="field-error">{fieldErrors.interests}</small>}<small id="interests-hint">Separate interests with commas. Up to 20, with 40 characters each.</small></div>
      <div className="field"><label htmlFor="dob-visibility">Birthday privacy</label><select id="dob-visibility" value={birthDateVisibility} onChange={event => setBirthDateVisibility(event.target.value)} aria-invalid={Boolean(fieldErrors.birthDateVisibility)} aria-describedby={fieldErrors.birthDateVisibility ? 'dob-visibility-error' : undefined}><option value="private">Only me — private</option><option value="friends">Friends may see day and month only</option></select>{fieldErrors.birthDateVisibility && <small id="dob-visibility-error" className="field-error">{fieldErrors.birthDateVisibility}</small>}</div>
      <label className="check-row"><input type="checkbox" checked={birthdayVisible} onChange={event => setBirthdayVisible(event.target.checked)} /> Show my birthday to friends (day and month only)</label>
      <div className="notice">Nexora is for people aged 13 and over. Accounts for users under 18 have stricter default messaging settings. Your birth year is never shown publicly.</div>
      <ErrorNotice message={error} onRetry={() => formRef.current?.requestSubmit()}/>
      <div className="form-actions"><button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'Saving profile…' : 'Save and continue'}</button></div>
    </form>
  );
}
