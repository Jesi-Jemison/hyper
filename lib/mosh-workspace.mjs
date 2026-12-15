const fileTypes=['application/pdf','image/png','image/jpeg','image/webp'];
const idOK=v=>typeof v==='string'&&/^[-\w]{1,200}$/.test(v);
const safeUrl=v=>{try{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password?u.href:'';}catch{return '';}};
export function validateMosh(data){
 if(!data||!Array.isArray(data.vault)||!Array.isArray(data.watchlist)||!Array.isArray(data.assets)||!data.settings||typeof data.settings!=='object'||Array.isArray(data.settings)||Buffer.byteLength(JSON.stringify(data))>3000000)throw Error('Invalid or oversized concert workspace.');
 for(const kind of ['vault','watchlist','assets']){
  const ids=new Set();if(data[kind].length>10000)throw Error('Too many records.');
  for(const row of data[kind]){if(!row||!idOK(row.id)||ids.has(row.id))throw Error('Invalid or duplicate record ID.');ids.add(row.id);}
 }
 for(const g of data.vault)if(typeof g.artist!=='string'||!g.artist.trim()||!['Interested','Presale','Tickets bought','Attending','Attended','Cancelled / postponed'].includes(g.status))throw Error('Invalid show.');
 for(const w of data.watchlist)if(typeof w.query!=='string'||!w.query.trim())throw Error('Invalid watchlist entry.');
 for(const f of data.assets)if(!data.vault.some(g=>g.id===f.gigId)||!['ticket','poster'].includes(f.kind)||!fileTypes.includes(f.type)||f.kind==='poster'&&f.type==='application/pdf'||!Number.isSafeInteger(f.size)||f.size<1||f.size>15728640)throw Error('Invalid file metadata.');
 return data;
}
export function bulletConcerts(data){
 if(data.settings.bulletEnabled!==true)return [];
 return data.vault.filter(g=>g.date&&g.status!=='Cancelled / postponed').map(g=>({id:g.id,title:g.artist,date:g.date,kind:'concert',venue:g.venue||'',time:g.time||'',paid:g.paid||'',status:g.status,acts:g.memory?.acts?.length?g.memory.acts.map(a=>({artist:a.artist,songs:a.songs.map(s=>({title:s.title,encore:s.encore||'',coverArtist:s.coverArtist||''})),sourceUrls:(a.sourceUrls||[]).map(safeUrl).filter(Boolean),completeness:a.completeness})):[{artist:g.artist,songs:[]},...String(g.supports||'').split(/[,\n]/).map(artist=>artist.trim()).filter(Boolean).map(artist=>({artist,songs:[]}))],poster:g.memory?.poster?{kind:g.memory.poster.kind,sourceUrl:safeUrl(g.memory.poster.sourceUrl),attribution:g.memory.poster.attribution||'',matchConfidence:g.memory.poster.matchConfidence||'unknown'}:null}));
}
const feedActions=Object.freeze({
 'mosh-feed-list':'mosh_feed_list','mosh-feed-create':'mosh_feed_create',
 'mosh-feed-replace':'mosh_feed_replace','mosh-feed-revoke':'mosh_feed_revoke'
});
export const isMoshFeedAction=action=>typeof action==='string'&&Object.hasOwn(feedActions,action);

async function moshFeed(body,request,respond){
 const action=body.action;
 let parameters={};
 if(action==='mosh-feed-create'||action==='mosh-feed-replace'){
  if(!Array.isArray(body.entries)||body.entries.length>500||Buffer.byteLength(JSON.stringify(body.entries))>600000)
   return respond({error:'Calendar selection is too large or invalid.'},400);
  parameters.p_entries=body.entries;
 }
 if(action==='mosh-feed-create'){
  if(!['concerts','busy'].includes(body.kind))return respond({error:'Invalid calendar type.'},400);
  parameters.p_kind=body.kind;
 }
 if(action==='mosh-feed-replace'||action==='mosh-feed-revoke'){
  if(typeof body.id!=='string'||!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(body.id))
   return respond({error:'Invalid subscription ID.'},400);
  parameters.p_id=body.id;
 }
 if(action==='mosh-feed-replace'){
  if(!Number.isInteger(body.revision)||body.revision<1||body.revision>2147483647)
   return respond({error:'Invalid calendar revision.'},400);
  parameters.p_revision=body.revision;
 }
 const result=await request('/rest/v1/rpc/'+feedActions[action],{method:'POST',body:JSON.stringify(parameters)});
 if(result.status===401||result.status===403)return respond({error:'Sign in to Jesicat again.'},401);
 if(!result.ok){
  const error=await result.json().catch(()=>null);
  if(error?.code==='40001')return respond({error:'The subscription changed. Reload the list and retry.'},409);
  if(['22023','22007','22008'].includes(error?.code))return respond({error:'The calendar contains unsupported details or exceeds a subscription limit.'},400);
  return respond({error:'Hosted calendars are temporarily unavailable.'},503);
 }
 const data=await result.json();
 if(data===null||data===false)return respond({error:'Subscription unavailable.'},404);
 return respond({subscription:data});
}

