import { toPublicErrorMessage } from '@/lib/contracts.mjs';
import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const MAX_FILE_BYTES = 20 * 1024 * 1024;
const ALLOWED_TYPES = new Set(['image/jpeg','image/png','image/webp','video/mp4','video/webm','audio/webm','audio/ogg','audio/mpeg','application/pdf']);

export async function POST(request: Request) {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({error:'Authentication required.'},{status:401});
    const form = await request.formData();
    const file = form.get('file');
    const conversationId = form.get('conversationId');
    if (!(file instanceof File) || typeof conversationId !== 'string') return NextResponse.json({error:'A file and conversation are required.'},{status:400});
    if (file.size <= 0 || file.size > 20 * 1024 * 1024) return NextResponse.json({ error: 'Files must be between 1 byte and 20 MB.' }, { status: 400 });
    if (file.size < 1 || file.size > MAX_FILE_BYTES) return NextResponse.json({error:'Files must be between 1 byte and 20 MB.'},{status:413});
    if (!ALLOWED_TYPES.has(file.type)) return NextResponse.json({error:'This file type is not supported.'},{status:415});
    const {data:membership}=await supabase.from('nexora_conversation_members').select('conversation_id').eq('conversation_id',conversationId).eq('profile_id',user.id).maybeSingle();
    if(!membership)return NextResponse.json({error:'You are not a member of this conversation.'},{status:403});

    const endpoint=(process.env.APPWRITE_ENDPOINT||'https://sgp.cloud.appwrite.io/v1').replace(/\/$/,'');
    const project=process.env.APPWRITE_PROJECT_ID;const key=process.env.APPWRITE_API_KEY;const bucket=process.env.APPWRITE_MEDIA_BUCKET_ID;
    if(!project||!key||!bucket)return NextResponse.json({error:'Appwrite Storage is not configured. Set the server-only API key and bucket ID.'},{status:503});
    const body=new FormData();body.set('fileId',crypto.randomUUID().replaceAll('-',''));body.set('file',file,file.name);
    const response=await fetch(`${endpoint}/storage/buckets/${encodeURIComponent(bucket)}/files`,{method:'POST',headers:{'X-Appwrite-Project':project,'X-Appwrite-Key':key},body,cache:'no-store'});
    const payload=await response.json().catch(()=>({}));
    if(!response.ok)return NextResponse.json({error:'Upload could not be completed. Check the file and try again.'},{status:response.status});
    return NextResponse.json({fileId:payload.$id,bucketId:bucket,fileName:file.name,mimeType:file.type,byteSize:file.size,provider:'appwrite'},{status:201});
  } catch(error) {
    return NextResponse.json({error:error instanceof Error?toPublicErrorMessage(error, 'The request could not be completed. Please try again.'):'File upload failed.'},{status:500});
  }
}
