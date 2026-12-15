import {validateBackup} from './bullet-model.mjs';

export async function bulletJournal(request, body, send, respond, owner, appendRecord = undefined) {
  const permission = await send('/rest/v1/hyper_workspaces?select=data&user_id=eq.'+owner);
  if (!permission.ok) return respond({error:'Could not verify Bullet account permission.'},502);
  const [workspace] = await permission.json();
  if (!workspace?.data?.user_preferences?.some(row=>row.bullet_journal===true)) {
    return respond({error:'Enable Bullet journal sync in your account connection settings.'},403);
  }
  const base='/rest/v1/bullet_workspaces';
  const filter='user_id=eq.'+owner;
  if(request.method==='GET'){
    const result=await send(base+'?select=revision,records&'+filter);
    if(!result.ok)return respond({error:'Could not load your account journal.'},502);
    const [row]=await result.json();
    return respond({accountId:owner,revision:row?.revision??null,records:row?.records??[]});
  }
  if (appendRecord) {
    const current = await send(base+'?select=revision,records&'+filter);
    if (!current.ok) return respond({error:'Could not load your account journal.'}, 502);
    const [row] = await current.json();
    if (row?.records.some(record => record.id === appendRecord.id)) {
      return respond({existing:true});
    }
    body = {
      action:'bullet-journal-write', accountId:owner,
      revision:row?.revision ?? null, records:[...(row?.records ?? []), appendRecord],
    };
  }
  if(body?.action!=='bullet-journal-write'||body.accountId!==owner)return respond({error:'The account changed. Reconnect before saving.'},409);
  if(body.revision!==null&&(!Number.isSafeInteger(body.revision)||body.revision<1))return respond({error:'Invalid journal revision.'},400);
  let records;
  try {records=validateBackup({format:'bujo-v1',records:body.records});}
  catch {return respond({error:'The journal contains invalid records.'},400);}
  if(records.length>50000||Buffer.byteLength(JSON.stringify(records))>3000000)return respond({error:'This journal exceeds the 3 MB sync limit.'},413);
  const revision=(body.revision??0)+1;
  const result=await send(body.revision===null?base+'?select=revision':base+'?select=revision&'+filter+'&revision=eq.'+body.revision,{
    method:body.revision===null?'POST':'PATCH',headers:{Prefer:'return=representation'},
    body:JSON.stringify({...(body.revision===null?{user_id:owner}:{}),records,revision,updated_at:new Date().toISOString()}),
  });
  if(result.status===409)return respond({error:'The account journal changed on another device. Load the account copy before saving again.',conflict:true},409);
  if(!result.ok)return respond({error:'Could not save your account journal.'},502);
  const rows=await result.json();
  return rows.length?respond({revision}):respond({error:'The account journal changed on another device. Load the account copy before saving again.',conflict:true},409);
}
