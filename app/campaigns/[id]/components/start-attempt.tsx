'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { trackAppwriteEvent } from '@/lib/appwrite/analytics';
export function StartAttempt({campaignId,joinCode}:{campaignId:string,joinCode?:string}){
  const router=useRouter();
  const [busy,setBusy]=useState(false);const [error,setError]=useState('');
  async function start(){setBusy(true);setError('');try{const response=await fetch(`/api/campaigns/${campaignId}/attempt`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({joinCode})});const payload=await response.json();if(!response.ok)throw new Error(payload.error||'Could not start.');trackAppwriteEvent('campaign_attempt_started',{join_method:joinCode?'code':'direct'});router.push(`/campaigns/${campaignId}?attempt=${payload.attempt.attempt_id}`);}catch(e){setError(e instanceof Error?e.message:'Could not start.');}finally{setBusy(false);}}
  return <div><button className="btn btn-primary" onClick={start} disabled={busy}>{busy?'Starting…':'Start campaign'}</button>{error&&<p className="error" role="alert">{error}</p>}</div>;
}
