import { toPublicErrorMessage } from '@/lib/contracts.mjs';
import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { resolveNexoraActor } from '@/lib/dal/firebase-profile';
import { isValidFileId, isValidUuid, PRIVATE_NO_STORE_HEADERS } from '@/lib/api-utils';

export const dynamic = 'force-dynamic';

const IMAGE_TYPES = new Set([
  'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif', 'image/bmp', 'image/tiff',
]);

export async function GET(request: Request, context: { params: Promise<{ fileId: string }> }) {
  try {
    const { fileId } = await context.params;
    const campaignId = new URL(request.url).searchParams.get('campaign');
    if (!isValidFileId(fileId) || !isValidUuid(campaignId)) {
      return NextResponse.json({ error: 'Valid campaign cover reference required.' }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
    }
    const supabase = await createSupabaseServerClient();
    const actor = await resolveNexoraActor(supabase);
    if (actor.status === 'firebase_unlinked') {
      return NextResponse.json(
        { error: 'Link your Firebase account to your Nexora profile in Settings first.', code: 'PROFILE_NOT_LINKED' },
        { status: 409, headers: PRIVATE_NO_STORE_HEADERS },
      );
    }
    if (actor.status !== 'authenticated') {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401, headers: PRIVATE_NO_STORE_HEADERS });
    }
    const { userId, db, isAdminClient } = actor;

    const { data: campaign } = await db
      .from('nexora_campaigns')
      .select('cover_file_id,owner_id,visibility,status')
      .eq('id', campaignId)
      .eq('cover_file_id', fileId)
      .maybeSingle();
    if (!campaign) return NextResponse.json({ error: 'Cover not found.' }, { status: 404, headers: PRIVATE_NO_STORE_HEADERS });

    // When using the server-only admin bridge (Firebase session), explicitly enforce
    // campaign visibility rules since BYPASSRLS skips table-level read policies.
    if (isAdminClient && campaign.owner_id !== userId) {
      const isPublic = campaign.visibility === 'public' && campaign.status === 'published';
      if (!isPublic) {
        if (campaign.visibility === 'friends') {
          const { data: friendship } = await db
            .from('nexora_friendships')
            .select('id')
            .eq('status', 'accepted')
            .or(`and(requester_id.eq.${userId},addressee_id.eq.${campaign.owner_id}),and(requester_id.eq.${campaign.owner_id},addressee_id.eq.${userId})`)
            .limit(1)
            .maybeSingle();
          if (!friendship) return NextResponse.json({ error: 'Cover not found.' }, { status: 404, headers: PRIVATE_NO_STORE_HEADERS });
        } else {
          return NextResponse.json({ error: 'Cover not found.' }, { status: 404, headers: PRIVATE_NO_STORE_HEADERS });
        }
      }
    }

    const endpoint = (process.env.APPWRITE_ENDPOINT || 'https://sgp.cloud.appwrite.io/v1').replace(/\/$/, '');
    const project = process.env.APPWRITE_PROJECT_ID;
    const key = process.env.APPWRITE_API_KEY;
    const bucket = process.env.APPWRITE_MEDIA_BUCKET_ID;
    if (!project || !key || !bucket) return NextResponse.json({ error: 'Appwrite Storage is not configured.' }, { status: 503, headers: PRIVATE_NO_STORE_HEADERS });

    const upstream = await fetch(
      `${endpoint}/storage/buckets/${encodeURIComponent(bucket)}/files/${encodeURIComponent(fileId)}/view`,
      { headers: { 'X-Appwrite-Project': project, 'X-Appwrite-Key': key }, cache: 'no-store', signal: AbortSignal.timeout(8000) },
    );
    if (!upstream.ok || !upstream.body) return NextResponse.json({ error: 'Cover could not be loaded.' }, { status: upstream.status || 502, headers: PRIVATE_NO_STORE_HEADERS });

    const contentType = upstream.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() ?? '';
    if (!IMAGE_TYPES.has(contentType)) {
      return NextResponse.json({ error: 'Cover is not a supported image type.' }, { status: 415, headers: PRIVATE_NO_STORE_HEADERS });
    }

    return new NextResponse(upstream.body, {
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'private, no-store, no-cache, must-revalidate',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; sandbox",
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? toPublicErrorMessage(error, 'The request could not be completed. Please try again.') : 'Cover could not be loaded.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS },
    );
  }
}
