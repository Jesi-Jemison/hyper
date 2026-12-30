import {deliver} from './habitat-invitations.mjs';
// Scoped sibling-app adapter: all data reads and writes use the verified user's
// access token over the existing invoker RPCs; no service-role credential.
const maxBytes=1_500_000;
const isObject=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const list=v=>Array.isArray(v)&&v.every(isObject);
const finite=v=>typeof v==='number'&&Number.isFinite(v);
const string=v=>typeof v==='string';
function validWorkspace(d){
 if(!isObject(d)||d.version!==1||!list(d.properties)||!list(d.pending)||!list(d.sources)||!isObject(d.settings)||
    (d.ingestions!==undefined&&!list(d.ingestions)))return false;
 const s=d.settings;
 if(!['min','max','beds','buffer','duration'].every(k=>finite(s[k])&&s[k]>=0)||
   s.max<s.min||s.duration<1||!string(s.origin)||!isObject(s.regions)||!Object.values(s.regions).every(string)||
   (s.weights!==undefined&&(!isObject(s.weights)||!Object.values(s.weights).every(v=>finite(v)&&v>=0&&v<=100))))return false;
 for(const p of d.properties){
   if(!string(p.id)||!string(p.address)||!p.address.trim()||!string(p.suburb)||!list(p.listings)||!list(p.inspections)||
      !p.listings.every(l=>string(l.source)&&string(l.url))||
      !p.inspections.every(i=>['id','date','start','end','intention','registration','availability'].every(k=>string(i[k]))))return false;
 }
 return true;
}
async function rawWorkspace(method,body,send,respond,user){
 const fail=(message,status)=>respond({app:'habitat',error:message},status);
 if(!user?.sub||user.is_anonymous===true)return fail('Sign in through Hyper.',401);
 if(method==='POST'&&body?.operation==='buddy')return buddy(body,send,respond,user);
 if(method==='GET'){
  const res=await send('/rest/v1/rpc/habitat_workspace_read',{method:'POST',body:'{}'});
  if(res.status===401||res.status===403)return fail('Sign in through Hyper.',401);
  if(!res.ok)return fail('Workspace could not be loaded.',502);
  const [row]=await res.json();
  if(row&&!validWorkspace(row.data))return fail('Workspace needs review before it can be opened.',422);
  return respond({app:'habitat',mode:'account',userId:user.sub,revision:row?.revision??null,data:row?.data??null});
 }
 if(method!=='POST')return fail('Unsupported operation.',405);
 if(!body||body.userId!==user.sub)return fail('Account changed. Reopen the workspace.',409);
 if(body.revision!==null&&(!Number.isSafeInteger(body.revision)||body.revision<1))return fail('Invalid revision.',400);
 const d=body.data;
 if(!validWorkspace(d))return fail('Invalid workspace.',400);
 if(Buffer.byteLength(JSON.stringify(d),'utf8')>maxBytes)return fail('Workspace too large.',413);
 const res=await send('/rest/v1/rpc/habitat_workspace_write',{method:'POST',body:JSON.stringify({expected_revision:body.revision,payload:d})});
 if(res.status===401||res.status===403)return fail('Sign in through Hyper.',401);
 if(res.status===409)return fail('Workspace changed on another device. Reopen and try again.',409);
 if(!res.ok)return fail('Workspace could not be saved.',502);
 const [row]=await res.json();
 if(!row)return fail('Workspace changed on another device. Reopen and try again.',409);
 return respond({app:'habitat',mode:'account',userId:user.sub,revision:row.revision,data:null});
}

