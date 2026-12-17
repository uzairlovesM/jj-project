import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_COVER_BYTES = 8 * 1024 * 1024;
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const RESPONSE_HEADERS = {
  'Cache-Control': 'private, no-store, max-age=0',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
} as const;

function normalizeMimeType(file: File): string {
  const raw = (file.type || '').toLowerCase().trim();
  if (raw === 'image/jpg') return 'image/jpeg';
  if (raw && ALLOWED_TYPES.has(raw)) return raw;
  const name = (file.name || '').toLowerCase();
  if (name.endsWith('.jpg') || name.endsWith('.jpeg')) return 'image/jpeg';
  if (name.endsWith('.png')) return 'image/png';
  if (name.endsWith('.webp')) return 'image/webp';
  return raw;
}

function hasValidImageSignature(bytes: Uint8Array, mimeType: string) {
  if (mimeType === 'image/jpeg') return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (mimeType === 'image/png') return bytes.slice(0, 8).join(',') === '137,80,78,71,13,10,26,10';
  if (mimeType === 'image/webp') return String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP';
  return false;
}

export async function POST(request: Request) {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Your session has expired. Sign in again.' }, { status: 401, headers: RESPONSE_HEADERS });

    const { data: currentProfile, error: currentProfileError } = await supabase.from('nexora_profiles')
      .select('cover_file_id').eq('id', user.id).maybeSingle();
    if (currentProfileError || !currentProfile) return NextResponse.json({ error: 'Your profile could not be loaded. Refresh and try again.' }, { status: 500, headers: RESPONSE_HEADERS });
    const previousCoverId = currentProfile.cover_file_id;

    const form = await request.formData();
    const file = form.get('file');
    if (!(file instanceof File)) return NextResponse.json({ error: 'Choose a JPG, PNG or WebP image for your profile cover.' }, { status: 400, headers: RESPONSE_HEADERS });
    if (file.size < 1 || file.size > MAX_COVER_BYTES) return NextResponse.json({ error: 'Profile covers must be between 1 byte and 8 MB.' }, { status: 413, headers: RESPONSE_HEADERS });
    const mimeType = normalizeMimeType(file);
    if (!ALLOWED_TYPES.has(mimeType)) return NextResponse.json({ error: 'Use a JPG, PNG or WebP profile cover.' }, { status: 415, headers: RESPONSE_HEADERS });
    const signature = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    if (!hasValidImageSignature(signature, mimeType)) return NextResponse.json({ error: 'The selected file does not match its image type.' }, { status: 415, headers: RESPONSE_HEADERS });

    const endpoint = (process.env.APPWRITE_ENDPOINT || 'https://sgp.cloud.appwrite.io/v1').replace(/\/$/, '');
    const project = process.env.APPWRITE_PROJECT_ID;
    const key = process.env.APPWRITE_API_KEY;
    const bucket = process.env.APPWRITE_MEDIA_BUCKET_ID;
    if (!project || !key || !bucket) return NextResponse.json({ error: 'Profile image storage is not configured on the server yet. Add APPWRITE_PROJECT_ID, APPWRITE_MEDIA_BUCKET_ID, and APPWRITE_API_KEY in Vercel.' }, { status: 503, headers: RESPONSE_HEADERS });

    const ownerPrefix = user.id.replaceAll('-', '').slice(0, 16);
    const randomSuffix = crypto.randomUUID().replaceAll('-', '').slice(0, 20);
    const fileId = `${ownerPrefix}${randomSuffix}`;
    const upload = new FormData();
    upload.set('fileId', fileId);
    upload.set('file', file, file.name);
    const uploadResponse = await fetch(`${endpoint}/storage/buckets/${encodeURIComponent(bucket)}/files`, {
      method: 'POST',
      headers: { 'X-Appwrite-Project': project, 'X-Appwrite-Key': key },
      body: upload,
      cache: 'no-store',
    });
    const uploaded = await uploadResponse.json().catch(() => ({}));
    if (!uploadResponse.ok || typeof uploaded.$id !== 'string') {
      return NextResponse.json({ error: `Profile cover could not be uploaded to storage (HTTP ${uploadResponse.status || 502}). Check the file and try again.` }, { status: uploadResponse.status || 502, headers: RESPONSE_HEADERS });
    }

    const { error } = await supabase.rpc('update_profile_cover', { p_cover_file_id: uploaded.$id });
    if (error) {
      await fetch(`${endpoint}/storage/buckets/${encodeURIComponent(bucket)}/files/${encodeURIComponent(uploaded.$id)}`, {
        method: 'DELETE', headers: { 'X-Appwrite-Project': project, 'X-Appwrite-Key': key }, cache: 'no-store',
      }).catch(() => undefined);
      return NextResponse.json({ error: 'The image uploaded, but it could not be attached to your profile. Please retry.' }, { status: 400, headers: RESPONSE_HEADERS });
    }

    if (previousCoverId && previousCoverId !== uploaded.$id) {
      await fetch(`${endpoint}/storage/buckets/${encodeURIComponent(bucket)}/files/${encodeURIComponent(previousCoverId)}`, {
        method: 'DELETE', headers: { 'X-Appwrite-Project': project, 'X-Appwrite-Key': key }, cache: 'no-store',
      }).catch(() => undefined);
    }

    return NextResponse.json({ coverFileId: uploaded.$id }, { status: 201, headers: RESPONSE_HEADERS });
  } catch {
    return NextResponse.json({ error: 'Profile cover could not be updated. Check your connection and try again.' }, { status: 500, headers: RESPONSE_HEADERS });
  }
}
