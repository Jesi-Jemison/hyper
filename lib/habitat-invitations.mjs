import {createHash,createHmac,randomBytes} from 'node:crypto';

const callback='https://hyper.jesicat.online/api/workspace/buddy-google';
const gmailScope='https://www.googleapis.com/auth/gmail.send';
const emailScope='https://www.googleapis.com/auth/userinfo.email';
const post=(body)=>({method:'POST',body});
const check=ok=>{if(!ok)throw Error('Invitation service unavailable')};
async function request(url,options){
 const r=await fetch(url,{...options,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(9000)});
 check(r.ok);return r.json();
}
export async function backend(reports=false){
 const e=process.env,base=e.HYPER_SUPABASE_URL?.replace(/\/$/,'');
 const headers={apikey:e.HYPER_SUPABASE_PUBLISHABLE_KEY,'Content-Type':'application/json'};
 const auth=await request(base+'/auth/v1/token?grant_type=password',{...post(JSON.stringify({email:e.HABITAT_GMAIL_JOB_EMAIL,password:e.HABITAT_GMAIL_JOB_PASSWORD})),headers});
 check(auth.access_token&&auth.user?.id===e.HABITAT_GMAIL_JOB_USER_ID);
 return (op,fields={})=>request(base+'/rest/v1/rpc/'+(reports?'habitat_report':'habitat_invite_delivery'),{...post(JSON.stringify(reports?{req:{action:op,...fields}}:{op,...fields})),headers:{...headers,Authorization:'Bearer '+auth.access_token}});
}
const signed=value=>createHmac('sha256',process.env.HABITAT_GMAIL_CLIENT_SECRET).update('buddy-v1:'+value).digest('base64url');
async function exchange(fields){
 const form=new URLSearchParams({client_id:process.env.HABITAT_GMAIL_CLIENT_ID,client_secret:process.env.HABITAT_GMAIL_CLIENT_SECRET,...fields});
 return request('https://oauth2.googleapis.com/token',post(form));
}
async function verify(token,email){
 check(token.access_token&&token.scope?.split(' ').includes(gmailScope));
 const headers={Authorization:'Bearer '+token.access_token};
 const profile=await request('https://www.googleapis.com/oauth2/v2/userinfo',{headers});
 check(profile.verified_email===true&&profile.email?.toLowerCase()===email);
 return headers;
}
export async function beginSetup(user,send,reports=false){
 // Supabase verifies the bearer token. Decoded claims alone are insufficient.
 const response=await send('/auth/v1/user',{method:'GET'});
 check(response.ok);const verified=await response.json();
 check(verified.id===user.sub&&verified.id===process.env.HABITAT_GMAIL_OWNER_ID&&verified.email_confirmed_at);
 const rpc=await backend(),status=await rpc('status');
 check(status.owner===verified.id&&verified.email.toLowerCase()===status.email);
 const verifier=randomBytes(40).toString('base64url'),state=randomBytes(32).toString('base64url');
 const payload=[state,verifier,Date.now(),verified.id,reports?'reports':'invite'].join('.');
 const query=new URLSearchParams({client_id:process.env.HABITAT_GMAIL_CLIENT_ID,redirect_uri:callback,response_type:'code',scope:gmailScope+' '+emailScope,access_type:'offline',prompt:'consent',login_hint:status.email,state,code_challenge:createHash('sha256').update(verifier).digest('base64url'),code_challenge_method:'S256'});
 return {url:'https://accounts.google.com/o/oauth2/v2/auth?'+query,cookie:payload+'.'+signed(payload)};
}
export async function finishSetup(cookie,params){
 const [state,verifier,started,owner,purpose,signature]=cookie.split('.');
 check(signature&&signed([state,verifier,started,owner,purpose].join('.'))===signature&&params.get('state')===state&&params.get('code')&&Date.now()-Number(started)<600000);
 const rpc=await backend(),status=await rpc('status');
 check(status.owner===owner&&owner===process.env.HABITAT_GMAIL_OWNER_ID);
 const token=await exchange({grant_type:'authorization_code',code:params.get('code'),redirect_uri:callback,code_verifier:verifier});
 check(token.refresh_token);await verify(token,status.email);
 const fresh=await exchange({grant_type:'refresh_token',refresh_token:token.refresh_token});
 await verify(fresh,status.email);
 const connect=purpose==='reports'?await backend(true):rpc;
 check((await connect('connect',{mailbox:status.email,credential:token.refresh_token})).connected);
}
export function invitationRaw(sender,recipient){
 for(const email of [sender,recipient])check(typeof email==='string'&&email.length<=254&&/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email));
 const message=['From: Jesi <'+sender+'>','To: '+recipient,'Subject: Join my house hunt on Habitat','MIME-Version: 1.0','Content-Type: text/plain; charset=UTF-8','','Hi!','','I’ve invited you to join my Habitat workspace so we can shortlist homes, plan inspections and compare our ratings and notes.','','Open https://habitat.jesicat.online and sign in or create a JesicatOS account with this email address. Verify your email if prompted, then return to Habitat, connect your account and open Buddies to accept or decline.','','The invitation expires after 14 days. If you weren’t expecting this, you can ignore this email.','','Jesi'].join('\r\n');
 return Buffer.from(message).toString('base64url');
}
export async function deliver(user,send,recipient){
 if(!user.sub||user.sub!==process.env.HABITAT_GMAIL_OWNER_ID)return 'in-app only';
 try{
  const r=await send('/rest/v1/rpc/habitat_buddy',post(JSON.stringify({request:{action:'list'}})));
  check(r.ok);
  const link=(await r.json()).links.find(l=>l.owner&&l.state==='pending'&&l.email===recipient.trim().toLowerCase());
  check(link?.invite);
  const rpc=await backend(),claim=await rpc('claim',{invitation:link.invite});
  if(claim.delivery)return claim.delivery;
  check(claim.owner===user.sub&&claim.recipient===link.email&&claim.credential);
  const raw=invitationRaw(claim.email,claim.recipient);
  const token=await exchange({grant_type:'refresh_token',refresh_token:claim.credential});
  const headers=await verify(token,claim.email);
  const result=await request('https://gmail.googleapis.com/gmail/v1/users/me/messages/send',{...post(JSON.stringify({raw})),headers:{...headers,'Content-Type':'application/json'}});
  return result.id?'sent':'unconfirmed';
 }catch{return 'unconfirmed'}
}

export async function reportAccess(sender,credential){
 const token=await exchange({grant_type:'refresh_token',refresh_token:credential});
 return verify(token,sender);
}
export async function postReport(headers,raw){
 const result=await request('https://gmail.googleapis.com/gmail/v1/users/me/messages/send',{...post(JSON.stringify({raw})),headers:{...headers,'Content-Type':'application/json'}});
 check(result.id);
 return result.id;
}
