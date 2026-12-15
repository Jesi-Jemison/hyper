'use client';

import { useEffect, useState } from 'react';
import { readWorkspaceState, upsertRecord } from '@/lib/local-store';
import type { DataState } from '@/lib/models';
import { BULLET_ORIGIN } from '@/lib/origins.mjs';

export default function BulletConnection() {
  const [workspace, setWorkspace] = useState<DataState>();
  const [signedIn, setSignedIn] = useState(false);
  const [projects, setProjects] = useState<string[]>([]);
  const [quick, setQuick] = useState(false);
  const [mistress, setMistress] = useState(false);
  const [write,setWrite] = useState(false);
  const [receiveTasks,setReceiveTasks] = useState(false);
  const [journal,setJournal]=useState(false);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void readWorkspaceState().then(access => {
      setSignedIn(access.mode === 'account');
      setWorkspace(access.data);
      const grant = access.data.user_preferences.find(row => row.bullet_connection === true);
      if (grant) {
        setProjects(Array.isArray(grant.bullet_projects) ? grant.bullet_projects as string[] : []);
        setQuick(grant.bullet_quick === true);
        setMistress(grant.bullet_mistress === true);
        setWrite(grant.bullet_write === true);
        setReceiveTasks(grant.bullet_receive === true);
        setJournal(grant.bullet_journal===true);
        setConnected(true);
      }
    }).catch(error => setError(error.message));
  }, []);

  useEffect(() => {
    if (!connected || !window.opener) return;
    let active = true;
    const send = async () => {
      try {
        const response = await fetch('/api/workspace?connection=bullet', { cache: 'no-store' });
        if (!response.ok) throw new Error('Could not refresh HYPER. Try again.');
        const data = await response.json();
        if (active) {
          window.opener?.postMessage({type:'hyper-bullet-data', data}, BULLET_ORIGIN);
          if (!data.connected) setConnected(false);
          setError('');
        }
      } catch (error) {
        if (active) setError(error instanceof Error ? error.message : 'Connection unavailable.');
      }
    };
    void send();
    const interval = window.setInterval(() => void send(), 15000);
    const receive = (event: MessageEvent) => {
      if (event.origin === BULLET_ORIGIN && event.source === window.opener &&
          event.data?.type === 'hyper-bullet-command') {
        const command=event.data.command;
        if (!['bullet-sync','bullet-complete'].includes(command?.action)) return;
        void (async()=>{
          try {
            const result=await fetch('/api/workspace',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(command)});
            const data=await result.json();
            if (!result.ok) throw new Error(data.error || 'Task update failed.');
            await send();
          } catch(error) {
            window.opener?.postMessage({type:'hyper-bullet-error',message:error instanceof Error?error.message:'Task update failed.'},BULLET_ORIGIN);
          }
        })();
      }
      if (event.origin === BULLET_ORIGIN && event.source === window.opener && event.data?.type === 'hyper-bullet-disconnect') void save(false);
      if (event.origin === BULLET_ORIGIN && event.source === window.opener && event.data?.type === 'hyper-bullet-refresh') void send();
    };
    window.addEventListener('message', receive);
    return () => { active = false; window.clearInterval(interval); window.removeEventListener('message', receive); };
  }, [connected]);

  async function save(enabled: boolean) {
    setBusy(true);
    setError('');
    try {
      const access = await readWorkspaceState();
      if (access.mode !== 'account') throw new Error('Sign in to HYPER first.');
      const preference = access.data.user_preferences[0];
      await upsertRecord('user_preferences', {
        bullet_journal:enabled && journal,
        bullet_write:enabled && write, bullet_receive:enabled && receiveTasks,
        ...(!enabled || !receiveTasks ? {bullet_tasks:[]} : {}),
        bullet_connection: enabled, bullet_projects: enabled ? projects : [],
        bullet_quick: enabled && quick, bullet_mistress: enabled && mistress,
      }, preference?.id as string | undefined);
      setConnected(enabled);
      if (!enabled) window.opener?.postMessage({type:'hyper-bullet-data', data:{connected:false}}, BULLET_ORIGIN);
      else {
        const response = await fetch('/api/workspace?connection=bullet', {cache:'no-store'});
        if (!response.ok) throw new Error('Could not refresh the connection.');
        window.opener?.postMessage({type:'hyper-bullet-data', data:await response.json()}, BULLET_ORIGIN);
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not save the connection.');
    } finally { setBusy(false); }
  }

  return <main className="content" style={{maxWidth:680,margin:'auto'}}>
    <h1>Connect Bullet to HYPER</h1>
    <p>Choose what Bullet can display in your journal. You can close this window after saving your selections.</p>
    {error && <p role="alert" className="notice error">{error}</p>}
    {!workspace ? <p>Loading account…</p> : !signedIn ? <p><a href="/settings">Sign in to HYPER</a>, then return to this connection page.</p> :
      <section className="panel">
        <h2>Bullet account sync</h2>
        <label style={{display:'block'}}><input type="checkbox" checked={journal} onChange={event=>setJournal(event.target.checked)}/> Save my Bullet journal, trackers and planning records to my Jesicat account</label>
        <p>After enabling this, choose the browser or account workspace to use in Bullet Settings. Journal records can include private writing and wellness entries.</p>
        <h2>Task permissions</h2>
        <label style={{display:'block'}}><input type="checkbox" checked={write} onChange={event=>setWrite(event.target.checked)}/> Complete and reopen selected HYPER tasks from Bullet</label>
        <label style={{display:'block'}}><input type="checkbox" checked={receiveTasks} onChange={event=>setReceiveTasks(event.target.checked)}/> Receive selected Bullet tasks in HYPER</label>
        <h2>Lists</h2>
        <label><input type="checkbox" checked={quick} onChange={event=>setQuick(event.target.checked)}/> Quick checklist</label>
        <label><input type="checkbox" checked={mistress} onChange={event=>setMistress(event.target.checked)}/> Mistress</label>
        <h2>Projects and their tasks</h2>
        <div className="actions">
          <button type="button" className="button secondary" disabled={busy}
            onClick={()=>setProjects(workspace.projects.filter(project=>project.lifecycle!=='archived').map(project=>project.id))}>
            Select all current projects
          </button>
          <button type="button" className="button secondary" disabled={busy||projects.length===0}
            onClick={()=>setProjects([])}>Clear project selection</button>
        </div>
        <p className="muted small-text">Current projects includes every project outside the Archived stage. Click Save selections below to apply your choices.</p>
        {workspace.projects.map(project=><label key={project.id} style={{display:'block',marginBlock:10}}>
          <input type="checkbox" checked={projects.includes(project.id)} onChange={event=>setProjects(current=>event.target.checked?[...current,project.id]:current.filter(id=>id!==project.id))}/> {project.name}
        </label>)}
        <p>Bullet receives selected project names, next actions, task titles, dates and completion status. Pinning an item saves its HYPER ID and journal date in Bullet.</p>
        <div className="actions">
          <button className="button primary" disabled={busy} onClick={()=>void save(true)}>{connected?'Save selections':'Allow connection'}</button>
          {connected && <button className="button secondary" disabled={busy} onClick={()=>void save(false)}>Disconnect Bullet</button>}
        </div>
        {connected && <p role="status">Connected. In Bullet’s Dashboard, find the HYPER section and click Pin to date beside an item. It uses your selected journal date, so select today first.</p>}
      </section>}
  </main>;
}