export async function moshWorkspace(body,request,respond,userId,{bullet=false,providerUrl=''}={}){
 if(isMoshFeedAction(body?.action)){
  if(bullet)return respond({error:'Bullet has read-only access.'},403);
  if(body.accountId!==userId)return respond({error:'The Jesicat account changed. Reopen your workspace.'},409);
  return moshFeed(body,request,respond);
 }
 if(body?.action==='mosh-catalogue'){
  if(bullet)return respond({error:'Catalogue access is for Mosh Moth.'},403);
  if(body.accountId!==userId)return respond({error:'The Jesicat account changed.'},409);
  if(body.afterEvent!=null&&!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(body.afterEvent))return respond({error:'Invalid catalogue cursor.'},400);
  const result=await request('/rest/v1/rpc/mosh_collection_catalogue',{method:'POST',body:JSON.stringify({batch_size:100,after_event:body.afterEvent||null})});
  if(!result.ok)return respond({error:'Catalogue unavailable. Check your Jesicat session.'},result.status===401?401:503);
  return respond({events:await result.json()});
 }
 const read=()=>request('/rest/v1/mosh_workspaces?select=revision,data&user_id=eq.'+userId);
 const result=await read();if(result.status===401||result.status===403)return respond({error:'Sign in to Jesicat again.'},401);
 if(!result.ok)return respond({error:'Mosh Moth cloud storage is awaiting database setup.'},503);
 const [row]=await result.json();
 if(!body||body.action==='read'){
  if(bullet)return respond({accountId:userId,connected:row?.data?.settings?.bulletEnabled===true,revision:row?.revision??null,items:row?bulletConcerts(row.data):[]});
  return respond({accountId:userId,revision:row?.revision??null,data:row?.data??null});
 }
 if(bullet)return respond({error:'Bullet has read-only access to opted-in concert details.'},403);
 if(body.accountId!==userId)return respond({error:'The Jesicat account changed. Reopen your workspace.'},409);
 if(body.action==='mosh-write'){
  let data;try{data=validateMosh(body.data);}catch(e){return respond({error:e.message},400);}
  const revision=body.revision;
  if(revision!==null&&(!Number.isSafeInteger(revision)||revision<1))return respond({error:'Invalid workspace revision.'},400);
  const saved=await request(revision===null?'/rest/v1/mosh_workspaces?select=revision':`/rest/v1/mosh_workspaces?select=revision&user_id=eq.${userId}&revision=eq.${revision}`,{method:revision===null?'POST':'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({...(revision===null?{user_id:userId}:{}),data,revision:(revision??0)+1,updated_at:new Date().toISOString()})});
  if(saved.status===409)return respond({error:'Concerts changed on another device. Merge and retry.'},409);
  if(!saved.ok)return respond({error:'Could not save concerts. Your device copy is unchanged.'},saved.status===401?401:502);
  const [value]=await saved.json();return value?respond({revision:value.revision}):respond({error:'Concerts changed on another device. Merge and retry.'},409);
 }
 if(!idOK(body.id))return respond({error:'Invalid file ID.'},400);
 const path='/mosh-private/'+userId+'/'+body.id;
 if(body.action==='mosh-file-upload'){
  if(!fileTypes.includes(body.type)||!Number.isSafeInteger(body.size)||body.size<1||body.size>15728640)return respond({error:'Use a PDF or image up to 15 MB.'},400);
  const signed=await request('/storage/v1/object/upload/sign'+path,{method:'POST',body:'{}'});
  if(!signed.ok)return respond({error:'Private file storage is awaiting setup.'},503);
  const data=await signed.json();const relative=data.url||data.signedURL||data.signedUrl;
  if(typeof relative!=='string'||!relative.startsWith('/object/upload/sign/'))return respond({error:'Could not prepare file upload.'},502);
  return respond({url:providerUrl+'/storage/v1'+relative});
 }
 if(body.action==='mosh-file-download'){
  if(!row?.data?.assets?.some(f=>f.id===body.id))return respond({error:'File is not in this account workspace.'},404);
  const signed=await request('/storage/v1/object/sign'+path,{method:'POST',body:JSON.stringify({expiresIn:60})});
  if(!signed.ok)return respond({error:'Could not open the private file.'},502);
  const data=await signed.json(),relative=data.signedURL||data.signedUrl;
  if(typeof relative!=='string'||!relative.startsWith('/object/sign/'))return respond({error:'Could not prepare file download.'},502);
  return respond({url:providerUrl+'/storage/v1'+relative});
 }
 return respond({error:'Unknown concert action.'},400);
}
