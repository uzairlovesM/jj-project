import { toPublicErrorMessage } from '@/lib/contracts.mjs';
import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { resolveNexoraActor } from '@/lib/dal/firebase-profile';
import { isValidFileId, isValidUuid, PRIVATE_NO_STORE_HEADERS } from '@/lib/api-utils';

export const dynamic = 'force-dynamic';

export async function GET(request: Request, context: { params: Promise<{ fileId: string }> }) {
  try {
    const { fileId } = await context.params;
    const messageId = new URL(request.url).searchParams.get('message');
    if (!isValidFileId(fileId) || !isValidUuid(messageId)) {
      return NextResponse.json({ error: 'Valid file and message references are required.' }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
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

    // When using the server-only admin bridge (Firebase session), explicitly verify
    // conversation membership since BYPASSRLS skips attachment read RLS policies.
    if (isAdminClient) {
      const { data: msg } = await db
        .from('nexora_messages')
        .select('conversation_id')
        .eq('id', messageId)
        .maybeSingle();
      if (!msg?.conversation_id) {
        return NextResponse.json({ error: 'File not found or access denied.' }, { status: 404, headers: PRIVATE_NO_STORE_HEADERS });
      }
      const { data: membership } = await db
        .from('nexora_conversation_members')
        .select('conversation_id')
        .eq('conversation_id', msg.conversation_id)
        .eq('profile_id', userId)
        .maybeSingle();
      if (!membership) {
        return NextResponse.json({ error: 'File not found or access denied.' }, { status: 404, headers: PRIVATE_NO_STORE_HEADERS });
      }
    }

    const { data: attachment } = await db
      .from('nexora_message_attachments')
      .select('bucket_id,file_id,mime_type,file_name')
      .eq('message_id', messageId)
      .eq('file_id', fileId)
      .maybeSingle();
    if (!attachment) return NextResponse.json({ error: 'File not found or access denied.' }, { status: 404, headers: PRIVATE_NO_STORE_HEADERS });

    const endpoint = (process.env.APPWRITE_ENDPOINT || 'https://sgp.cloud.appwrite.io/v1').replace(/\/$/, '');
    const project = process.env.APPWRITE_PROJECT_ID;
    const key = process.env.APPWRITE_API_KEY;
    if (!project || !key) return NextResponse.json({ error: 'Appwrite Storage is not configured.' }, { status: 503, headers: PRIVATE_NO_STORE_HEADERS });

    const upstream = await fetch(
      `${endpoint}/storage/buckets/${encodeURIComponent(attachment.bucket_id)}/files/${encodeURIComponent(attachment.file_id)}/view`,
      { headers: { 'X-Appwrite-Project': project, 'X-Appwrite-Key': key }, cache: 'no-store', signal: AbortSignal.timeout(8000) },
    );
    if (!upstream.ok) return NextResponse.json({ error: 'Media could not be loaded.' }, { status: upstream.status, headers: PRIVATE_NO_STORE_HEADERS });

    return new NextResponse(upstream.body, {
      headers: {
        'Content-Type': attachment.mime_type,
        'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(attachment.file_name)}`,
        'Cache-Control': 'private, no-store, no-cache, must-revalidate',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; sandbox",
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? toPublicErrorMessage(error, 'The request could not be completed. Please try again.') : 'Media could not be loaded.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS },
    );
  }
}
