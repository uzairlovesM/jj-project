import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { resolveNexoraActor } from '@/lib/dal/firebase-profile';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_COVER_BYTES = 12 * 1024 * 1024;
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

function hasValidImageSignature(bytes: Uint8Array, mimeType: string) {
  if (bytes.length < 4) return false;
  if (mimeType === 'image/jpeg') return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (mimeType === 'image/png') return bytes.slice(0, 8).join(',') === '137,80,78,71,13,10,26,10';
  if (mimeType === 'image/webp') {
    return (
      bytes.length >= 12 &&
      String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' &&
      String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP'
    );
  }
  if (mimeType === 'image/gif') {
    const header = String.fromCharCode(...bytes.slice(0, 6));
    return header === 'GIF87a' || header === 'GIF89a';
  }
  if (mimeType === 'image/bmp') return bytes[0] === 0x42 && bytes[1] === 0x4d;
  if (mimeType === 'image/tiff') {
    return (
      (bytes[0] === 0x49 && bytes[1] === 0x49 && bytes[2] === 0x2a && bytes[3] === 0x00) ||
      (bytes[0] === 0x4d && bytes[1] === 0x4d && bytes[2] === 0x00 && bytes[3] === 0x2a)
    );
  }
  if (mimeType === 'image/avif' || mimeType === 'image/heic' || mimeType === 'image/heif') {
    return bytes.length >= 12 && String.fromCharCode(...bytes.slice(4, 8)) === 'ftyp';
  }
  return false;
}

export async function POST(request: Request) {
  try {
    const supabase = await createSupabaseServerClient();

    // Parallelize auth check + multipart body parsing for lower latency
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
      return NextResponse.json(
        { error: 'Your session has expired. Sign in again.' },
        { status: 401, headers: RESPONSE_HEADERS },
      );
    }
    const user = { id: actor.userId };
    const { db, isAdminClient } = actor;

    const file = form.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: 'Choose a valid image file for your profile cover.' },
        { status: 400, headers: RESPONSE_HEADERS },
      );
    }
    if (file.size < 1 || file.size > MAX_COVER_BYTES) {
      return NextResponse.json(
        { error: 'Profile covers must be between 1 byte and 12 MB.' },
        { status: 413, headers: RESPONSE_HEADERS },
      );
    }

    const mimeType = normalizeMimeType(file);
    if (!ALLOWED_TYPES.has(mimeType)) {
      return NextResponse.json(
        { error: `Unsupported image format (${mimeType || 'unknown'}). Try JPG, PNG, WebP, GIF, AVIF, BMP, HEIC, or TIFF.` },
        { status: 415, headers: RESPONSE_HEADERS },
      );
    }

    const signature = new Uint8Array(await file.slice(0, 16).arrayBuffer());
    if (!hasValidImageSignature(signature, mimeType)) {
      return NextResponse.json(
        { error: 'The selected file does not match its image type.' },
        { status: 415, headers: RESPONSE_HEADERS },
      );
    }

    const endpoint = (process.env.APPWRITE_ENDPOINT || 'https://sgp.cloud.appwrite.io/v1').replace(/\/$/, '');
    const project = process.env.APPWRITE_PROJECT_ID;
    const key = process.env.APPWRITE_API_KEY;
    const bucket = process.env.APPWRITE_MEDIA_BUCKET_ID;
    if (!project || !key || !bucket) {
      return NextResponse.json(
        { error: 'Profile image storage is not configured on the server yet. Add APPWRITE_PROJECT_ID, APPWRITE_MEDIA_BUCKET_ID, and APPWRITE_API_KEY in Vercel.' },
        { status: 503, headers: RESPONSE_HEADERS },
      );
    }

    const ownerPrefix = user.id.replaceAll('-', '').slice(0, 16);
    const randomSuffix = crypto.randomUUID().replaceAll('-', '').slice(0, 20);
    const fileId = `${ownerPrefix}${randomSuffix}`;

    const upload = new FormData();
    upload.set('fileId', fileId);
    upload.set('file', file, file.name || 'cover.webp');

    // Parallelize reading previous cover ID + uploading the new image to Appwrite!
    const [profileResult, uploadResponse] = await Promise.all([
      db.from('nexora_profiles').select('cover_file_id').eq('id', user.id).maybeSingle(),
      fetch(`${endpoint}/storage/buckets/${encodeURIComponent(bucket)}/files`, {
        method: 'POST',
        headers: { 'X-Appwrite-Project': project, 'X-Appwrite-Key': key },
        body: upload,
        cache: 'no-store',
      }),
    ]);

    const currentProfile = profileResult.data;
    const previousCoverId = currentProfile?.cover_file_id ?? null;

    const uploaded = await uploadResponse.json().catch(() => ({}));
    if (!uploadResponse.ok || typeof uploaded.$id !== 'string') {
      return NextResponse.json(
        { error: `Profile cover could not be uploaded to storage (HTTP ${uploadResponse.status || 502}). Check the file and try again.` },
        { status: uploadResponse.status || 502, headers: RESPONSE_HEADERS },
      );
    }

    const updateResult = isAdminClient
      ? await db.from('nexora_profiles').update({ cover_file_id: uploaded.$id }).eq('id', user.id)
      : await supabase.rpc('update_profile_cover', { p_cover_file_id: uploaded.$id });
    if (updateResult.error) {
      await fetch(`${endpoint}/storage/buckets/${encodeURIComponent(bucket)}/files/${encodeURIComponent(uploaded.$id)}`, {
        method: 'DELETE',
        headers: { 'X-Appwrite-Project': project, 'X-Appwrite-Key': key },
        cache: 'no-store',
      }).catch(() => undefined);
      return NextResponse.json(
        { error: 'The image uploaded, but it could not be attached to your profile. Please retry.' },
        { status: 400, headers: RESPONSE_HEADERS },
      );
    }

    // Delete old cover without delaying the client response
    if (previousCoverId && previousCoverId !== uploaded.$id) {
      void fetch(`${endpoint}/storage/buckets/${encodeURIComponent(bucket)}/files/${encodeURIComponent(previousCoverId)}`, {
        method: 'DELETE',
        headers: { 'X-Appwrite-Project': project, 'X-Appwrite-Key': key },
        cache: 'no-store',
      }).catch(() => undefined);
    }

    return NextResponse.json({ coverFileId: uploaded.$id }, { status: 201, headers: RESPONSE_HEADERS });
  } catch {
    return NextResponse.json(
      { error: 'Profile cover could not be updated. Check your connection and try again.' },
      { status: 500, headers: RESPONSE_HEADERS },
    );
  }
}
