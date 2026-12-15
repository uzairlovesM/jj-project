import { toPublicErrorMessage } from '@/lib/contracts.mjs';
import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type ProfileSummary = { id: string; username: string; friend_id: string; display_name: string; bio: string | null };

export async function GET(request:Request){
  try{
    const supabase=await createSupabaseServerClient();const {data:{user}}=await supabase.auth.getUser();if(!user)return NextResponse.json({error:'Authentication required.'},{status:401});
    const q=(new URL(request.url).searchParams.get('q')??'').replace(/[^a-zA-Z0-9_ @-]/g,'').trim().slice(0,80);
    let query=supabase.from('nexora_profiles').select('id,username,friend_id,display_name,bio,avatar_file_id').neq('id',user.id).eq('discoverable',true).limit(20);
    const sharedCounts:Record<string,number>={};
    if(q)query=query.or(`username.ilike.%${q}%,friend_id.ilike.%${q}%,display_name.ilike.%${q}%`);
    else {
      const mineResult=await supabase.from('nexora_profile_interests').select('interest').eq('profile_id',user.id);
      if(mineResult.error)return NextResponse.json({error:toPublicErrorMessage(mineResult.error,'Friend suggestions could not be loaded.')},{status:503});
      const interests=(mineResult.data??[]).map(item=>item.interest);
      if(interests.length){const matchResult=await supabase.from('nexora_profile_interests').select('profile_id,interest').in('interest',interests).neq('profile_id',user.id);if(matchResult.error)return NextResponse.json({error:toPublicErrorMessage(matchResult.error,'Friend suggestions could not be loaded.')},{status:503});for(const item of matchResult.data??[])sharedCounts[item.profile_id]=(sharedCounts[item.profile_id]??0)+1;const ranked=Object.entries(sharedCounts).sort((a,b)=>b[1]-a[1]).slice(0,20).map(([id])=>id);if(ranked.length)query=query.in('id',ranked);}
    }
    const {data,error}=await query;if(error)return NextResponse.json({error:toPublicErrorMessage(error, 'The request could not be completed. Please try again.')},{status:400});const profiles=(data??[]).map(profile=>({...profile,sharedInterestCount:sharedCounts[profile.id]??0}));
    const [friendshipsResult,followersResult,requestsResult]=await Promise.all([
      supabase.from('nexora_friendships').select('*').or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`),
      supabase.from('nexora_followers').select('follower_id,followed_id').or(`follower_id.eq.${user.id},followed_id.eq.${user.id}`),
      supabase.from('nexora_friendships').select('*').eq('addressee_id',user.id).eq('status','pending'),
    ]);
    if(friendshipsResult.error||followersResult.error||requestsResult.error)return NextResponse.json({error:'Your relationships could not be loaded. Please retry.'},{status:503});
    const friendships=friendshipsResult.data;const followers=followersResult.data;const requests=requestsResult.data;
    const friendIds=(friendships??[]).filter(item=>item.status==='accepted').map(item=>item.requester_id===user.id?item.addressee_id:item.requester_id);
    const mutualCounts:Record<string,number>={};
    if(friendIds.length&&profiles.length){const linkResult=await supabase.from('nexora_friendships').select('requester_id,addressee_id').eq('status','accepted').or(`requester_id.in.(${friendIds.join(',')}),addressee_id.in.(${friendIds.join(',')})`);if(linkResult.error)return NextResponse.json({error:'Mutual friend suggestions could not be loaded. Please retry.'},{status:503});for(const link of linkResult.data??[]){const candidate=profiles.some(profile=>profile.id===link.requester_id)?link.requester_id:profiles.some(profile=>profile.id===link.addressee_id)?link.addressee_id:null;if(candidate){const other=link.requester_id===candidate?link.addressee_id:link.requester_id;if(friendIds.includes(other))mutualCounts[candidate]=(mutualCounts[candidate]??0)+1;}}}
    const enrichedProfiles=profiles.map(profile=>({...profile,mutualCount:mutualCounts[profile.id]??0}));
    const requestIds=(requests??[]).map(item=>item.requester_id);
    const [friendProfilesResult,requesterProfilesResult]=await Promise.all([
      friendIds.length?supabase.from('nexora_profiles').select('id,username,friend_id,display_name,bio').in('id',friendIds):Promise.resolve({data:[] as ProfileSummary[],error:null}),
      requestIds.length?supabase.from('nexora_profiles').select('id,username,friend_id,display_name,bio').in('id',requestIds):Promise.resolve({data:[] as ProfileSummary[],error:null}),
    ]);
    if(friendProfilesResult.error||requesterProfilesResult.error)return NextResponse.json({error:'Friend details could not be loaded. Please retry.'},{status:503});
    return NextResponse.json({profiles:enrichedProfiles,friendships:friendships??[],followers:followers??[],requests:requests??[],friendProfiles:friendProfilesResult.data??[],requesterProfiles:requesterProfilesResult.data??[]});
  }catch(error){return NextResponse.json({error:error instanceof Error?toPublicErrorMessage(error, 'The request could not be completed. Please try again.'):'Friend data could not be loaded.'},{status:500});}
}
export async function POST(request:Request){
  try{
    const body=await request.json();const supabase=await createSupabaseServerClient();const {data:{user}}=await supabase.auth.getUser();if(!user)return NextResponse.json({error:'Your session has expired. Sign in again.'},{status:401});
    const targetActions=['request','follow','unfollow','block'];
    if(targetActions.includes(body.action)){if(typeof body.targetId!=='string'||!UUID.test(body.targetId))return NextResponse.json({error:'Choose a valid profile.'},{status:400});if(body.targetId===user.id)return NextResponse.json({error:'You cannot perform this action on your own profile.'},{status:400});}
    if(['accept','reject'].includes(body.action)&& (typeof body.requestId!=='string'||!UUID.test(body.requestId)))return NextResponse.json({error:'Choose a valid friend request.'},{status:400});
    if(body.action==='remove'&&(typeof body.friendshipId!=='string'||!UUID.test(body.friendshipId)))return NextResponse.json({error:'Choose a valid friendship.'},{status:400});
    if(body.action==='request'){
      const {data,error}=await supabase.rpc('send_friend_request',{p_target_id:body.targetId});if(error)return NextResponse.json({error:toPublicErrorMessage(error, 'The request could not be completed. Please try again.')},{status:400});return NextResponse.json({requestId:data});
    }
    if(body.action==='accept'||body.action==='reject'){
      const status=body.action==='accept'?'accepted':'rejected';const {data,error}=await supabase.from('nexora_friendships').update({status}).eq('id',body.requestId).eq('addressee_id',user.id).eq('status','pending').select('id').maybeSingle();if(error||!data)return NextResponse.json({error:'Request not found or no longer available.'},{status:400});return NextResponse.json({updated:true});
    }
    if(body.action==='remove'){
      const {error}=await supabase.from('nexora_friendships').delete().eq('id',body.friendshipId).or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`);if(error)return NextResponse.json({error:toPublicErrorMessage(error, 'The request could not be completed. Please try again.')},{status:400});return NextResponse.json({removed:true});
    }
    if(body.action==='follow'){
      const {error}=await supabase.from('nexora_followers').insert({follower_id:user.id,followed_id:body.targetId});if(error)return NextResponse.json({error:toPublicErrorMessage(error, 'The request could not be completed. Please try again.')},{status:400});return NextResponse.json({followed:true});
    }
    if(body.action==='unfollow'){
      const {error}=await supabase.from('nexora_followers').delete().eq('follower_id',user.id).eq('followed_id',body.targetId);if(error)return NextResponse.json({error:toPublicErrorMessage(error, 'The request could not be completed. Please try again.')},{status:400});return NextResponse.json({followed:false});
    }
    if(body.action==='block'){
      const {error}=await supabase.rpc('block_profile',{p_target_id:body.targetId});if(error)return NextResponse.json({error:toPublicErrorMessage(error,'This profile could not be blocked. Please try again.')},{status:400});return NextResponse.json({blocked:true});
    }
    return NextResponse.json({error:'Unknown action.'},{status:400});
  }catch(error){return NextResponse.json({error:error instanceof Error?toPublicErrorMessage(error, 'The request could not be completed. Please try again.'):'Action could not be completed.'},{status:500});}
}
