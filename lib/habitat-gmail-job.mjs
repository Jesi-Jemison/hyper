import { timingSafeEqual } from 'node:crypto';
import { readApprovedMailbox } from './habitat-gmail.mjs';
export function authorizedCron(header,secret){
 if(typeof secret!=='string'||secret.length<32||typeof header!=='string')return false;
 const expected=Buffer.from('Bearer '+secret),actual=Buffer.from(header);
 return expected.length===actual.length&&timingSafeEqual(expected,actual);
}
// No privileged service-role key: authenticate the dedicated scheduler identity,
// then invoke invoker-RPCs protected by exact owner/job RLS policies.
export async function runHabitatGmailJob(env=process.env,fetcher=fetch,readMailbox=readApprovedMailbox){
 const base=env.HYPER_SUPABASE_URL?.replace(/\/$/,''),key=env.HYPER_SUPABASE_PUBLISHABLE_KEY;
 const owner=env.HABITAT_GMAIL_OWNER_ID,jobId=env.HABITAT_GMAIL_JOB_USER_ID,email=env.HABITAT_GMAIL_JOB_EMAIL,password=env.HABITAT_GMAIL_JOB_PASSWORD;
 if(!base||!key||!owner||!jobId||owner===jobId||!email||!password)throw Error('Job configuration incomplete');
 const request=async(path,body,token)=>{
  const headers={'apikey':key,'Content-Type':'application/json'};
  if(token)headers.Authorization='Bearer '+token;
  const res=await fetcher(base+path,{method:'POST',headers,body:JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout(10000)});
  if(!res.ok)throw Error('Job data request failed'); return res.json();
 };
 const login=await request('/auth/v1/token?grant_type=password',{email,password});
 if(login.user?.id!==jobId||typeof login.access_token!=='string')throw Error('Job identity mismatch');
 const rpc=(name,body)=>request('/rest/v1/rpc/'+name,body,login.access_token);
 const rows=await rpc('habitat_gmail_job_config',{});
 if(!Array.isArray(rows)||rows.length!==1||rows[0].owner_id!==owner||!Array.isArray(rows[0].approved_senders))throw Error('Job owner mismatch');
 try{
  const {approved_senders,gmail_ids=[]}=rows[0];
  const result=approved_senders.length?await readMailbox(approved_senders,gmail_ids.map(gmailMessageId=>({gmailMessageId})),env,fetcher):{items:[]};
  const items=result.items.filter(x=>x.state==='Needs review');
  const count=await rpc('habitat_gmail_job_write',{payload:items});
  if(!Number.isInteger(count)||count<0||count>items.length)throw Error('Invalid queue result');
  if(await rpc('habitat_gmail_job_status',{status:'ok',item_count:count})!==1)throw Error('Job status not recorded');
  return {ok:true,staged:count,retry:result.items.length-items.length,more:!!result.more};
 }catch{await rpc('habitat_gmail_job_status',{status:'failed',item_count:0}).catch(()=>{});throw Error('Habitat Gmail intake failed');}
}
