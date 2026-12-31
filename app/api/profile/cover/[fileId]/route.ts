import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { resolveNexoraActor } from '@/lib/dal/firebase-profile';

export const dynamic = 'force-dynamic';

const IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export async function GET(request: Request, context: { params: Promise<{ fileId: string }> }) {
  try {
    const { fileId } = await context.params;
    if (!/^[A-Za-z0-9_-]{1,36}$/.test(fileId)) return NextResponse.json({ error: 'Profile cover not found.' }, { status: 404 });

    const url = new URL(request.url);
    const username = url.searchParams.get('username');
    if (!username || !/^[a-z0-9_]{3,24}$/.test(username)) return NextResponse.json({ error: 'Profile cover not found.' }, { status: 404 });

    const supabase = await createSupabaseServerClient();
    const actor = await resolveNexoraActor(supabase);
    if (actor.status === 'firebase_unlinked') {
      return NextResponse.json(
        { error: 'Link your Firebase account to your Nexora profile in Settings first.', code: 'PROFILE_NOT_LINKED' },
        { status: 409 },
      );
    }
    if (actor.status !== 'authenticated') return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    const { userId, db, isAdminClient } = actor;

    // The profiles_read RLS policy permits only the owner, public profiles, or accepted friends.
    const { data: profile } = await db.from('nexora_profiles')
      .select('id,cover_file_id,profile_visibility')
      .eq('username', username)
      .eq('cover_file_id', fileId)
      .maybeSingle();
    if (!profile) return NextResponse.json({ error: 'Profile cover not found.' }, { status: 404 });

    if (isAdminClient && profile.id !== userId && profile.profile_visibility !== 'public') {
      if (profile.profile_visibility === 'friends') {
        const { data: friendship } = await db
          .from('nexora_friendships')
          .select('id')
          .eq('status', 'accepted')
          .or(`and(requester_id.eq.${userId},addressee_id.eq.${profile.id}),and(requester_id.eq.${profile.id},addressee_id.eq.${userId})`)
          .limit(1)
          .maybeSingle();
        if (!friendship) return NextResponse.json({ error: 'Profile cover not found.' }, { status: 404 });
      } else {
        return NextResponse.json({ error: 'Profile cover not found.' }, { status: 404 });
      }
    }

    const endpoint = (process.env.APPWRITE_ENDPOINT || 'https://sgp.cloud.appwrite.io/v1').replace(/\/$/, '');
    const project = process.env.APPWRITE_PROJECT_ID;
    const key = process.env.APPWRITE_API_KEY;
    const bucket = process.env.APPWRITE_MEDIA_BUCKET_ID;
    if (!project || !key || !bucket) return NextResponse.json({ error: 'Profile image storage is not configured.' }, { status: 503 });

    const upstream = await fetch(`${endpoint}/storage/buckets/${encodeURIComponent(bucket)}/files/${encodeURIComponent(fileId)}/view`, {
      headers: { 'X-Appwrite-Project': project, 'X-Appwrite-Key': key },
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
    if (!upstream.ok || !upstream.body) return NextResponse.json({ error: 'Profile cover could not be loaded.' }, { status: upstream.status || 502 });
    const contentType = upstream.headers.get('content-type')?.split(';')[0] ?? '';
    if (!IMAGE_TYPES.has(contentType)) return NextResponse.json({ error: 'Profile cover is not a supported image.' }, { status: 415 });

    return new NextResponse(upstream.body, {
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'private, no-store, no-cache, must-revalidate',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; sandbox",
      },
    });
  } catch {
    return NextResponse.json({ error: 'Profile cover could not be loaded.' }, { status: 500 });
  }
}
