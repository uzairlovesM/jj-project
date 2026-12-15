import { toPublicErrorMessage } from '@/lib/contracts.mjs';
import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function GET(request: Request, context: {params:Promise<{fileId:string}>}) {
  try {
    const {fileId}=await context.params;const url=new URL(request.url);const messageId=url.searchParams.get('message');
    if(!messageId)return NextResponse.json({error:'Message reference is required.'},{status:400});
    const supabase=await createSupabaseServerClient();const {data:{user}}=await supabase.auth.getUser();if(!user)return NextResponse.json({error:'Authentication required.'},{status:401});
    const {data:attachment}=await supabase.from('nexora_message_attachments').select('bucket_id,file_id,mime_type,file_name').eq('message_id',messageId).eq('file_id',fileId).maybeSingle();
    if(!attachment)return NextResponse.json({error:'File not found or access denied.'},{status:404});
    const endpoint=(process.env.APPWRITE_ENDPOINT||'https://sgp.cloud.appwrite.io/v1').replace(/\/$/,'');const project=process.env.APPWRITE_PROJECT_ID;const key=process.env.APPWRITE_API_KEY;
    if(!project||!key)return NextResponse.json({error:'Appwrite Storage is not configured.'},{status:503});
    const upstream=await fetch(`${endpoint}/storage/buckets/${encodeURIComponent(attachment.bucket_id)}/files/${encodeURIComponent(attachment.file_id)}/view`,{headers:{'X-Appwrite-Project':project,'X-Appwrite-Key':key},cache:'no-store'});
    if(!upstream.ok)return NextResponse.json({error:'Media could not be loaded.'},{status:upstream.status});
    return new NextResponse(upstream.body,{headers:{'Content-Type':attachment.mime_type,'Content-Disposition':`inline; filename*=UTF-8''${encodeURIComponent(attachment.file_name)}`,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
  }catch(error){return NextResponse.json({error:error instanceof Error?toPublicErrorMessage(error, 'The request could not be completed. Please try again.'):'Media could not be loaded.'},{status:500});}
}
