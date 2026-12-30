/** Browser IndexedDB storage. Each change is an atomic read-modify-write transaction. */
import type {DataState,TaskStatus} from './models';
import { workspaceAccess, writeAccountWorkspace } from './workspace-account';
import {createEmptyWorkspace,validateWorkspace,assertReviewedRecord,upsertSnapshot,deleteSnapshot,importCandidatesSnapshot,previewBackupMerge,moveTaskSnapshot,changeChecklistSnapshot,type ChecklistChange} from './local-core.mjs';
const DB_NAME='hyper-local-first';const STORE_NAME='workspace';const KEY='hyper-v1';
function openDb():Promise<IDBDatabase>{
 if(typeof indexedDB==='undefined')return Promise.reject(new Error('IndexedDB is unavailable. Use a normal browser window with storage enabled.'));
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open(DB_NAME,1);
  request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains(STORE_NAME))request.result.createObjectStore(STORE_NAME);};
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error||new Error('Could not open IndexedDB.'));
 });
}
const changed=()=>{if(typeof window!=='undefined')window.dispatchEvent(new Event('hyper-workspace-updated'));};
export async function readDeviceWorkspace():Promise<DataState>{
 const db=await openDb();
 return new Promise((resolve,reject)=>{
  const transaction=db.transaction(STORE_NAME,'readonly');
  const request=transaction.objectStore(STORE_NAME).get(KEY);
  request.onsuccess=()=>{try{resolve(validateWorkspace(request.result??createEmptyWorkspace()));}catch(error){reject(error);}};
  request.onerror=()=>reject(request.error);
  transaction.oncomplete=()=>db.close();
  transaction.onerror=()=>{reject(transaction.error);db.close();};
 });
}
async function updateDeviceWorkspace(mutator:(data:DataState)=>DataState):Promise<DataState>{
 const db=await openDb();
 return new Promise((resolve,reject)=>{
  let outcome:DataState|undefined;
  const tx=db.transaction(STORE_NAME,'readwrite');const store=tx.objectStore(STORE_NAME);
  const request=store.get(KEY);
  request.onsuccess=()=>{
   try {outcome=validateWorkspace(mutator(validateWorkspace(request.result??createEmptyWorkspace())));store.put(outcome,KEY);}
   catch(error){tx.abort();reject(error);}
  };
  request.onerror=()=>reject(request.error);
  tx.oncomplete=()=>{db.close();changed();resolve(outcome!);};
  tx.onabort=()=>{db.close();reject(tx.error||new Error('Local save rejected.'));};
  tx.onerror=()=>{db.close();reject(tx.error||new Error('Local save failed.'));};
 });
}
// Keep the document on its original workspace if a session changes in another tab.
let workspaceScope: string | undefined;

export async function readWorkspaceState() {
 const access = await workspaceAccess();
 const scope = access.mode === 'account' ? access.userId : 'device';
 if (workspaceScope && scope !== workspaceScope) {
  document.body.style.visibility = 'hidden';
  window.location.reload();
  throw new Error('Your account changed. Reloading Hyper.');
 }
 workspaceScope = scope;
 if (access.mode === 'account') {
  return { data: access.data, userId: access.userId, email: access.email ?? '', mode: 'account' as const, configured: true, revision: access.revision };
 }
 return { data: await readDeviceWorkspace(), email: '', mode: 'device' as const, configured: access.configured };
}

export async function readWorkspace() {
 return (await readWorkspaceState()).data;
}

let writeInProgress = false;
async function updateWorkspace(mutator: (data: DataState) => DataState) {
 if (writeInProgress) throw new Error('A save is already in progress. Wait for it to finish before trying again.');
 writeInProgress = true;
 try { return await updateScopedWorkspace(mutator); }
 finally { writeInProgress = false; }
}

async function updateScopedWorkspace(mutator: (data: DataState) => DataState) {
 if (!workspaceScope) throw new Error('Wait for the workspace to load before saving.');
 const access = await workspaceAccess();
 const scope = access.mode === 'account' ? access.userId : 'device';
 if (scope !== workspaceScope) {
  document.body.style.visibility = 'hidden';
  window.location.reload();
  throw new Error('Your account changed. Reloading Hyper.');
 }
 if (access.mode === 'device') return updateDeviceWorkspace(mutator);
 const updated = validateWorkspace(mutator(access.data));
 await writeAccountWorkspace(access, updated);
 changed();
 return updated;
}

export const upsertRecord=(table:string,values:Record<string,unknown>,id?:string|null,reviewed?:unknown)=>updateWorkspace(data=>{
 if(id && reviewed!==undefined)assertReviewedRecord(data,table,id,reviewed);
 return upsertSnapshot(data,table,values,id);
});
export const deleteRecord=(table:string,id:string,reviewed?:unknown)=>updateWorkspace(data=>{
 if(reviewed!==undefined)assertReviewedRecord(data,table,id,reviewed);
 return deleteSnapshot(data,table,id);
});
export const mergeWorkspace = (incoming: DataState, reviewed: DataState) => updateWorkspace(current => {
 if (JSON.stringify(current) !== JSON.stringify(reviewed)) {
  throw new Error('Workspace changed since the backup preview. Review the file again.');
 }
 return previewBackupMerge(current, incoming).data;
});
export async function importCandidateRows(rows:Record<string,unknown>[],source:string,checksum:string) {
 let result={added:0,skipped:0,alreadyImported:false};
 await updateWorkspace(data=>{const processed=importCandidatesSnapshot(data,rows,source,checksum);result={added:processed.added,skipped:processed.skipped,alreadyImported:processed.alreadyImported};return processed.data;});
 return result;
}
export const moveTask = (id: string, status: TaskStatus, beforeId?: string|null, reviewed?:unknown) =>
 updateWorkspace(data => {
  if(reviewed!==undefined)assertReviewedRecord(data,'tasks',id,reviewed);
  return moveTaskSnapshot(data,id,status,beforeId);
 });

export const changeChecklist = (change: ChecklistChange) =>
 updateWorkspace(data => changeChecklistSnapshot(data, change));

export const updateSharedBulletTask = (id:string,updated:string,expectedStatus:string,status:string) => updateWorkspace(data=>{
 const next=validateWorkspace(data);
 const grant=next.user_preferences.find(row=>row.bullet_connection===true && row.bullet_receive===true);
 const tasks=(grant?.bullet_tasks??[]) as {id:string;updated:string;status:string}[];
 const task=tasks.find(task=>task.id===id);
 if (!task || task.updated!==updated || task.status!==expectedStatus) throw new Error('This task changed. Refresh and try again.');
 task.status=status;
 return next;
});


export const syncQuestsRoadmap = async (feed: import('./quests-roadmap.mjs').QuestsFeed, reviewed: DataState) => {
 const {previewQuestsRoadmap}=await import('./quests-roadmap.mjs');
 return updateWorkspace(current=>{
  if(JSON.stringify(current)!==JSON.stringify(reviewed))throw new Error('Your workspace changed. Load the roadmap preview again.');
  return previewQuestsRoadmap(current,feed).data;
 });
};

// Import missing catalogue candidates in a single revision-checked workspace update.
export const addIntegrationCandidates = (rows: Record<string,unknown>[]) => updateWorkspace(data=>{
 const names=new Set(data.integrations.map(row=>row.name.trim().toLowerCase()));
 let next=data;
 for(const row of rows){const name=String(row.name??'').trim().toLowerCase(); if(!name||names.has(name))continue; next=upsertSnapshot(next,'integrations',row); names.add(name);}
 return next;
});
