import { readLimited, validateSubmission, validChallenge } from './validate.mjs';

const origin = Deno.env.get('COMMUNITY_ORIGIN') ?? '';
const hostname = Deno.env.get('COMMUNITY_HOSTNAME') ?? '';
const base = Deno.env.get('SUPABASE_URL') ?? '';
const role = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const captchaSecret = Deno.env.get('TURNSTILE_SECRET_KEY') ?? '';
const headers = { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'content-type', 'Vary':'Origin', 'Cache-Control':'no-store' };
const reply = (status:number, body:object) => new Response(JSON.stringify(body),{
  status, headers:{...headers,'Content-Type':'application/json; charset=utf-8'}
});
const service = (path:string,init:RequestInit={}) => fetch(base+path,{
  ...init, headers:{apikey:role,Authorization:'Bearer '+role,...init.headers},signal:AbortSignal.timeout(15000)
});
const patchStatus = (id:string,status:string,path:string|null) => service('/rest/v1/community_submissions?id=eq.'+id,{
  method:'PATCH', headers:{'Content-Type':'application/json','Prefer':'return=representation'},
  body:JSON.stringify({status,image_path:path})
});

Deno.serve(async request=>{
  if (!origin || !hostname || !base || !role || !captchaSecret) return reply(503,{ok:false});
  if (request.headers.get('Origin')!==origin) return reply(403,{ok:false});
  if (request.method==='OPTIONS') return new Response(null,{status:204,headers});
  if (request.method!=='POST') return reply(405,{ok:false});
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) return reply(415,{ok:false});
  let submission;
  try { submission=validateSubmission(await readLimited(request)); }
  catch(e){return reply(e instanceof RangeError ? 413 : 400,{ok:false});}
  let id:string|null=null, path:string|null=null;
  try {
    // Validate one-time challenge on server before any database or storage write.
    const verification=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{
      method:'POST',body:new URLSearchParams({secret:captchaSecret,response:submission.token}),signal:AbortSignal.timeout(9000)
    });
    if (!verification.ok || !validChallenge(await verification.json(),hostname)) return reply(403,{ok:false});
    const reserved=await service('/rest/v1/rpc/reserve_community_submission',{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(submission.row)
    });
    if(!reserved.ok) return reply(503,{ok:false});
    id=await reserved.json();
    if(id===null) return reply(429,{ok:false});
    if(typeof id!=='string' || !/^[0-9a-f-]{36}$/.test(id)) throw new Error('invalid reservation');
    if(submission.photo){
      path=id+'.jpg';
      const uploaded=await service('/storage/v1/object/community-inbox/'+path,{
        method:'POST',headers:{'Content-Type':'image/jpeg','x-upsert':'false'},
        body:submission.photo
      });
      if(!uploaded.ok) throw new Error('storage');
    }
    const updated=await patchStatus(id,'pending',path);
    if(!updated.ok || (await updated.json()).length!==1) throw new Error('update');
    return reply(201,{ok:true,id});
  } catch {
    // Never log the submission, token, secret or photo. Keep orphaned paths
    // associated with reserved rows for private dashboard cleanup.
    if(id && /^[0-9a-f-]{36}$/.test(id)) {
      try { await patchStatus(id,'failed',path); } catch { /* review uploading rows */ }
    }
    return reply(503,{ok:false});
  }
});
