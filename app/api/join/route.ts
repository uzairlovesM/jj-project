import { toPublicErrorMessage } from '@/lib/contracts.mjs';
import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function POST(request: Request) {
  try {
    const { code } = await request.json();
    if (typeof code !== 'string' || !/^[a-zA-Z0-9]{6,12}$/.test(code.trim())) return NextResponse.json({error:'Enter a valid campaign code.'},{status:400});
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({error:'Sign in before joining a campaign.'},{status:401});
    const { data, error } = await supabase.rpc('join_campaign_by_code',{p_join_code:code.trim().toUpperCase()});
    if (error) return NextResponse.json({error:toPublicErrorMessage(error, 'The request could not be completed. Please try again.')},{status:400});
    return NextResponse.json({result:data});
  } catch (error) {
    return NextResponse.json({error:error instanceof Error?toPublicErrorMessage(error, 'The request could not be completed. Please try again.'):'Could not join campaign.'},{status:500});
  }
}
