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
// Convert HTML-only rental alerts to visible text without rendering, following
// links, loading pixels, retaining attributes, or executing markup.
export function visibleAlertText(html){
 return String(html??'').slice(0,300000)
  .replace(/<!--[\s\S]*?-->/g,' ')
  .replace(/<(script|style|head|noscript|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,' ')
  .replace(/<[^>]*>/g,' ')
  .replace(/&(?:nbsp|#160|#xA0);/gi,' ')
  .replace(/&(?:amp|#38);/gi,'&')
  .replace(/&(?:apos|#39|#x27);/gi,"'")
  .replace(/&(?:ndash|mdash|#8211|#8212);/gi,'-')
  .replace(/&(?:dollar|#36);/gi,'$')
  .replace(/\s+/g,' ').trim().slice(0,200000)
}
function textParts(payload,depth=0){
 if(!payload||depth>10)return [];
 if(['text/plain','text/html'].includes(payload.mimeType)&&!payload.filename&&typeof payload.body?.data==='string'&&payload.body.data.length<=400000){
  const decoded=Buffer.from(payload.body.data,'base64url').toString('utf8').slice(0,300000);
  return [payload.mimeType==='text/html'?visibleAlertText(decoded):decoded.slice(0,200000)]
 }
 return (payload.parts??[]).slice(0,50).flatMap(p=>textParts(p,depth+1));
}
// Extract only explicit price/address/bedroom/bathroom facts in sequence.
// No tracking URL or raw mail content is ever returned.
export function alertCandidates(text){
 const clean=String(text??'').slice(0,400000).replace(/[\s\u200b]+/g,' ').trim();
 const candidates=[];
 const prices=[...clean.matchAll(/\$([\d,]+)\s+per\s+week\b/gi)].slice(0,200);
 for(let i=0;i<prices.length;i++){
  const price=prices[i],start=price.index+price[0].length,end=Math.min(prices[i+1]?.index??clean.length,start+260);
  const following=clean.slice(start,end);
  const m=following.match(/^\s*([a-z]?\d[^$<>]{1,140}?,\s*[a-z][a-z .'-]{1,50}?)\s+(\d+)\s*beds?\s+(\d+)\s*baths?(?:\s+(\d+)\s*cars?)?\b/i);
  if(!m)continue;
  const [,address,beds,baths,parking]=m,suburb=address.split(',').at(-1).trim();
  const rent=Number(price[1].replaceAll(',',''));
  if(!Number.isSafeInteger(rent)||rent<1||rent>100000||+beds>100||+baths>100||parking!=null&&+parking>100)continue;
  const row={address:address.trim(),suburb,rent,beds:Number(beds),baths:Number(baths),parking:parking==null?null:Number(parking),url:'',source:'Reviewed Gmail alert',listingStatus:'Review'};
  if(!candidates.some(r=>r.address.toLowerCase()===row.address.toLowerCase()))candidates.push(row);
 }
 return candidates.slice(0,100);
}
// Domain featured-home notifications have an address in the subject, but
// may omit reliable listing facts. Keep them as a review-only candidate.
export function singleListingCandidate(subject,sender){
 if(sender!=='noreply@domain.com.au')return [];
 const m=String(subject??'').trim().match(/^([A-Za-z]?\d[\w .\/-]{1,115}),\s*([A-Za-z][A-Za-z .'-]{1,50})\s+NSW\s+(\d{4})\s+nsw:\s*For rent$/i);
 if(!m)return [];
 return [{address:`${m[1]}, ${m[2]}, NSW ${m[3]}`,suburb:m[2],rent:null,beds:null,baths:null,parking:null,url:'',source:'Reviewed Gmail alert',listingStatus:'Review',notes:'Featured-home suggestion; verify exact unit, listing URL, rent, and features before saving.'}];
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
 try { return respond({app:'habitat',...await readApprovedMailbox(approved,data.ingestions??[],env,fetcher)}); }catch{return fail('Mailbox authorization or provider request failed. Reconnect the dedicated account.',502)}
}

// Only invoked after the route or scheduler has proven its restricted identity.
export async function readApprovedMailbox(senders,ingestions=[],env=process.env,fetcher=fetch){
 const mailbox=env.HABITAT_GMAIL_MAILBOX;
 const approved=new Set([...senders].filter(s=>email.test(s)).map(s=>s.toLowerCase()));
 if(!mailbox||!approved.size||!env.HABITAT_GMAIL_CLIENT_ID||!env.HABITAT_GMAIL_CLIENT_SECRET||!env.HABITAT_GMAIL_REFRESH_TOKEN)throw new Error('Mailbox configuration incomplete');
  const token=await request('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:env.HABITAT_GMAIL_CLIENT_ID,client_secret:env.HABITAT_GMAIL_CLIENT_SECRET,refresh_token:env.HABITAT_GMAIL_REFRESH_TOKEN,grant_type:'refresh_token'})},fetcher);
  if(typeof token.access_token!=='string'||(token.scope&&token.scope.split(' ').some(s=>s!==SCOPE)))throw new Error('Mailbox scope is not read-only.');
  const get=path=>request(GMAIL+path,{headers:{Authorization:'Bearer '+token.access_token}},fetcher);
  const profile=await get('profile');
  if(String(profile.emailAddress).toLowerCase()!==mailbox.toLowerCase())throw new Error('Dedicated Gmail account does not match.');
  const query=new URLSearchParams({q:'{'+[...approved].map(s=>'from:'+s).join(' ')+'} newer_than:7d',maxResults:'10'});
  const list=await get('messages?'+query);
  const receipts=new Set(ingestions.map(i=>i.gmailMessageId).filter(Boolean));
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
    if(messageId&&ingestions.some(i=>i.messageId===messageId))continue;
    items.push({gmailMessageId:id, sender,subject:header(msg.payload,'Subject'),messageId,receivedAt:limited(msg.internalDate,100),fingerprint:createHash('sha256').update('gmail:'+id).digest('hex'),records:(()=>{const rows=alertCandidates(textParts(msg.payload).join('\n'));return rows.length?rows:singleListingCandidate(header(msg.payload,'Subject'),sender)})(),state:'Needs review'});
   }catch{items.push({gmailMessageId:id,state:'Retry',records:[]})}
  }
  return {items,more:!!list.nextPageToken};
}

export async function habitatGmailQueue(user,send,respond,env=process.env){
 const fail=(error,status)=>respond({app:'habitat',error},status);
 const owner=env.HABITAT_GMAIL_OWNER_ID;
 if(!owner||user?.sub!==owner)return fail('This mailbox is not connected to your account.',403);
 const auth=await send('/auth/v1/user');
 if(!auth.ok||(await auth.json()).id!==owner)return fail('Sign in to the connected account.',401);
 const [read,queue]=await Promise.all([send('/rest/v1/rpc/habitat_workspace_read',{method:'POST',body:'{}'}),send('/rest/v1/rpc/habitat_gmail_queue_read',{method:'POST',body:'{}'})]);
 if(!read.ok||!queue.ok)return fail('Scheduled intake is unavailable.',502);
 const data=(await read.json())?.[0]?.data,staged=await queue.json();
 if(!data||!staged||!Array.isArray(staged.items))return fail('Scheduled intake is not configured.',409);
 const approved=new Set((data.sources??[]).filter(s=>s.status==='Active'&&s.received===true&&email.test(s.sender??'')).map(s=>s.sender.toLowerCase()));
 const receipts=new Set((data.ingestions??[]).map(i=>i.gmailMessageId).filter(Boolean));
 const messageIds=new Set((data.ingestions??[]).map(i=>i.messageId).filter(Boolean));
 return respond({app:'habitat',items:staged.items.filter(i=>approved.has(i.sender)&&!receipts.has(i.gmailMessageId)&&(!i.messageId||!messageIds.has(i.messageId))).map(i=>({...i,records:i.records?.length?i.records:singleListingCandidate(i.subject,i.sender)})),more:false,lastRunAt:staged.lastRunAt,lastStatus:staged.lastStatus,lastCount:staged.lastCount});
}
