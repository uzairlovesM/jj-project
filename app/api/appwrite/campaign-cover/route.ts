import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { resolveNexoraActor } from '@/lib/dal/firebase-profile';
import { checkRateLimit, hasValidImageSignature } from '@/lib/api-utils';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_COVER_SIZE_BYTES = 12 * 1024 * 1024;
const ALLOWED_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
  'image/bmp',
  'image/heic',
  'image/heif',
  'image/tiff',
]);
const RESPONSE_HEADERS = {
  'Cache-Control': 'private, no-store, max-age=0',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
} as const;

function normalizeMimeType(file: File): string {
  const raw = (file.type || '').toLowerCase().trim();
  if (raw === 'image/jpg' || raw === 'image/pjpeg') return 'image/jpeg';
  if (raw === 'image/x-png') return 'image/png';
  if (raw === 'image/x-ms-bmp') return 'image/bmp';
  if (raw && ALLOWED_TYPES.has(raw)) return raw;
  const name = (file.name || '').toLowerCase();
  if (name.endsWith('.jpg') || name.endsWith('.jpeg') || name.endsWith('.jfif')) return 'image/jpeg';
  if (name.endsWith('.png')) return 'image/png';
  if (name.endsWith('.webp')) return 'image/webp';
  if (name.endsWith('.gif')) return 'image/gif';
  if (name.endsWith('.avif')) return 'image/avif';
  if (name.endsWith('.bmp')) return 'image/bmp';
  if (name.endsWith('.heic')) return 'image/heic';
  if (name.endsWith('.heif')) return 'image/heif';
  if (name.endsWith('.tif') || name.endsWith('.tiff')) return 'image/tiff';
  return raw;
}

export async function POST(request: Request) {
  try {
    const supabase = await createSupabaseServerClient();
    const [actor, form] = await Promise.all([
      resolveNexoraActor(supabase),
      request.formData(),
    ]);
    if (actor.status === 'firebase_unlinked') {
      return NextResponse.json(
        { error: 'Link your Firebase account to your Nexora profile in Settings first.', code: 'PROFILE_NOT_LINKED' },
        { status: 409, headers: RESPONSE_HEADERS },
      );
    }
    if (actor.status !== 'authenticated') {
      return NextResponse.json({ error: 'Your session has expired. Sign in again.' }, { status: 401, headers: RESPONSE_HEADERS });
    }
    const { userId } = actor;

    const file = form.get('file');
    if (!(file instanceof File)) return NextResponse.json({ error: 'Select an image to use as the campaign cover.' }, { status: 400, headers: RESPONSE_HEADERS });
    if (file.size < 1 || file.size > MAX_COVER_SIZE_BYTES) {
      return NextResponse.json({ error: 'Campaign covers must be between 1 byte and 12 MB.' }, { status: 413, headers: RESPONSE_HEADERS });
    }
    const mimeType = normalizeMimeType(file);
    const rate = checkRateLimit(`campaign-cover:${userId}`, 15, 60_000);
    if (!rate.allowed) {
      return NextResponse.json({ error: 'Too many uploads. Please wait a moment.' }, { status: 429, headers: RESPONSE_HEADERS });
    }
    if (!ALLOWED_TYPES.has(mimeType)) {
      return NextResponse.json({ error: `Unsupported image format (${mimeType || 'unknown'}). Try JPG, PNG, WebP, GIF, AVIF, BMP, HEIC, or TIFF.` }, { status: 415, headers: RESPONSE_HEADERS });
    }

    const signature = new Uint8Array(await file.slice(0, 16).arrayBuffer());
    if (!hasValidImageSignature(signature, mimeType)) {
      return NextResponse.json({ error: 'The selected file does not match its image type.' }, { status: 415, headers: RESPONSE_HEADERS });
    }
    const endpoint = (process.env.APPWRITE_ENDPOINT || 'https://sgp.cloud.appwrite.io/v1').replace(/\/$/, '');
    const project = process.env.APPWRITE_PROJECT_ID;
    const key = process.env.APPWRITE_API_KEY;
    const bucket = process.env.APPWRITE_MEDIA_BUCKET_ID;
    if (!project || !key || !bucket) {
      return NextResponse.json({ error: 'Campaign cover storage is not configured. Contact support.' }, { status: 503, headers: RESPONSE_HEADERS });
    }

    const body = new FormData();
    body.set('fileId', crypto.randomUUID().replaceAll('-', ''));
    body.set('file', file, file.name || 'campaign-cover.webp');
    const response = await fetch(`${endpoint}/storage/buckets/${encodeURIComponent(bucket)}/files`, {
      method: 'POST',
      headers: { 'X-Appwrite-Project': project, 'X-Appwrite-Key': key },
      body,
      cache: 'no-store',
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || typeof payload.$id !== 'string') {
      return NextResponse.json({ error: 'Campaign cover could not be uploaded. Check the file and try again.' }, { status: response.status || 502, headers: RESPONSE_HEADERS });
    }
    return NextResponse.json({ fileId: payload.$id }, { status: 201, headers: RESPONSE_HEADERS });
  } catch {
    return NextResponse.json({ error: 'Campaign cover could not be uploaded. Check your connection and try again.' }, { status: 500, headers: RESPONSE_HEADERS });
  }
}