async function buddy(body,send,respond,user){
 const fail=(error,status=403)=>respond({app:'habitat',error},status);
 if(body.userId!==user.sub)return fail('Account changed. Reconnect.',409);
 const {action,workspace,invite,email,revision,data,path,image}=body;
 if(['upload','picture'].includes(action)){
  if(typeof path!=='string'||!/^[a-f0-9-]{36}\/[A-Za-z0-9_-]+\/[a-f0-9-]{36}\.jpg$/.test(path))return fail('Invalid photo path.',400);
  const put=action==='upload';
  if(put&&(typeof image!=='string'||image.length>85000||!/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(image)))return fail('Invalid JPEG.',400);
  const url='/storage/v1/object/'+(put?'':'authenticated/')+'habitat-private/'+path;
  const res=await send(url,put?{method:'POST',headers:{'Content-Type':'image/jpeg'},body:Buffer.from(image.split(',')[1],'base64')}:{method:'GET'});
  if(!res.ok)return fail('Photo unavailable. Check your access or retry.',res.status>=500?503:403);
  return respond({app:'habitat',image:put?null:'data:image/jpeg;base64,'+Buffer.from(await res.arrayBuffer()).toString('base64')});
 }
 if(!['list','invite','accept','decline','close','open','save','people','personal','note'].includes(action))return fail('Unknown action.',400);
 const request={action,workspace,invite,email,until:body.until};
 if(['personal','note'].includes(action)){
  if(!Number.isSafeInteger(body.rev)||body.rev<0||Buffer.byteLength(JSON.stringify(body))>160000)return fail('Check search settings.',400);
  Object.assign(request,{prefs:body.prefs,note:body.note,home:body.home,rev:body.rev});
 }
 if(action==='save'){
  if(!validWorkspace(data)||!Number.isSafeInteger(revision)||revision<1||Buffer.byteLength(JSON.stringify(data))>maxBytes)return fail('Check the workspace and its size.',400);
  Object.assign(request,{revision,data});
 }
 const res=await send('/rest/v1/rpc/habitat_buddy',{method:'POST',body:JSON.stringify({request})});
 if(!res.ok)return fail('Check your verified email, workspace access and personal review.',res.status>=500?503:403);
 const row=await res.json();
 if(['people','personal','note'].includes(action)&&!workspace&&!row.conflict){
  const status=await send('/rest/v1/rpc/habitat_report',{method:'POST',body:JSON.stringify({req:{action:'status'}})});
  if(status.ok)row.delivery=await status.json();
 }
 if(action==='invite'&&row.ok)row.delivery=await deliver(user,send,email);
 if(row.conflict)return fail('Workspace changed. Reopen it before editing.',409);
 if(action==='open'&&!validWorkspace(row.data))return fail('Workspace needs review.',422);
 return respond({...row,app:'habitat',mode:'account',userId:user.sub,rater:'renee'});
}

import {arena,advance} from './arena-engine.mjs';
const active=d=>d?.podiumRounds?.find(r=>r.state==='active');
function visible(data,id){
 const copy=structuredClone(data);
 for(const r of copy?.podiumRounds??[]){
  const hide=b=>{if(b&&!Object.hasOwn(b,id))for(const k of Object.keys(b))b[k]=true};
  hide(r.votes);
  const t=r.asyncTournament;
  for(const row of [...(t?.rounds??[]),t?.challenge].filter(Boolean))
   for(const m of row.matches)hide(m.ballots);
 }
 return copy;
}
export async function habitatWorkspace(method,body,send,respond,user){
 const render=(v,status)=>respond(v?.data?{...v,data:visible(v.data,user?.sub)}:v,status);
 const shared=body?.operation==='buddy';
 if(!user?.sub||user.is_anonymous||method!=='POST'||body?.userId!==user.sub||!body.data?.podiumRounds||body.revision<1||Buffer.byteLength(JSON.stringify(body.data))>maxBytes||
    (shared&&body.action!=='save')||!validWorkspace(body.data)||!Number.isSafeInteger(body.revision))
  return rawWorkspace(method,body,send,render,user);
 const capture=(value,status=200)=>({value,status});
 const scope=shared?{workspace:body.workspace,invite:body.invite}:{};
 const read=await rawWorkspace(shared?'POST':'GET',shared?{...scope,operation:'buddy',action:'open',userId:user.sub}:null,send,capture,user);
 if(read.status!==200)return respond(read.value,read.status);
 const conflict=()=>respond({app:'habitat',error:'Refresh the tournament and retry.'},409);
 if(read.value.revision!==body.revision)return conflict();
 const old=read.value.data,r=active(old),data=body.data,request=data.arenaRequest;
 delete data.arenaRequest;
 if(request){
  try{
   if(!r||!arena(r))return conflict();
   const info=await buddy({...scope,action:'people',userId:user.sub},send,capture,user);
   const people=info.value.people.filter(p=>p.active);
   if(people.length!==r.members.length||people.some(p=>!r.members.includes(p.id)))return conflict();
   const scores=Object.fromEntries(r.remaining.map(id=>{
    const notes=people.map(p=>p.notes?.[id]);
    if(notes.some(n=>!n?.completedAt||!Number.isFinite(n.rating)))throw Error('Review missing');
    return [id,notes.reduce((s,n)=>s+n.rating,0)/notes.length];
   }));
   r.asyncTournament=advance(r,user.sub,request,scores);
   body.data=old;
  }catch{return conflict()}
 }else if(old?.podiumRounds?.length){
  for(const prev of old.podiumRounds){
   const proposed=data.podiumRounds?.find(x=>x.id===prev.id);
   if(!proposed)return conflict();
   if(prev.state==='active'&&arena(prev)){
    if(proposed.state==='complete'&&prev.asyncTournament?.state!=='complete')return conflict();
    if(proposed.state==='active')Object.assign(proposed,prev);
    else if(!['complete','cancelled'].includes(proposed.state))return conflict();
    proposed.asyncTournament=prev.asyncTournament;
   }
   if(prev.asyncTournament)proposed.asyncTournament=prev.asyncTournament;
   if(prev.votes&&Object.values(proposed.votes??{}).includes(true))proposed.votes=prev.votes;
  }
 }
 return rawWorkspace(method,body,send,render,user);
}
