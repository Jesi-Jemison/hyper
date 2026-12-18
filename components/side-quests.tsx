'use client';
import {useEffect,useRef,useState} from 'react';
import {changeChecklist} from '@/lib/local-store';
import type {ChecklistItem,DataState,QuestList,QuestPreset} from '@/lib/models';
import {defaults,pace,remainingMs,todaysQuest,questHistory,type QuestAction} from '@/lib/side-quests.mjs';

const tabs:{id:QuestList;label:string}[]=[{id:'quick',label:'Quests'},{id:'blockers',label:'Blockers'},{id:'buy',label:'To buy'},{id:'groceries',label:'Groceries'},{id:'irl',label:'IRL projects'},{id:'inbox',label:'Brain dump'},{id:'mistress',label:'Mistress'}];
const clock=(ms:number)=>{const s=Math.ceil(ms/1000);return [Math.floor(s/60),s%60].map(n=>String(n).padStart(2,'0')).join(':');};
const localInput=(date?:string)=>date?new Date(Date.parse(date)-new Date(date).getTimezoneOffset()*60000).toISOString().slice(0,16):'';
const day=(value:string|number)=>new Intl.DateTimeFormat('en-CA',{timeZone:'Australia/Sydney',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(value));
export function SideQuests({data,ready,onUpdate}:{data:DataState;ready:boolean;onUpdate:(data:DataState)=>void}) {
 const [open,setOpen]=useState(false),[tab,setTab]=useState<QuestList>('quick'),[entry,setEntry]=useState(''),[saving,setSaving]=useState(false),[error,setError]=useState('');
 const [now,setNow]=useState(()=>Date.now()),[duration,setDuration]=useState(25),[taskId,setTaskId]=useState(''),[drag,setDrag]=useState(''),[edit,setEdit]=useState(''),[presetTitle,setPresetTitle]=useState(''),[presetMinutes,setPresetMinutes]=useState('');
 const dialog=useRef<HTMLDialogElement>(null), trigger=useRef<HTMLButtonElement>(null),busy=useRef(false);
 const settings=data.quest_settings[0]??defaults(), timer=settings.timer, left=remainingMs(timer,now), hud=pace(settings,data.checklist,now);
 const rows=data.checklist.filter(i=>i.list===tab||(tab==='quick'&&i.today&&i.list!=='quick'));
 const active=data.checklist.filter(i=>todaysQuest(i)&&!i.done);
 const todayDone=data.checklist.filter(i=>todaysQuest(i)&&i.done&&i.completedAt&&day(i.completedAt)===day(now));
 const week=questHistory(settings,data.checklist,now),todayXP=week.at(-1)?.xp??0;
 const todayFocus=settings.history.filter(h=>day(h.completedAt)===day(now)).reduce((n,h)=>n+h.minutes,0);
 useEffect(()=>{const id=window.setInterval(()=>setNow(Date.now()),1000);return()=>window.clearInterval(id);},[]);
 useEffect(()=>{const node=dialog.current;if(open&&!node?.open)node?.showModal();else if(!open&&node?.open)node.close();},[open]);
 async function save(action:QuestAction|{type:'toggle';id:string}|{type:'reorder';id:string;direction:-1|1}) {
  if(busy.current||!ready)return false;
  busy.current=true;setSaving(true);setError('');
  try{const updated=await changeChecklist(action.type==='toggle'||action.type==='reorder'?action:{type:'quest',action});onUpdate(updated);return true;}
  catch(e){setError(e instanceof Error?e.message:'Could not save quest.');return false;}
  finally{busy.current=false;setSaving(false);}
 }
 async function add(title:string,list:QuestList=tab,estimate?:number) {
  return save({type:'add',title,list,estimate});
 }
 const close=()=>{setOpen(false);trigger.current?.focus();};
 const preset=(p:QuestPreset)=>void add(p.title,p.list,p.estimate);
 return <>
 <button ref={trigger} type="button" className="sq-launch" disabled={!ready} onClick={()=>setOpen(true)} aria-label="Open Side Quests" aria-expanded={open}>
  <span className="sq-launch-emblem" aria-hidden="true">♥</span><span>Side Quests</span>{timer&&<strong>{clock(left)}</strong>}{!timer&&active.length>0&&<strong>{active.length}</strong>}
 </button>
 <dialog ref={dialog} className="sq-drawer" aria-label="Side Quests" onCancel={e=>{e.preventDefault();close();}}>
 <div className="sq-heading"><div><small>HYPER / PERSONAL</small><h2>Side Quests</h2></div><button type="button" className="icon-button" aria-label="Close Side Quests" onClick={close}>✕</button></div>
 <div className="sq-scroll">
 {error&&<div className="notice error" role="alert">{error}</div>}
 <section className="sq-hud">
  <div className="sq-line"><strong>Daily pacing</strong><label className="sq-inline"><input type="checkbox" checked={settings.gamify} disabled={saving} onChange={e=>void save({type:'gamify',enabled:e.target.checked})}/> HP</label></div>
  {settings.gamify&&<div className="sq-health" role="img" aria-label={`${hud.hp} out of 100 HP`}>{Array.from({length:10},(_,i)=><span className="sq-heart" key={i} style={{background:`linear-gradient(90deg,#f65b93 ${Math.max(0,Math.min(100,(hud.hp-i*10)*10))}%,var(--line) 0%)`}}/>)}<b>{hud.hp} HP</b></div>}
  <div className="sq-line"><span>{!hud.active?'No active pace plan':hud.paused?'Pacing paused':hud.lag>=1?`${Math.floor(hud.lag)} min behind`:'On track'}</span><small>{todayDone.length} done · {todayFocus}m focus{settings.gamify?` · ${todayXP} XP`:''}</small></div>
  {hud.active&&<><progress max={Math.max(1,hud.planned)} value={hud.completed}/><small>{hud.completed} / {hud.planned} estimated minutes complete · {Math.floor(hud.expected)} expected</small></>}
  <div className="sq-actions">
   {!hud.active?<button className="button secondary small" disabled={saving} onClick={()=>void save({type:'plan'})}>Start pacing</button>:<><button className="button secondary small" disabled={saving} onClick={()=>void save({type:hud.paused?'resume-plan':'pause-plan'})}>{hud.paused?'Resume pace':'Pause pace'}</button><button className="button ghost small" disabled={saving} onClick={()=>void save({type:'plan'})}>Replan</button><button className="button ghost small" disabled={saving} onClick={()=>void save({type:'reset-plan'})}>End plan</button></>}
  </div>
  {!hud.active&&<small>Set estimates on quests, then start pacing when ready. Breaks and blocked tasks do not cost HP when paused or excluded.</small>}
 </section>
 <details className="sq-focus">
  <summary><strong>Focus timer</strong><span>{clock(timer?left:duration*60000)} · {timer?(left===0?'Finished':timer.endsAt===null?'Paused':timer.kind==='break'?'Break':'Focus'):'Pomodoro'}</span></summary>
  <div className="sq-focus-body">
  <div className="sq-clock" role="timer">{clock(timer?left:duration*60000)}</div>
  {timer?<><small>{data.checklist.find(i=>i.id===timer.taskId)?.title??(timer.kind==='break'?'Rest and recharge':'Unlinked focus session')}</small><div className="sq-actions">
   {left===0?<button className="button primary small" disabled={saving} onClick={()=>void save({type:'finish-timer',id:timer.id})}>Record completion</button>:<button className="button primary small" disabled={saving} onClick={()=>void save({type:timer.endsAt===null?'resume-timer':'pause-timer',id:timer.id})}>{timer.endsAt===null?'Resume':'Pause'}</button>}
   <button className="button ghost small" disabled={saving} onClick={()=>void save({type:'reset-timer',id:timer.id})}>Reset</button>
  </div></>:<>
   <div className="sq-actions"><button className="button secondary small" onClick={()=>setDuration(25)}>25m</button><button className="button secondary small" onClick={()=>setDuration(50)}>50m</button><label className="sq-inline"><input type="number" min={1} max={1440} value={duration} onChange={e=>setDuration(Number(e.target.value))} aria-label="Custom focus minutes"/> min</label></div>
   <select aria-label="Link focus timer to quest" value={taskId} onChange={e=>setTaskId(e.target.value)}><option value="">No linked quest</option>{active.map(i=><option key={i.id} value={i.id}>{i.title}</option>)}</select>
   <div className="sq-actions"><button className="button primary small" disabled={saving||!Number.isInteger(duration)||duration<1||duration>1440} onClick={()=>void save({type:'start-timer',kind:'focus',minutes:duration,taskId:active.some(i=>i.id===taskId)?taskId:undefined})}>Start focus</button><button className="button secondary small" disabled={saving} onClick={()=>void save({type:'start-timer',kind:'break',minutes:5})}>5m break</button></div>
  </>}
  </div>
 </details>
 <nav className="sq-tabs" aria-label="Personal lists">{tabs.map(t=><button type="button" key={t.id} aria-pressed={tab===t.id} onClick={()=>{setTab(t.id);setEdit('');}}>{t.label}</button>)}</nav>
 <form className="sq-add" onSubmit={async e=>{e.preventDefault();if(entry.trim()&&await add(entry))setEntry('');}}><input aria-label="Quick add item" placeholder={`Add to ${tabs.find(t=>t.id===tab)?.label.toLowerCase()}…`} value={entry} onChange={e=>setEntry(e.target.value)} maxLength={240}/><button type="submit" className="button primary small" disabled={saving||!entry.trim()}>+ Add</button></form>
 <div className="sq-presets">{settings.presets.filter(p=>p.list===tab).map((p,i)=><button key={i} type="button" disabled={saving} onClick={()=>preset(p)}>+ {p.title}{p.estimate?` · ${p.estimate}m`:''}</button>)}</div>
 <details className="sq-preset-config"><summary>Manage quick-add buttons</summary>
 <div className="sq-presets">{settings.presets.map((p,i)=>p.list===tab&&<button type="button" key={i} disabled={saving} aria-label={`Remove preset ${p.title}`} onClick={()=>void save({type:'presets',presets:settings.presets.filter((_,j)=>i!==j)})}>{p.title} ×</button>)}</div>
 <form className="sq-add" onSubmit={async e=>{e.preventDefault();if(presetTitle.trim()&&await save({type:'presets',presets:[...settings.presets,{title:presetTitle.trim(),list:tab,...(presetMinutes?{estimate:Number(presetMinutes)}:{})}]})){setPresetTitle('');setPresetMinutes('');}}}><input aria-label="Preset title" value={presetTitle} onChange={e=>setPresetTitle(e.target.value)} maxLength={240} placeholder="New preset"/><input className="sq-min" type="number" min={1} max={1440} aria-label="Preset minutes" value={presetMinutes} onChange={e=>setPresetMinutes(e.target.value)} placeholder="min"/><button className="button secondary small" disabled={saving||!presetTitle.trim()}>Save</button></form>
 {settings.presets.some(p=>p.list===tab)&&<button type="button" className="button ghost small" disabled={saving} onClick={async()=>{for(const p of settings.presets.filter(p=>p.list===tab)){if(!await add(p.title,p.list,p.estimate))break;}}}>Load routine</button>}
 </details>
 <div className="sq-line"><strong>{tabs.find(t=>t.id===tab)?.label}</strong><small>{rows.filter(i=>i.done).length}/{rows.length} checked</small></div>
 <ul className="sq-items">{rows.map(i=>{
  const list=data.checklist.filter(j=>j.list===i.list), index=list.findIndex(j=>j.id===i.id), overdue=i.deadline&&Date.parse(i.deadline)<now&&!i.done;
  return <li key={i.id} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(drag&&drag!==i.id&&data.checklist.find(j=>j.id===drag)?.list===i.list)void save({type:'move',id:drag,beforeId:i.id,after:e.clientY>e.currentTarget.getBoundingClientRect().top+e.currentTarget.getBoundingClientRect().height/2});setDrag('');}}>
   <div className="sq-item"><span className="sq-grip" draggable={!saving} onDragStart={e=>{setDrag(i.id);e.dataTransfer.setData('text/plain',i.id);}} onDragEnd={()=>setDrag('')} aria-hidden="true">⠿</span>
    <label className={i.done?'sq-done':''}><input type="checkbox" checked={i.done} disabled={saving} onChange={()=>void save({type:'toggle',id:i.id})}/><span>{i.title}{i.quantity&&<small> × {i.quantity}</small>}</span></label>
    <button className="icon-button" disabled={saving||index===0} aria-label={`Move ${i.title} up`} onClick={()=>void save({type:'reorder',id:i.id,direction:-1})}>↑</button><button className="icon-button" disabled={saving||index===list.length-1} aria-label={`Move ${i.title} down`} onClick={()=>void save({type:'reorder',id:i.id,direction:1})}>↓</button><button className="icon-button" aria-label={`Edit ${i.title}`} aria-expanded={edit===i.id} onClick={()=>setEdit(edit===i.id?'':i.id)}>⋯</button>
   </div>
   <div className="sq-meta">{i.list!=='quick'&&tab==='quick'&&<small>{tabs.find(t=>t.id===i.list)?.label}</small>}{i.estimate&&<small>{i.estimate}m</small>}{i.blocked&&<small>Blocked</small>}{i.deadline&&<small className={overdue?'danger-text':''}>{overdue?'Overdue: ': 'Due: '}{new Date(i.deadline).toLocaleString('en-AU',{dateStyle:'short',timeStyle:'short'})}</small>}{!!i.subtasks?.length&&<small>{i.subtasks.filter(s=>s.done).length}/{i.subtasks.length} steps</small>}</div>
   {edit===i.id&&<QuestEditor key={i.id} item={i} saving={saving} onSave={async patch=>{if(await save({type:'edit',id:i.id,patch}))setEdit('');}} onDelete={async()=>{if(window.confirm('Delete this quest?')&&await save({type:'remove',id:i.id}))setEdit('');}}/>}
  </li>;
 })}</ul>
 {!rows.length&&<p className="muted">Nothing here yet. Add an item or tap a preset.</p>}
 <details className="sq-focus">
  <summary><strong>Last 7 days</strong><span>{week.reduce((n,d)=>n+d.completed,0)} quests · {week.reduce((n,d)=>n+d.focusMinutes,0)}m focus</span></summary>
  <div className="sq-history"><p className="muted small-text">Counts from retained completed quests and recorded focus sessions; estimated effort is not actual elapsed time.</p>
  {week.map(d=><div className="sq-history-row" key={d.date}><strong>{d.date.slice(5)}</strong><span>{d.completed} done</span><span>{d.estimatedMinutes}m est.</span><span>{d.focusMinutes}m focus</span>{settings.gamify&&<span>{d.xp} XP</span>}</div>)}
  <p className="muted small-text">XP: 10 per completed daily quest, 5 per recorded focus session.</p></div>
 </details>
 </div></dialog></>;
}
function QuestEditor({item,saving,onSave,onDelete}:{item:ChecklistItem;saving:boolean;onSave:(patch:Partial<{[K in keyof ChecklistItem]:ChecklistItem[K]|null}>)=>Promise<void>;onDelete:()=>Promise<void>}) {
 const [title,setTitle]=useState(item.title),[list,setList]=useState(item.list),[estimate,setEstimate]=useState(String(item.estimate??'')),[deadline,setDeadline]=useState(localInput(item.deadline)),[notes,setNotes]=useState(item.notes??''),[blocked,setBlocked]=useState(!!item.blocked),[today,setToday]=useState(!!item.today),[quantity,setQuantity]=useState(item.quantity??''),[priority,setPriority]=useState(item.priority??'medium'),[subtasks,setSubtasks]=useState(item.subtasks??[]),[step,setStep]=useState('');
 return <form className="sq-editor" onSubmit={e=>{e.preventDefault();void onSave({title:title.trim(),list,estimate:estimate?Number(estimate):null,deadline:deadline?new Date(deadline).toISOString():null,notes,blocked,today,quantity,priority,subtasks});}}>
 <label>Title<input required maxLength={240} value={title} onChange={e=>setTitle(e.target.value)}/></label>
 <div className="sq-grid"><label>List<select value={list} onChange={e=>setList(e.target.value as QuestList)}>{tabs.map(t=><option key={t.id} value={t.id}>{t.label}</option>)}</select></label><label>Estimate (minutes)<input type="number" min={1} max={1440} value={estimate} onChange={e=>setEstimate(e.target.value)}/></label></div>
 <label>Deadline<input type="datetime-local" value={deadline} onChange={e=>setDeadline(e.target.value)}/></label>
 <div className="sq-grid"><label>Priority<select value={priority} onChange={e=>setPriority(e.target.value as typeof priority)}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label><label>Quantity<input value={quantity} onChange={e=>setQuantity(e.target.value)} maxLength={2000}/></label></div>
 <label>Notes / materials / blocker details<textarea value={notes} maxLength={2000} onChange={e=>setNotes(e.target.value)} rows={2}/></label>
 <div className="sq-actions"><label className="sq-inline"><input type="checkbox" checked={blocked} onChange={e=>setBlocked(e.target.checked)}/> Blocked</label><label className="sq-inline"><input type="checkbox" checked={today} onChange={e=>setToday(e.target.checked)}/> Include in daily quests</label></div>
 <strong>Steps</strong>{subtasks.map(s=><div className="sq-line" key={s.id}><label className="sq-inline"><input type="checkbox" checked={s.done} onChange={e=>setSubtasks(prev=>prev.map(x=>x.id===s.id?{...x,done:e.target.checked}:x))}/>{s.title}</label><button type="button" className="icon-button" aria-label={`Remove step ${s.title}`} onClick={()=>setSubtasks(p=>p.filter(x=>x.id!==s.id))}>×</button></div>)}
 <div className="sq-add"><input aria-label="New step" value={step} maxLength={240} onChange={e=>setStep(e.target.value)}/><button type="button" className="button secondary small" disabled={!step.trim()||subtasks.length>=100} onClick={()=>{setSubtasks(p=>[...p,{id:crypto.randomUUID(),title:step.trim(),done:false}]);setStep('');}}>+ Step</button></div>
 <div className="sq-actions"><button className="button primary small" disabled={saving||!title.trim()}>Save changes</button><button type="button" className="button ghost small danger-text" disabled={saving} onClick={()=>void onDelete()}>Delete</button></div>
 </form>;
}
