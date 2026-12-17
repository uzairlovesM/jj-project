'use client';
import Image from 'next/image';
import type { FormEvent } from 'react';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { validateProfileBasics } from '@/lib/contracts.mjs';
import { ErrorNotice } from '@/components/error-notice';
import { CoverCropper } from '@/components/cover-cropper';
import { trackAppwriteEvent } from '@/lib/appwrite/analytics';
import { fetchJsonFast } from '@/lib/http-client';
import {
  formatBytes,
  formatSpeed,
  isAnyImageFile,
  MAX_COVER_UPLOAD_BYTES,
  prepareFileForUpload,
  startCoverUpload,
  type UploadProgressInfo,
  type UploadTaskHandle,
} from '@/lib/image-upload';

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

type CoverUploadState = 'idle' | 'cropping' | 'preparing' | 'uploading' | 'processing' | 'done' | 'error';

export function ProfileEditForm({ initial }: { initial: ProfileEditDefaults }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const uploadHandleRef = useRef<UploadTaskHandle | null>(null);
  const coverPreviewUrl = useRef<string | null>(null);

  const [username, setUsername] = useState(initial.username);
  const [displayName, setDisplayName] = useState(initial.displayName);
  const [bio, setBio] = useState(initial.bio);
  const [locale, setLocale] = useState(initial.locale);
  const [interests, setInterests] = useState(initial.interests.join(', '));
  const [websiteUrl, setWebsiteUrl] = useState(initial.websiteUrl);
  const [locationLabel, setLocationLabel] = useState(initial.locationLabel);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [rawPreview, setRawPreview] = useState('');
  const [coverPreview, setCoverPreview] = useState('');
  const [coverState, setCoverState] = useState<CoverUploadState>('idle');
  const [progress, setProgress] = useState<UploadProgressInfo>({
    percent: 0,
    loaded: 0,
    total: 0,
    speedBps: 0,
    stage: 'uploading',
  });
  const [coverError, setCoverError] = useState('');
  const [coverSuccess, setCoverSuccess] = useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => () => {
    uploadHandleRef.current?.cancel();
    if (coverPreviewUrl.current) URL.revokeObjectURL(coverPreviewUrl.current);
  }, []);

  function clearRawPreview() {
    if (rawPreview) URL.revokeObjectURL(rawPreview);
    setRawPreview('');
  }

  function setSavedPreview(nextUrl: string) {
    if (coverPreviewUrl.current) URL.revokeObjectURL(coverPreviewUrl.current);
    coverPreviewUrl.current = nextUrl;
    setCoverPreview(nextUrl);
  }

  function handleSelectCover(file: File | null) {
    setCoverError('');
    setCoverSuccess('');
    if (!file) {
      setSelectedFile(null);
      clearRawPreview();
      setCoverState('idle');
      return;
    }
    if (!isAnyImageFile(file)) {
      setCoverError('Please choose an image file (JPG, PNG, WebP, GIF, AVIF, BMP, HEIC, TIFF, SVG, etc.).');
      setCoverState('error');
      return;
    }
    if (file.size > MAX_COVER_UPLOAD_BYTES) {
      setCoverError(`Image is too large (${formatBytes(file.size)}). Maximum allowed size is 12 MB.`);
      setCoverState('error');
      return;
    }

    clearRawPreview();
    const url = URL.createObjectURL(file);
    setSelectedFile(file);
    setRawPreview(url);
    setCoverState('cropping');
  }

  async function runInstantUpload(blob: Blob, filename: string, previewUrl?: string) {
    uploadHandleRef.current?.cancel();
    if (previewUrl) setSavedPreview(previewUrl);
    clearRawPreview();
    setCoverError('');
    setCoverSuccess('');
    setCoverState('uploading');
    setProgress({ percent: 1, loaded: 0, total: blob.size, speedBps: 0, stage: 'uploading' });

    const handle = startCoverUpload(blob, filename, (info) => {
      setProgress(info);
      if (info.stage === 'processing') setCoverState('processing');
      else if (info.stage === 'done') setCoverState('done');
      else setCoverState('uploading');
    });
    uploadHandleRef.current = handle;

    try {
      const coverResponse = await handle.promise;
      if (!coverResponse.ok) {
        setCoverState('error');
        setCoverError(coverResponse.payload.error || `Upload failed (HTTP ${coverResponse.status}). Tap retry to try again.`);
        return;
      }
      setCoverState('done');
      setCoverSuccess(`Cover uploaded & saved (${formatBytes(blob.size)}) — 100%!`);
      trackAppwriteEvent('profile_cover_uploaded');
      router.refresh();
    } catch (err) {
      setCoverState('error');
      setCoverError(err instanceof Error ? err.message : 'Upload failed. Check your connection and try again.');
    } finally {
      uploadHandleRef.current = null;
    }
  }

  async function handleSkipCropUpload() {
    if (!selectedFile) return;
    setCoverError('');
    setCoverState('preparing');
    try {
      const prepared = await prepareFileForUpload(selectedFile);
      const previewUrl = URL.createObjectURL(prepared.blob);
      await runInstantUpload(prepared.blob, prepared.filename, previewUrl);
    } catch (err) {
      setCoverState('error');
      setCoverError(err instanceof Error ? err.message : 'Could not prepare this image for upload.');
    }
  }

  function handleCancelCrop() {
    setSelectedFile(null);
    clearRawPreview();
    setCoverState('idle');
    setCoverError('');
  }

  function handleCancelUpload() {
    uploadHandleRef.current?.cancel();
    uploadHandleRef.current = null;
    setCoverState('idle');
    setCoverError('Upload cancelled. Choose a photo to try again.');
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const interestList = interests.split(',').map((value) => value.trim()).filter(Boolean);
    const validation = validateProfileBasics({ username, displayName, bio, locale, interests: interestList, websiteUrl, locationLabel });
    setFieldErrors(validation);
    if (Object.keys(validation).length) {
      setError('Review the highlighted details before saving.');
      return;
    }

    setBusy(true);
    setError('');
    setStatusMessage('');
    try {
      const response = await fetchJsonFast<{ error?: string }>('/api/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, displayName, bio, locale, interests: interestList, websiteUrl, locationLabel }),
        timeoutMs: 15000,
        retries: 1,
      });
      if (!response.ok) throw new Error(response.data.error || 'Profile update failed. Please try again.');
      trackAppwriteEvent('profile_updated', { locale });

      setStatusMessage('Profile saved! Redirecting…');
      window.localStorage.setItem('nexora-locale', locale);
      router.push('/profile');
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Profile update failed. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  const isUploading = coverState === 'preparing' || coverState === 'uploading' || coverState === 'processing';
  const stageText =
    coverState === 'preparing'
      ? 'Optimizing image format…'
      : coverState === 'uploading'
        ? `Uploading cover… ${progress.percent}%`
        : coverState === 'processing'
          ? 'Saving to profile… 99%'
          : coverState === 'done'
            ? 'Cover saved! 100%'
            : '';

  return (
    <form ref={formRef} className="profile-editor-grid" onSubmit={submit} aria-busy={busy}>
      <section className="panel panel-pad profile-editor-main">
        <div className="field">
          <label htmlFor="edit-name">Display name</label>
          <input id="edit-name" value={displayName} onChange={(event) => setDisplayName(event.target.value)} maxLength={80} required aria-invalid={Boolean(fieldErrors.displayName)} aria-describedby={fieldErrors.displayName ? 'edit-name-error' : undefined} />
          {fieldErrors.displayName && <small id="edit-name-error" className="field-error">{fieldErrors.displayName}</small>}
        </div>
        <div className="field">
          <label htmlFor="edit-username">Username</label>
          <input id="edit-username" value={username} onChange={(event) => setUsername(event.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))} minLength={3} maxLength={24} required aria-invalid={Boolean(fieldErrors.username)} aria-describedby={fieldErrors.username ? 'edit-username-error edit-username-hint' : 'edit-username-hint'} />
          {fieldErrors.username && <small id="edit-username-error" className="field-error">{fieldErrors.username}</small>}
          <small id="edit-username-hint">3–24 lowercase letters, numbers or underscores.</small>
        </div>
        <div className="field">
          <label htmlFor="edit-bio">About you</label>
          <textarea id="edit-bio" value={bio} onChange={(event) => setBio(event.target.value)} maxLength={240} aria-invalid={Boolean(fieldErrors.bio)} aria-describedby={fieldErrors.bio ? 'edit-bio-error edit-bio-hint' : 'edit-bio-hint'} />
          <small id="edit-bio-hint">A short introduction. Up to 240 characters.</small>
          {fieldErrors.bio && <small id="edit-bio-error" className="field-error">{fieldErrors.bio}</small>}
        </div>
        <div className="field">
          <label htmlFor="edit-interests">Interests</label>
          <input id="edit-interests" value={interests} onChange={(event) => setInterests(event.target.value)} aria-invalid={Boolean(fieldErrors.interests)} aria-describedby={fieldErrors.interests ? 'edit-interests-error edit-interests-hint' : 'edit-interests-hint'} />
          <small id="edit-interests-hint">Separate up to 20 interests with commas.</small>
          {fieldErrors.interests && <small id="edit-interests-error" className="field-error">{fieldErrors.interests}</small>}
        </div>
        <div className="profile-editor-two-col">
          <div className="field">
            <label htmlFor="edit-location">Location label <span className="optional-label">Optional</span></label>
            <input id="edit-location" value={locationLabel} onChange={(event) => setLocationLabel(event.target.value)} maxLength={80} placeholder="City, country" aria-invalid={Boolean(fieldErrors.locationLabel)} aria-describedby={fieldErrors.locationLabel ? 'edit-location-error edit-location-hint' : 'edit-location-hint'} />
            <small id="edit-location-hint">Only share a broad location you are comfortable showing.</small>
            {fieldErrors.locationLabel && <small id="edit-location-error" className="field-error">{fieldErrors.locationLabel}</small>}
          </div>
          <div className="field">
            <label htmlFor="edit-website">Website <span className="optional-label">Optional</span></label>
            <input id="edit-website" value={websiteUrl} onChange={(event) => setWebsiteUrl(event.target.value)} maxLength={2048} placeholder="https://example.com" inputMode="url" aria-invalid={Boolean(fieldErrors.websiteUrl)} aria-describedby={fieldErrors.websiteUrl ? 'edit-website-error edit-website-hint' : 'edit-website-hint'} />
            <small id="edit-website-hint">Use a secure HTTPS link.</small>
            {fieldErrors.websiteUrl && <small id="edit-website-error" className="field-error">{fieldErrors.websiteUrl}</small>}
          </div>
        </div>
        <div className="field">
          <label htmlFor="edit-locale">Preferred language</label>
          <select id="edit-locale" value={locale} onChange={(event) => setLocale(event.target.value)} aria-invalid={Boolean(fieldErrors.locale)} aria-describedby={fieldErrors.locale ? 'edit-locale-error' : undefined}>
            <option value="en">English</option><option value="ur">اردو</option><option value="roman">Roman Urdu</option>
          </select>
          {fieldErrors.locale && <small id="edit-locale-error" className="field-error">{fieldErrors.locale}</small>}
        </div>
      </section>

      <aside className="profile-editor-side">
        <section className="panel panel-pad profile-cover-editor">
          <span className="eyebrow">PROFILE COVER · INSTANT UPLOAD</span>
          <h2 className="display">Set the first impression.</h2>
          <div className="profile-cover-preview">
            <Image src={coverPreview || initial.coverUrl} alt="Current Nexora profile cover preview" width={1672} height={941} unoptimized priority />
          </div>
          <div className="field">
            <label htmlFor="edit-cover">Choose &amp; crop a cover image</label>
            <input
              id="edit-cover"
              type="file"
              accept="image/*"
              disabled={isUploading}
              onChange={(event) => handleSelectCover(event.target.files?.[0] ?? null)}
              aria-describedby="edit-cover-hint"
            />
            <small id="edit-cover-hint">
              Any image format (JPG, PNG, WebP, GIF, AVIF, BMP, HEIC, TIFF, SVG). Max 12 MB. Auto-uploads instantly after crop — no need to wait for Submit.
            </small>
          </div>

          {coverState === 'cropping' && selectedFile && rawPreview && (
            <CoverCropper
              file={selectedFile}
              previewUrl={rawPreview}
              onCancel={handleCancelCrop}
              onSkipCrop={handleSkipCropUpload}
              onConfirm={({ blob, filename, previewUrl }) => {
                void runInstantUpload(blob, filename, previewUrl);
              }}
            />
          )}

          {(isUploading || coverState === 'done') && (
            <div className="upload-progress-box" role="status" aria-live="polite" style={{ marginTop: '0.75rem' }}>
              <div className="upload-progress-header">
                <span>{stageText}</span>
                <strong>{coverState === 'preparing' ? '…' : `${progress.percent}%`}</strong>
              </div>
              <div
                className="upload-progress-track"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={coverState === 'preparing' ? 12 : progress.percent}
                aria-label="Cover image upload progress"
              >
                <div
                  className={`upload-progress-fill${coverState === 'preparing' || coverState === 'processing' ? ' is-indeterminate' : ''}`}
                  style={{ width: `${coverState === 'preparing' ? 28 : progress.percent}%` }}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.4rem', fontSize: '0.76rem', color: 'var(--ink-300)' }}>
                <span>
                  {progress.total > 0 ? `${formatBytes(progress.loaded)} / ${formatBytes(progress.total)}` : ''}
                  {progress.speedBps > 0 && coverState === 'uploading' ? ` · ${formatSpeed(progress.speedBps)}` : ''}
                </span>
                {coverState === 'uploading' && (
                  <button type="button" className="btn btn-ghost" style={{ padding: '0.15rem 0.5rem', fontSize: '0.75rem' }} onClick={handleCancelUpload}>
                    Cancel
                  </button>
                )}
              </div>
            </div>
          )}

          {coverSuccess && <p className="success" role="status" style={{ marginTop: '0.6rem' }}>{coverSuccess}</p>}
          {coverError && <ErrorNotice message={coverError} onRetry={selectedFile ? () => void handleSkipCropUpload() : undefined} />}
        </section>

        <section className="panel panel-pad profile-editor-note">
          <span className="eyebrow">A SMALL REMINDER</span>
          <p>Your exact date of birth stays in your private account details. A location label and website are optional profile details, so only add what you want other members to see.</p>
        </section>
        <ErrorNotice message={error} onRetry={() => formRef.current?.requestSubmit()} />
        {statusMessage && <p className="success" role="status">{statusMessage}</p>}
        <button className="btn btn-primary profile-save-button" disabled={busy || isUploading}>
          {busy ? 'Saving profile…' : isUploading ? `Uploading cover… ${progress.percent}%` : 'Save profile changes'}
        </button>
      </aside>
    </form>
  );
}
