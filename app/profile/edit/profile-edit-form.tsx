'use client';
import Image from 'next/image';
import type { FormEvent } from 'react';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { validateProfileBasics } from '@/lib/contracts.mjs';
import { ErrorNotice } from '@/components/error-notice';
import { trackAppwriteEvent } from '@/lib/appwrite/analytics';

type ProfileEditDefaults = {
  username: string;
  displayName: string;
  bio: string;
  locale: string;
  interests: string[];
  websiteUrl: string;
  locationLabel: string;
  coverUrl: string;
};

type UploadStage = 'idle' | 'saving-profile' | 'uploading-cover' | 'processing-cover' | 'done';

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function normalizeCoverMimeType(file: File): string {
  const raw = (file.type || '').toLowerCase().trim();
  if (raw === 'image/jpg') return 'image/jpeg';
  if (raw === 'image/jpeg' || raw === 'image/png' || raw === 'image/webp') return raw;
  const name = (file.name || '').toLowerCase();
  if (name.endsWith('.jpg') || name.endsWith('.jpeg')) return 'image/jpeg';
  if (name.endsWith('.png')) return 'image/png';
  if (name.endsWith('.webp')) return 'image/webp';
  return raw;
}

async function materializeImageBlob(file: File, mimeType: string): Promise<{ blob: Blob; filename: string }> {
  const bytes = await file.arrayBuffer();
  const safeName = (file.name || 'cover.jpg').replace(/[^a-zA-Z0-9._-]/g, '_');
  return {
    blob: new Blob([bytes], { type: mimeType }),
    filename: safeName,
  };
}

async function uploadCoverWithProgress(
  file: File,
  onProgress: (percent: number, stage: 'uploading-cover' | 'processing-cover') => void,
): Promise<{ ok: boolean; status: number; payload: { error?: string; coverFileId?: string } }> {
  const mimeType = normalizeCoverMimeType(file);
  let uploadBlob: Blob;
  let uploadName: string;
  try {
    const materialized = await materializeImageBlob(file, mimeType);
    uploadBlob = materialized.blob;
    uploadName = materialized.filename;
  } catch (readError) {
    throw new Error(
      `Could not read the selected image from your device (${readError instanceof Error ? readError.message : 'file access error'}). Please pick the photo again.`,
    );
  }

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/profile/cover', true);
    xhr.timeout = 60000;

    xhr.upload.onprogress = (event) => {
      if (!event.lengthComputable) return;
      const rawPct = Math.round((event.loaded / event.total) * 100);
      const clamped = Math.min(99, Math.max(0, rawPct));
      onProgress(clamped, clamped >= 99 ? 'processing-cover' : 'uploading-cover');
    };

    xhr.upload.onload = () => {
      onProgress(100, 'processing-cover');
    };

    xhr.onload = () => {
      let payload: { error?: string; coverFileId?: string } = {};
      try {
        payload = JSON.parse(xhr.responseText || '{}');
      } catch {
        payload = xhr.status >= 400 ? { error: `Server returned HTTP ${xhr.status}.` } : {};
      }
      resolve({
        ok: xhr.status >= 200 && xhr.status < 300,
        status: xhr.status,
        payload,
      });
    };

    xhr.ontimeout = () => reject(new Error('Upload timed out (60s). Try a smaller image or stronger connection.'));
    xhr.onerror = () => {
      const fallback = new FormData();
      fallback.set('file', uploadBlob, uploadName);
      fetch('/api/profile/cover', { method: 'POST', body: fallback, credentials: 'same-origin' })
        .then(async (res) => {
          const payload = await res.json().catch(() => ({
            error: !res.ok ? `Server returned HTTP ${res.status}.` : undefined,
          }));
          resolve({ ok: res.ok, status: res.status, payload });
        })
        .catch((fetchErr) =>
          reject(
            new Error(
              `Network error while uploading cover image (${fetchErr instanceof Error ? fetchErr.message : 'connection failed'}). Check your connection and try again.`,
            ),
          ),
        );
    };
    xhr.onabort = () => reject(new Error('Upload was cancelled.'));

    const formData = new FormData();
    formData.set('file', uploadBlob, uploadName);
    xhr.send(formData);
  });
}

