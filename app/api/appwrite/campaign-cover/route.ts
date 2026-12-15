import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const MAX_COVER_SIZE_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);

export async function POST(request: Request) {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Your session has expired. Sign in again.' }, { status: 401 });

    const form = await request.formData();
    const file = form.get('file');
    if (!(file instanceof File)) return NextResponse.json({ error: 'Select an image to use as the campaign cover.' }, { status: 400 });
    if (file.size < 1 || file.size > MAX_COVER_SIZE_BYTES) {
      return NextResponse.json({ error: 'Campaign covers must be between 1 byte and 10 MB.' }, { status: 413 });
    }
    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json({ error: 'Use a JPG, PNG, WebP or AVIF campaign cover.' }, { status: 415 });
    }

    const endpoint = (process.env.APPWRITE_ENDPOINT || 'https://sgp.cloud.appwrite.io/v1').replace(/\/$/, '');
    const project = process.env.APPWRITE_PROJECT_ID;
    const key = process.env.APPWRITE_API_KEY;
    const bucket = process.env.APPWRITE_MEDIA_BUCKET_ID;
    if (!project || !key || !bucket) {
      return NextResponse.json({ error: 'Campaign cover storage is not configured. Contact support.' }, { status: 503 });
    }

    const body = new FormData();
    body.set('fileId', crypto.randomUUID().replaceAll('-', ''));
    body.set('file', file, file.name);
    const response = await fetch(`${endpoint}/storage/buckets/${encodeURIComponent(bucket)}/files`, {
      method: 'POST',
      headers: { 'X-Appwrite-Project': project, 'X-Appwrite-Key': key },
      body,
      cache: 'no-store',
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || typeof payload.$id !== 'string') {
      return NextResponse.json({ error: 'Campaign cover could not be uploaded. Check the file and try again.' }, { status: response.status || 502 });
    }
    return NextResponse.json({ fileId: payload.$id }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Campaign cover could not be uploaded. Check your connection and try again.' }, { status: 500 });
  }
}
