'use client';
import { useState } from 'react';
import { updateSharedBulletTask } from '@/lib/local-store';

type SharedTask = {id:string;title:string;date:string;status:string;updated:string};
export function BulletTasks({preferences,onError}:{preferences:Record<string,unknown>[];onError:(message:string)=>void}) {
 const [busy,setBusy]=useState(false);
 const grant=preferences.find(row=>row.bullet_connection===true && row.bullet_receive===true);
 const tasks=(grant?.bullet_tasks??[]) as SharedTask[];
 if (!grant) return null;
 async function toggle(task:SharedTask) {
  setBusy(true);
  try { await updateSharedBulletTask(task.id,task.updated,task.status,task.status==='Complete'?'Open':'Complete'); }
  catch(error) { onError(error instanceof Error?error.message:'Could not update Bullet task.'); }
  finally { setBusy(false); }
 }
 return <section className="panel top-gap"><h2>Tasks from Bullet</h2>
  {tasks.map(task=><div className="data-row" key={task.id}>
   <label><input type="checkbox" checked={task.status==='Complete'} disabled={busy} onChange={()=>void toggle(task)}/> {task.title}</label>
   <small>{task.date} · {task.status}</small>
  </div>)}
  {!tasks.length && <p className="muted">Choose tasks to share in Bullet’s HYPER section.</p>}
 </section>;
}
