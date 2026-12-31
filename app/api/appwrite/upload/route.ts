import { toPublicErrorMessage } from '@/lib/contracts.mjs';
import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { resolveNexoraActor } from '@/lib/dal/firebase-profile';
import { checkRateLimit, hasValidImageSignature, isValidUuid } from '@/lib/api-utils';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_FILE_BYTES = 20 * 1024 * 1024;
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
  'video/mp4',
  'video/webm',
  'audio/webm',
  'audio/ogg',
  'audio/mpeg',
  'application/pdf',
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
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401, headers: RESPONSE_HEADERS });
    }
    const { userId, db } = actor;

    const file = form.get('file');
    const conversationId = form.get('conversationId');
    if (!(file instanceof File) || !isValidUuid(conversationId)) {
      return NextResponse.json({ error: 'A file and conversation are required.' }, { status: 400, headers: RESPONSE_HEADERS });
    }
    if (file.size < 1 || file.size > MAX_FILE_BYTES) {
      return NextResponse.json({ error: 'Files must be between 1 byte and 20 MB.' }, { status: 413, headers: RESPONSE_HEADERS });
    }
    const mimeType = normalizeMimeType(file);
    const rate = checkRateLimit(`upload:${userId}`, 20, 60_000);
    if (!rate.allowed) {
      return NextResponse.json({ error: 'Too many uploads. Please wait a moment.' }, { status: 429, headers: RESPONSE_HEADERS });
    }
    if (!ALLOWED_TYPES.has(mimeType)) {
      return NextResponse.json({ error: 'This file type is not supported.' }, { status: 415, headers: RESPONSE_HEADERS });
    }

    if (mimeType.startsWith('image/')) {
      const signature = new Uint8Array(await file.slice(0, 16).arrayBuffer());
      if (!hasValidImageSignature(signature, mimeType)) {
        return NextResponse.json({ error: 'The selected image does not match its declared type.' }, { status: 415, headers: RESPONSE_HEADERS });
      }
    }
    const { data: membership } = await db
      .from('nexora_conversation_members')
      .select('conversation_id')
      .eq('conversation_id', conversationId)
      .eq('profile_id', userId)
      .maybeSingle();
    if (!membership) return NextResponse.json({ error: 'You are not a member of this conversation.' }, { status: 403, headers: RESPONSE_HEADERS });

    const endpoint = (process.env.APPWRITE_ENDPOINT || 'https://sgp.cloud.appwrite.io/v1').replace(/\/$/, '');
    const project = process.env.APPWRITE_PROJECT_ID;
    const key = process.env.APPWRITE_API_KEY;
    const bucket = process.env.APPWRITE_MEDIA_BUCKET_ID;
    if (!project || !key || !bucket) {
      return NextResponse.json({ error: 'Appwrite Storage is not configured. Set the server-only API key and bucket ID.' }, { status: 503, headers: RESPONSE_HEADERS });
    }

    const body = new FormData();
    body.set('fileId', crypto.randomUUID().replaceAll('-', ''));
    body.set('file', file, file.name || 'attachment');
    const response = await fetch(`${endpoint}/storage/buckets/${encodeURIComponent(bucket)}/files`, {
      method: 'POST',
      headers: { 'X-Appwrite-Project': project, 'X-Appwrite-Key': key },
      body,
      cache: 'no-store',
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || typeof payload.$id !== 'string') {
      return NextResponse.json({ error: 'Upload could not be completed. Check the file and try again.' }, { status: response.status || 502, headers: RESPONSE_HEADERS });
    }
    return NextResponse.json(
      { fileId: payload.$id, bucketId: bucket, fileName: file.name, mimeType, byteSize: file.size, provider: 'appwrite' },
      { status: 201, headers: RESPONSE_HEADERS },
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? toPublicErrorMessage(error, 'The request could not be completed. Please try again.') : 'File upload failed.' },
      { status: 500, headers: RESPONSE_HEADERS },
    );
  }
}