export function ProfileEditForm({ initial }: { initial: ProfileEditDefaults }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [username, setUsername] = useState(initial.username);
  const [displayName, setDisplayName] = useState(initial.displayName);
  const [bio, setBio] = useState(initial.bio);
  const [locale, setLocale] = useState(initial.locale);
  const [interests, setInterests] = useState(initial.interests.join(', '));
  const [websiteUrl, setWebsiteUrl] = useState(initial.websiteUrl);
  const [locationLabel, setLocationLabel] = useState(initial.locationLabel);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState('');
  const coverPreviewUrl = useRef<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState<UploadStage>('idle');
  const [uploadPercent, setUploadPercent] = useState(0);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => () => {
    if (coverPreviewUrl.current) URL.revokeObjectURL(coverPreviewUrl.current);
  }, []);

  function selectCover(file: File | null) {
    if (coverPreviewUrl.current) URL.revokeObjectURL(coverPreviewUrl.current);
    coverPreviewUrl.current = file ? URL.createObjectURL(file) : null;
    setCoverPreview(coverPreviewUrl.current ?? '');
    setCoverFile(file);
    setUploadPercent(0);
    setStage('idle');
    setStatusMessage('');
    setError('');
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const interestList = interests.split(',').map(value => value.trim()).filter(Boolean);
    const validation = validateProfileBasics({ username, displayName, bio, locale, interests: interestList, websiteUrl, locationLabel });
    setFieldErrors(validation);
    if (Object.keys(validation).length) {
      setError('Review the highlighted details before saving.');
      return;
    }
    if (coverFile && (coverFile.size > 8 * 1024 * 1024 || !['image/jpeg', 'image/png', 'image/webp'].includes(normalizeCoverMimeType(coverFile)))) {
      setError('Choose a JPG, PNG or WebP cover image up to 8 MB.');
      return;
    }

    setBusy(true);
    setError('');
    setStatusMessage('');
    setUploadPercent(0);
    setStage('saving-profile');
    try {
      const response = await fetch('/api/profile', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, displayName, bio, locale, interests: interestList, websiteUrl, locationLabel }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Profile update failed. Please try again.');
      trackAppwriteEvent('profile_updated', { locale });

      if (coverFile) {
        setStage('uploading-cover');
        setUploadPercent(1);
        const coverResponse = await uploadCoverWithProgress(coverFile, (pct, nextStage) => {
          setUploadPercent(pct);
          setStage(nextStage);
        });
        if (!coverResponse.ok) {
          setStage('idle');
          setUploadPercent(0);
          setError(`Your profile details were saved, but the cover image was not changed. ${coverResponse.payload.error || 'Choose another image and retry.'}`);
          return;
        }
        setUploadPercent(100);
        setStage('done');
        setStatusMessage('Cover uploaded successfully (100%). Redirecting to your profile…');
        trackAppwriteEvent('profile_cover_uploaded');
      } else {
        setStage('done');
        setStatusMessage('Profile saved! Redirecting…');
      }

      window.localStorage.setItem('nexora-locale', locale);
      router.push('/profile');
      router.refresh();
    } catch (caught) {
      setStage('idle');
      setUploadPercent(0);
      setError(caught instanceof Error ? caught.message : 'Profile update failed. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  const stageLabel =
    stage === 'saving-profile'
      ? 'Saving profile details…'
      : stage === 'uploading-cover'
        ? `Uploading cover image… ${uploadPercent}%`
        : stage === 'processing-cover'
          ? 'Processing & saving cover… 100%'
          : stage === 'done'
            ? 'All saved! 100%'
            : '';

  const buttonLabel = !busy
    ? 'Save profile changes'
    : stage === 'uploading-cover'
      ? `Uploading… ${uploadPercent}%`
      : stage === 'processing-cover'
        ? 'Finalizing cover…'
        : 'Saving profile…';

  return (
    <form ref={formRef} className="profile-editor-grid" onSubmit={submit} aria-busy={busy}>
      <section className="panel panel-pad profile-editor-main">
        <div className="field">
          <label htmlFor="edit-name">Display name</label>
          <input id="edit-name" value={displayName} onChange={event => setDisplayName(event.target.value)} maxLength={80} required aria-invalid={Boolean(fieldErrors.displayName)} aria-describedby={fieldErrors.displayName ? 'edit-name-error' : undefined}/>
          {fieldErrors.displayName && <small id="edit-name-error" className="field-error">{fieldErrors.displayName}</small>}
        </div>
        <div className="field">
          <label htmlFor="edit-username">Username</label>
          <input id="edit-username" value={username} onChange={event => setUsername(event.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))} minLength={3} maxLength={24} required aria-invalid={Boolean(fieldErrors.username)} aria-describedby={fieldErrors.username ? 'edit-username-error edit-username-hint' : 'edit-username-hint'}/>
          {fieldErrors.username && <small id="edit-username-error" className="field-error">{fieldErrors.username}</small>}
          <small id="edit-username-hint">3–24 lowercase letters, numbers or underscores.</small>
        </div>
        <div className="field">
          <label htmlFor="edit-bio">About you</label>
          <textarea id="edit-bio" value={bio} onChange={event => setBio(event.target.value)} maxLength={240} aria-invalid={Boolean(fieldErrors.bio)} aria-describedby={fieldErrors.bio ? 'edit-bio-error edit-bio-hint' : 'edit-bio-hint'}/>
          <small id="edit-bio-hint">A short introduction. Up to 240 characters.</small>
          {fieldErrors.bio && <small id="edit-bio-error" className="field-error">{fieldErrors.bio}</small>}
        </div>
        <div className="field">
          <label htmlFor="edit-interests">Interests</label>
          <input id="edit-interests" value={interests} onChange={event => setInterests(event.target.value)} aria-invalid={Boolean(fieldErrors.interests)} aria-describedby={fieldErrors.interests ? 'edit-interests-error edit-interests-hint' : 'edit-interests-hint'}/>
          <small id="edit-interests-hint">Separate up to 20 interests with commas.</small>
          {fieldErrors.interests && <small id="edit-interests-error" className="field-error">{fieldErrors.interests}</small>}
        </div>
        <div className="profile-editor-two-col">
          <div className="field">
            <label htmlFor="edit-location">Location label <span className="optional-label">Optional</span></label>
            <input id="edit-location" value={locationLabel} onChange={event => setLocationLabel(event.target.value)} maxLength={80} placeholder="City, country" aria-invalid={Boolean(fieldErrors.locationLabel)} aria-describedby={fieldErrors.locationLabel ? 'edit-location-error edit-location-hint' : 'edit-location-hint'}/>
            <small id="edit-location-hint">Only share a broad location you are comfortable showing.</small>
            {fieldErrors.locationLabel && <small id="edit-location-error" className="field-error">{fieldErrors.locationLabel}</small>}
          </div>
          <div className="field">
            <label htmlFor="edit-website">Website <span className="optional-label">Optional</span></label>
            <input id="edit-website" value={websiteUrl} onChange={event => setWebsiteUrl(event.target.value)} maxLength={2048} placeholder="https://example.com" inputMode="url" aria-invalid={Boolean(fieldErrors.websiteUrl)} aria-describedby={fieldErrors.websiteUrl ? 'edit-website-error edit-website-hint' : 'edit-website-hint'}/>
            <small id="edit-website-hint">Use a secure HTTPS link.</small>
            {fieldErrors.websiteUrl && <small id="edit-website-error" className="field-error">{fieldErrors.websiteUrl}</small>}
          </div>
        </div>
        <div className="field">
          <label htmlFor="edit-locale">Preferred language</label>
          <select id="edit-locale" value={locale} onChange={event => setLocale(event.target.value)} aria-invalid={Boolean(fieldErrors.locale)} aria-describedby={fieldErrors.locale ? 'edit-locale-error' : undefined}>
            <option value="en">English</option><option value="ur">اردو</option><option value="roman">Roman Urdu</option>
          </select>
          {fieldErrors.locale && <small id="edit-locale-error" className="field-error">{fieldErrors.locale}</small>}
        </div>
      </section>

      <aside className="profile-editor-side">
        <section className="panel panel-pad profile-cover-editor">
          <span className="eyebrow">PROFILE COVER</span>
          <h2 className="display">Set the first impression.</h2>
          <div className="profile-cover-preview">
            <Image src={coverPreview || initial.coverUrl} alt="Current Nexora profile cover preview" width={1672} height={941} unoptimized priority />
          </div>
          <div className="field">
            <label htmlFor="edit-cover">Upload a cover image</label>
            <input id="edit-cover" type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={event => selectCover(event.target.files?.[0] ?? null)} aria-describedby="edit-cover-hint" />
            <small id="edit-cover-hint">JPG, PNG or WebP. Maximum 8 MB. Leave empty to keep your current cover.</small>
          </div>
          {coverFile && (
            <p className="cover-selected">
              Selected: {coverFile.name} ({formatBytes(coverFile.size)})
            </p>
          )}
          {(stage === 'saving-profile' || stage === 'uploading-cover' || stage === 'processing-cover' || stage === 'done') && (
            <div className="upload-progress-box" role="status" aria-live="polite">
              <div className="upload-progress-header">
                <span>{stageLabel}</span>
                <strong>{stage === 'saving-profile' ? '…' : `${uploadPercent}%`}</strong>
              </div>
              <div
                className="upload-progress-track"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={stage === 'saving-profile' ? 12 : uploadPercent}
                aria-label="Cover image upload progress"
              >
                <div
                  className={`upload-progress-fill${stage === 'saving-profile' ? ' is-indeterminate' : ''}`}
                  style={{ width: `${stage === 'saving-profile' ? 35 : uploadPercent}%` }}
                />
              </div>
            </div>
          )}
          {statusMessage && <p className="success" role="status">{statusMessage}</p>}
        </section>
        <section className="panel panel-pad profile-editor-note">
          <span className="eyebrow">A SMALL REMINDER</span>
          <p>Your exact date of birth stays in your private account details. A location label and website are optional profile details, so only add what you want other members to see.</p>
        </section>
        <ErrorNotice message={error} onRetry={() => formRef.current?.requestSubmit()}/>
        <button className="btn btn-primary profile-save-button" disabled={busy}>{buttonLabel}</button>
      </aside>
    </form>
  );
}
