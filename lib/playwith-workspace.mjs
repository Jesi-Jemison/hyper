// Scoped Play With workspace and explicit practice task handoff. All requests use
// the authenticated user's token, never a service credential.
import {validateWorkspace} from './local-core.mjs';
const table='/rest/v1/playwith_workspaces';
const maxBytes=3_000_000;
const validSnapshot=s=>s&&typeof s==='object'&&!Array.isArray(s)&&s.foundation?.version===1&&Array.isArray(s.foundation.step)&&s.foundation.step.length===6&&Array.isArray(s.foundation.sessions)&&Array.isArray(s.training)&&s.training.every(x=>typeof x==='string'&&x.length<100);
export async function playwithWorkspace(method,body,request,respond,user){
 const owner='user_id=eq.'+user.sub;
 const denied=()=>respond({mode:'sign-in',error:'Sign into JesicatOS in Hyper first.'},401);
 // Verify the token before returning identity, even if there is no workspace.
 const auth=await request('/auth/v1/user');
 if(auth.status===401||auth.status===403)return denied();
 if(!auth.ok)throw new Error('Identity check failed');
 const identity=await auth.json();
 if(identity.id!==user.sub||identity.is_anonymous===true||user.is_anonymous===true)return denied();
 if(method==='GET'){
  const result=await request(table+'?select=snapshot,version&'+owner);
  if(result.status===401||result.status===403)return denied();
  if(!result.ok)throw new Error('Play With read failed');
  const [row]=await result.json();
  return respond({mode:'account',userId:identity.id,email:identity.email,version:row?.version??null,snapshot:row?.snapshot??null});
 }
 if(body?.userId!==identity.id)return respond({error:'Account changed. Reconnect before saving.'},409);
 if(body.action==='practice-quest'){
  // No personal practice notes, arbitrary project IDs or other Hyper records are accepted or returned.
  const minutes=body.minutes;
  if(!Number.isInteger(minutes)||minutes<1||minutes>120)return respond({error:'Choose 1–120 minutes.'},400);
  const date=new Intl.DateTimeFormat('en-CA',{timeZone:'Australia/Sydney',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const id='playwith-practice-'+date;
  const path='/rest/v1/hyper_workspaces';
  const result=await request(path+'?select=revision,data&'+owner);
  if(result.status===401||result.status===403)return denied();
  if(!result.ok)throw new Error('Hyper read failed');
  const [row]=await result.json();
  const data=validateWorkspace(row?.data??{});
  if(data.checklist.some(i=>i.id===id))return respond({ok:true,alreadyAdded:true});
  data.checklist.push({id,title:'Guitar practice',done:false,list:'quick',estimate:minutes});
  const revision=(row?.revision??0)+1;
  const saved=await request(row?path+'?select=revision&'+owner+'&revision=eq.'+row.revision:path+'?select=revision',{
   method:row?'PATCH':'POST',headers:{Prefer:'return=representation'},body:JSON.stringify(row?{data,revision}:{user_id:identity.id,data,revision})
  });
  if(saved.status===409)return respond({error:'Hyper changed. Try adding the quest again.'},409);
  if(saved.status===401||saved.status===403)return denied();
  if(!saved.ok)throw new Error('Quest save failed');
  if(!(await saved.json()).length)return respond({error:'Hyper changed. Try adding the quest again.'},409);
  return respond({ok:true,alreadyAdded:false});
 }
 if(body.action!=='save')return respond({error:'Unsupported Play With action.'},400);
 const {version,snapshot}=body;
 if((version!==null&&(!Number.isSafeInteger(version)||version<1))||!validSnapshot(snapshot))return respond({error:'Invalid progress snapshot or version.'},400);
 if(Buffer.byteLength(JSON.stringify(snapshot))>maxBytes)return respond({error:'Progress is too large. Export a backup.'},413);
 const next=(version??0)+1;
 const result=await request(version===null?table+'?select=version':table+'?select=version&'+owner+'&version=eq.'+version,{
  method:version===null?'POST':'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify(version===null?{user_id:identity.id,snapshot,version:next}:{snapshot,version:next})
 });
 if(result.status===401||result.status===403)return denied();
 if(result.status===409)return respond({error:'Cloud changed. Load and review before saving.'},409);
 if(!result.ok)throw new Error('Play With write failed');
 const [saved]=await result.json();
 return saved?respond({version:saved.version}):respond({error:'Cloud changed. Load and review before saving.'},409);
}
