// Server-only private Habitat mailbox staging. Secrets are never returned.
import { createHash } from 'node:crypto';
const GMAIL='https://gmail.googleapis.com/gmail/v1/users/me/';
const SCOPE='https://www.googleapis.com/auth/gmail.readonly';
const email=/^[\w.!#$%&'*+/=?^`{|}~-]+@[\w.-]+\.[a-z]{2,}$/i;
const limited=(s,n=500)=>String(s??'').slice(0,n);
const senderFrom=raw=>(String(raw).match(/<([^<>]+)>\s*$/)?.[1]??String(raw)).trim().toLowerCase();
const header=(payload,n)=>limited(payload?.headers?.find(h=>h.name?.toLowerCase()===n.toLowerCase())?.value);
async function request(url,options,fetcher){
 const response=await fetcher(url,{...options,cache:'no-store',signal:AbortSignal.timeout(8000)});
 if(!response.ok)throw Error('Mailbox provider request unsuccessful');
 return response.json();
}
function textParts(payload,depth=0){
 if(!payload||depth>10)return [];
 if(payload.mimeType==='text/plain'&&!payload.filename&&payload.body?.data?.length<=400000)return [Buffer.from(payload.body.data,'base64url').toString('utf8').slice(0,200000)];
 return (payload.parts??[]).slice(0,50).flatMap(p=>textParts(p,depth+1));
}
// Extract only explicit facts from plain text; tracking links are never persisted.
export function alertCandidates(text){
 const lines=String(text).slice(0,200000).replace(/\r/g,'').split('\n').map(s=>s.trim()).filter(Boolean);
 const candidates=[];
 for(let i=0;i<lines.length;i++){
  const line=lines.slice(i,i+8).join(' ');
  if(!/^\$[\d,]+\s+per week\b/i.test(lines[i]))continue;
  const m=line.match(/^\$([\d,]+)\s+per week\s+([^$]{3,180}?,\s*[a-z][a-z .'-]{1,50}?)\s+(\d+)\s+beds?\s+(\d+)\s+baths?(?:\s+(\d+)\s+cars?)?\b/i);
  if(!m)continue;
  const [,rent,address,beds,baths,parking]=m,suburb=address.split(',').at(-1).trim();
  const row={address:address.trim(),suburb,rent:Number(rent.replaceAll(',','')),beds:Number(beds),baths:Number(baths),parking:parking==null?null:Number(parking),url:'',source:'Reviewed Gmail alert',listingStatus:'Review'};
  if(!candidates.some(r=>r.address.toLowerCase()===row.address.toLowerCase()))candidates.push(row);
 }
 return candidates.slice(0,100);
}
export async function habitatGmailStage(user,send,respond,env=process.env,fetcher=fetch){
 const fail=(error,status)=>respond({app:'habitat',error},status);
 const owner=env.HABITAT_GMAIL_OWNER_ID,mailbox=env.HABITAT_GMAIL_MAILBOX;
 if(!owner||!mailbox||!env.HABITAT_GMAIL_CLIENT_ID||!env.HABITAT_GMAIL_CLIENT_SECRET||!env.HABITAT_GMAIL_REFRESH_TOKEN)return fail('Private Gmail connection is not configured.',503);
 if(user?.sub!==owner)return fail('This mailbox is not connected to your account.',403);
 // The route's decoded claims are not trusted until Supabase verifies the token.
 const auth=await send('/auth/v1/user');
 if(!auth.ok||(await auth.json()).id!==owner)return fail('Sign in to the connected account.',401);
 const read=await send('/rest/v1/rpc/habitat_workspace_read',{method:'POST',body:'{}'});
 if(!read.ok)return fail('Could not read your workspace.',502);
 const data=(await read.json())?.[0]?.data;
 if(!data)return fail('Open your Habitat workspace first.',409);
 const approved=new Set((data.sources??[]).filter(s=>s.status==='Active'&&s.received===true&&email.test(s.sender??'')).map(s=>s.sender.toLowerCase()));
 if(!approved.size)return fail('Verify at least one rental alert sender first.',409);
 try{
  const token=await request('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:env.HABITAT_GMAIL_CLIENT_ID,client_secret:env.HABITAT_GMAIL_CLIENT_SECRET,refresh_token:env.HABITAT_GMAIL_REFRESH_TOKEN,grant_type:'refresh_token'})},fetcher);
  if(typeof token.access_token!=='string'||(token.scope&&token.scope.split(' ').some(s=>s!==SCOPE)))return fail('Mailbox scope is not read-only.',502);
  const get=path=>request(GMAIL+path,{headers:{Authorization:'Bearer '+token.access_token}},fetcher);
  const profile=await get('profile');
  if(String(profile.emailAddress).toLowerCase()!==mailbox.toLowerCase())return fail('Dedicated Gmail account does not match.',403);
  const query=new URLSearchParams({q:'{'+[...approved].map(s=>'from:'+s).join(' ')+'} newer_than:7d',maxResults:'10'});
  const list=await get('messages?'+query);
  const receipts=new Set((data.ingestions??[]).map(i=>i.gmailMessageId).filter(Boolean));
  const items=[];
  for(const {id} of (list.messages??[]).slice(0,10)){
   if(typeof id!=='string'||receipts.has(id))continue;
   try{
    const path='messages/'+encodeURIComponent(id);
    const meta=await get(path+'?format=metadata&metadataHeaders=From');
    const sender=senderFrom(header(meta.payload,'From'));
    if(!approved.has(sender))continue;
    const msg=await get(path+'?format=full');
    if(senderFrom(header(msg.payload,'From'))!==sender)continue;
    const messageId=header(msg.payload,'Message-ID');
    if(messageId&&(data.ingestions??[]).some(i=>i.messageId===messageId))continue;
    items.push({gmailMessageId:id, sender,subject:header(msg.payload,'Subject'),messageId,receivedAt:limited(msg.internalDate,100),fingerprint:createHash('sha256').update('gmail:'+id).digest('hex'),records:alertCandidates(textParts(msg.payload).join('\n')),state:'Needs review'});
   }catch{items.push({gmailMessageId:id,state:'Retry',records:[]})}
  }
  return respond({app:'habitat',items,more:!!list.nextPageToken});
 }catch{return fail('Mailbox authorization or provider request failed. Reconnect the dedicated account.',502)}
}
