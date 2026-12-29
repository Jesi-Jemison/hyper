'use client';
import {useCallback,useEffect,useId,useRef,useState} from 'react';
import {QuestDailyReviews} from './quest-daily-review';
import {changeChecklist} from '@/lib/local-store';
import type {ChecklistItem,DataState,QuestList,QuestPreset} from '@/lib/models';
import {defaults,pace,remainingMs,todaysQuest,questHistory,pendingQuestMaintenance,questDayGroup,taskFocusMinutes,dailyReviewFor,type QuestAction} from '@/lib/side-quests.mjs';

const tabs:{id:QuestList;label:string}[]=[{id:'quick',label:'Quests'},{id:'blockers',label:'Blockers'},{id:'buy',label:'To buy'},{id:'groceries',label:'Groceries'},{id:'irl',label:'IRL projects'},{id:'inbox',label:'Brain dump'},{id:'mistress',label:'Mistress'}];
const clock=(ms:number)=>{const s=Math.ceil(ms/1000);return [Math.floor(s/60),s%60].map(n=>String(n).padStart(2,'0')).join(':');};
const localInput=(date?:string)=>date?new Date(Date.parse(date)-new Date(date).getTimezoneOffset()*60000).toISOString().slice(0,16):'';
const day=(value:string|number)=>new Intl.DateTimeFormat('en-CA',{timeZone:'Australia/Sydney',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(value));
export function SideQuests({data,ready,onUpdate}:{data:DataState;ready:boolean;onUpdate:(data:DataState)=>void}) {
 const [open,setOpen]=useState(false),[tab,setTab]=useState<QuestList>('quick'),[entry,setEntry]=useState(''),[saving,setSaving]=useState(false),[error,setError]=useState('');
 const [now,setNow]=useState(()=>Date.now()),[duration,setDuration]=useState(25),[taskId,setTaskId]=useState(''),[drag,setDrag]=useState(''),[edit,setEdit]=useState(''),[presetTitle,setPresetTitle]=useState(''),[presetMinutes,setPresetMinutes]=useState('');
 const [showPast,setShowPast]=useState(false),[group,setGroup]=useState<'all'|'today'|'overdue'|'upcoming'|'completed'>('all');
 const attempted=useRef(''),dialogId=useId(),headingId=useId();
 const dialog=useRef<HTMLDialogElement>(null), trigger=useRef<HTMLButtonElement>(null),busy=useRef(false);
 const settings=data.quest_settings[0]??defaults(), timer=settings.timer, left=remainingMs(timer,now), hud=pace(settings,data.checklist,now);
 const allRows=data.checklist.filter(i=>i.list===tab||(tab==='quick'&&i.today&&i.list!=='quick'));
 const pastRows=allRows.filter(i=>i.done&&i.completedAt&&day(i.completedAt)<day(now)&&!i.repeat);
 const visibleRows=showPast||group==='completed'?allRows:allRows.filter(i=>!pastRows.includes(i));
 const rows=tab==='quick'&&group!=='all'?visibleRows.filter(i=>questDayGroup(i,now)===group):visibleRows;
 const dailyRows=data.checklist.filter(i=>i.list==='quick'||i.today);
 const dueGroups={today:dailyRows.filter(i=>questDayGroup(i,now)==='today').length,overdue:dailyRows.filter(i=>questDayGroup(i,now)==='overdue').length,upcoming:dailyRows.filter(i=>questDayGroup(i,now)==='upcoming').length,completed:dailyRows.filter(i=>questDayGroup(i,now)==='completed').length};
 const priorityIds=dailyReviewFor(settings,now)?.morning?.priorityIds??[];
 const canRoll=dailyRows.some(i=>!i.done&&i.plannedFor&&i.plannedFor<day(now));
 const pending=pendingQuestMaintenance(settings,data.checklist,now);
 const pendingKey=JSON.stringify(pending.timerId||pending.repeatIds.length?pending:null);
 const active=data.checklist.filter(i=>todaysQuest(i,now)&&!i.done&&!i.blocked);
 const todayDone=data.checklist.filter(i=>(i.list==='quick'||i.today)&&i.done&&i.completedAt&&day(i.completedAt)===day(now));
 const week=questHistory(settings,data.checklist,now),todayXP=week.at(-1)?.xp??0;
 const todayFocus=settings.history.filter(h=>day(h.completedAt)===day(now)).reduce((n,h)=>n+h.minutes,0);
 useEffect(()=>{const id=window.setInterval(()=>setNow(Date.now()),1000);return()=>window.clearInterval(id);},[]);
 useEffect(()=>{const node=dialog.current;if(open&&!node?.open)node?.showModal();else if(!open&&node?.open)node.close();},[open]);
 const save=useCallback(async (action:QuestAction|{type:'toggle';id:string}|{type:'reorder';id:string;direction:-1|1}) => {
  if(busy.current||!ready)return false;
  busy.current=true;setSaving(true);setError('');
  try{const updated=await changeChecklist(action.type==='toggle'||action.type==='reorder'?action:{type:'quest',action});onUpdate(updated);return true;}
  catch(e){setError(e instanceof Error?e.message:'Could not save quest.');return false;}
  finally{busy.current=false;setSaving(false);}
 },[ready,onUpdate]);
 const maintain=useCallback(async (key:string)=>{
  if(key==='null'||busy.current)return;
  attempted.current=key;
  const action=JSON.parse(key) as {timerId:string|null;repeatIds:string[]};
  await save({type:'maintain',...action});
 },[save]);
 useEffect(()=>{
  if(pendingKey==='null'){attempted.current='';return;}
  if(!ready||saving||attempted.current===pendingKey)return;
  const id=window.setTimeout(()=>void maintain(pendingKey),0);
  return ()=>window.clearTimeout(id);
 },[ready,saving,pendingKey,maintain]);
 async function add(title:string,list:QuestList=tab,estimate?:number) {
  return save({type:'add',title,list,estimate});
 }
 const close=()=>{dialog.current?.close();setOpen(false);trigger.current?.focus();};
 const preset=(p:QuestPreset)=>void add(p.title,p.list,p.estimate);
 return <>
 <button ref={trigger} type="button" className="sq-launch" disabled={!ready} onClick={()=>setOpen(true)} aria-label="Open Side Quests" aria-expanded={open} aria-controls={dialogId}>
  <span className="sq-launch-emblem" aria-hidden="true">♥</span><span>Side Quests</span>{timer&&<strong>{clock(left)}</strong>}{!timer&&active.length>0&&<strong>{active.length}</strong>}
 </button>
 <dialog ref={dialog} id={dialogId} className="sq-drawer" aria-labelledby={headingId} onCancel={e=>{e.preventDefault();close();}}>
 <div className="sq-heading"><div><small>HYPER / PERSONAL</small><h2 id={headingId}>Side Quests</h2></div><button type="button" className="icon-button" aria-label="Close Side Quests" onClick={close}>✕</button></div>
 <div className="sq-scroll">
 {error&&<div className="notice error" role="alert">{error}{pendingKey!=='null'&&<button className="button secondary small" disabled={saving} onClick={()=>void maintain(pendingKey)}>Retry pending updates</button>}</div>}
 <section className="sq-hud">
  <div className="sq-line"><strong>Daily pacing</strong><label className="sq-inline"><input type="checkbox" checked={settings.gamify} disabled={saving} onChange={e=>void save({type:'gamify',enabled:e.target.checked})}/> HP</label></div>
  {settings.gamify&&<div className="sq-health" role="img" aria-label={`${hud.hp} out of 100 HP`}>{Array.from({length:10},(_,i)=><span className="sq-heart" key={i} style={{background:`linear-gradient(90deg,#f65b93 ${Math.max(0,Math.min(100,(hud.hp-i*10)*10))}%,var(--line) 0%)`}}/>)}<b>{hud.hp} HP</b></div>}
  <div className="sq-line"><span>{!hud.active?'No active pace plan':hud.paused?'Pacing paused':hud.lag>=1?`${Math.floor(hud.lag)} min behind`:'On track'}</span><small>{todayDone.length} done · {todayFocus}m focus{settings.gamify?` · ${todayXP} XP`:''}</small></div>
  {hud.active&&<><progress aria-label="Daily pacing progress" max={Math.max(1,hud.planned)} value={hud.completed}/><small>{hud.completed} / {hud.planned} estimated minutes complete · {Math.floor(hud.expected)} expected</small></>}
  <div className="sq-actions">
   {!hud.active?<button className="button secondary small" disabled={saving} onClick={()=>void save({type:'plan'})}>Start pacing</button>:<><button className="button secondary small" disabled={saving} onClick={()=>void save({type:hud.paused?'resume-plan':'pause-plan'})}>{hud.paused?'Resume pace':'Pause pace'}</button><button className="button ghost small" disabled={saving} onClick={()=>void save({type:'plan'})}>Replan</button><button className="button ghost small" disabled={saving} onClick={()=>void save({type:'reset-plan'})}>End plan</button></>}
  </div>
  {!hud.active&&<small>Set estimates on quests, then start pacing when ready. Breaks and blocked tasks do not cost HP when paused or excluded.</small>}
 </section>
 <QuestDailyReviews key={day(now)} settings={settings} items={data.checklist} now={now} saving={saving} save={save}/>
 <details className="sq-focus">
  <summary><strong>Focus timer</strong><span>{clock(timer?left:duration*60000)} · {timer?(left===0?'Finished':timer.endsAt===null?'Paused':timer.kind==='break'?'Break':'Focus'):'Pomodoro'}</span></summary>
  <div className="sq-focus-body">
  <small>Finished focus sessions are recorded automatically while Hyper is open or when you return.</small><div className="sq-clock" role="timer" aria-label="Focus timer remaining" aria-live="off">{clock(timer?left:duration*60000)}</div>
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
 <nav className="sq-tabs" aria-label="Personal lists">{tabs.map(t=><button type="button" key={t.id} aria-pressed={tab===t.id} onClick={()=>{setTab(t.id);setGroup('all');setEdit('');}}>{t.label}</button>)}</nav>
 {tab==='quick'&&<section className="sq-day-plan" aria-label="Daily planning"><div className="sq-line"><strong>Daily plan</strong><small>{day(now)}</small></div><nav className="sq-tabs" aria-label="Quest date filter">{(['all','today','overdue','upcoming','completed'] as const).map(g=><button key={g} type="button" aria-pressed={group===g} onClick={()=>{setGroup(g);setEdit('');}}>{g==='all'?'All':g[0].toUpperCase()+g.slice(1)}{g==='all'?'':` · ${dueGroups[g]}`}</button>)}</nav>{canRoll&&<button className="button secondary small" disabled={saving} onClick={()=>void save({type:'rollover'})}>Move missed plans to today</button>}</section>}
 <form className="sq-add" onSubmit={async e=>{e.preventDefault();if(entry.trim()&&await add(entry))setEntry('');}}><input aria-label="Quick add item" placeholder={`Add to ${tabs.find(t=>t.id===tab)?.label.toLowerCase()}…`} value={entry} onChange={e=>setEntry(e.target.value)} maxLength={240}/><button type="submit" className="button primary small" disabled={saving||!entry.trim()}>+ Add</button></form>
 <div className="sq-presets">{settings.presets.filter(p=>p.list===tab).map((p,i)=><button key={i} type="button" disabled={saving} onClick={()=>preset(p)}>+ {p.title}{p.estimate?` · ${p.estimate}m`:''}</button>)}</div>
 <details className="sq-preset-config"><summary>Manage quick-add buttons</summary>
 <div className="sq-presets">{settings.presets.map((p,i)=>p.list===tab&&<button type="button" key={i} disabled={saving} aria-label={`Remove preset ${p.title}`} onClick={()=>void save({type:'presets',presets:settings.presets.filter((_,j)=>i!==j)})}>{p.title} ×</button>)}</div>
 <form className="sq-add" onSubmit={async e=>{e.preventDefault();if(presetTitle.trim()&&await save({type:'presets',presets:[...settings.presets,{title:presetTitle.trim(),list:tab,...(presetMinutes?{estimate:Number(presetMinutes)}:{})}]})){setPresetTitle('');setPresetMinutes('');}}}><input aria-label="Preset title" value={presetTitle} onChange={e=>setPresetTitle(e.target.value)} maxLength={240} placeholder="New preset"/><input className="sq-min" type="number" min={1} max={1440} aria-label="Preset minutes" value={presetMinutes} onChange={e=>setPresetMinutes(e.target.value)} placeholder="min"/><button className="button secondary small" disabled={saving||!presetTitle.trim()}>Save</button></form>
 {settings.presets.some(p=>p.list===tab)&&<button type="button" className="button ghost small" disabled={saving} onClick={()=>void save({type:'load-routine',list:tab})}>Load routine</button>}
 </details>
 <div className="sq-line"><strong>{tabs.find(t=>t.id===tab)?.label}</strong><small>{rows.filter(i=>i.done).length}/{rows.length} checked</small></div>
 {pastRows.length>0&&group!=='completed'&&<button className="button ghost small" onClick={()=>setShowPast(v=>!v)}>{showPast?'Hide earlier completed':`Show earlier completed (${pastRows.length})`}</button>}
 <ul className="sq-items">{rows.map(i=>{
  const list=rows.filter(j=>j.list===i.list), index=list.findIndex(j=>j.id===i.id), overdue=i.deadline&&Date.parse(i.deadline)<now&&!i.done, focused=taskFocusMinutes(settings,i.id);
  return <li key={i.id} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(drag&&drag!==i.id&&data.checklist.find(j=>j.id===drag)?.list===i.list)void save({type:'move',id:drag,beforeId:i.id,after:e.clientY>e.currentTarget.getBoundingClientRect().top+e.currentTarget.getBoundingClientRect().height/2});setDrag('');}}>
   <div className="sq-item"><span className="sq-grip" draggable={!saving} onDragStart={e=>{setDrag(i.id);e.dataTransfer.setData('text/plain',i.id);}} onDragEnd={()=>setDrag('')} aria-hidden="true">⠿</span>
    <label className={i.done?'sq-done':''}><input type="checkbox" checked={i.done} disabled={saving} onChange={()=>void save({type:'toggle',id:i.id})}/><span>{i.title}{i.quantity&&<small> × {i.quantity}</small>}</span></label>
    <button className="icon-button" disabled={saving||index===0} aria-label={`Move ${i.title} up`} onClick={()=>void save({type:'move',id:i.id,beforeId:list[index-1].id})}>↑</button><button className="icon-button" disabled={saving||index===list.length-1} aria-label={`Move ${i.title} down`} onClick={()=>void save({type:'move',id:i.id,beforeId:list[index+1].id,after:true})}>↓</button><button className="icon-button" aria-label={`Edit ${i.title}`} aria-expanded={edit===i.id} onClick={()=>setEdit(edit===i.id?'':i.id)}>⋯</button>
   </div>
   <div className="sq-meta">{priorityIds.includes(i.id)&&<small className="sq-review-priority-tag">Priority {priorityIds.indexOf(i.id)+1}</small>}{i.list!=='quick'&&tab==='quick'&&<small>{tabs.find(t=>t.id===i.list)?.label}</small>}{i.estimate&&<small>{i.estimate}m est.</small>}{focused>0&&<small>{focused}m focus</small>}{i.plannedFor&&<small className={questDayGroup(i,now)==='overdue'?'danger-text':''}>Plan: {i.plannedFor}</small>}{i.blocked&&<small>Blocked</small>}{i.repeat&&<small>{i.repeat==='daily'?'Repeats daily':'Repeats weekly'}</small>}{i.deadline&&<small className={overdue?'danger-text':''}>{overdue?'Overdue: ': 'Due: '}{new Date(i.deadline).toLocaleString('en-AU',{dateStyle:'short',timeStyle:'short'})}</small>}{!!i.subtasks?.length&&<small>{i.subtasks.filter(s=>s.done).length}/{i.subtasks.length} steps</small>}</div>
   {!i.done&&(i.list==='quick'||i.today)&&<div className="sq-row-actions">{i.plannedFor&&i.plannedFor!==day(now)&&<button className="button ghost small" disabled={saving} onClick={()=>void save({type:'schedule',id:i.id,when:'today'})}>Today</button>}<button className="button ghost small" disabled={saving} onClick={()=>void save({type:'schedule',id:i.id,when:'tomorrow'})}>Tomorrow</button>{!i.blocked&&<button className="button ghost small" aria-label={`Start focus for ${i.title}`} disabled={saving||!!timer} onClick={()=>void save({type:'start-timer',kind:'focus',minutes:i.estimate??25,taskId:i.id})}>Focus {i.estimate??25}m</button>}</div>}
   {edit===i.id&&<QuestEditor key={i.id} item={i} saving={saving} onSave={async patch=>{if(await save({type:'edit',id:i.id,patch}))setEdit('');}} onDelete={async()=>{if(window.confirm('Delete this quest?')&&await save({type:'remove',id:i.id}))setEdit('');}}/>}
  </li>;
 })}</ul>
 {!rows.length&&<p className="muted">Nothing here yet. Add an item or tap a preset.</p>}
 <details className="sq-focus">
  <summary><strong>Last 7 days</strong><span>{week.reduce((n,d)=>n+d.completed,0)} quests · {week.reduce((n,d)=>n+d.focusMinutes,0)}m focus</span></summary>
  <div className="sq-history"><p className="muted small-text">Counts from retained completed quests and recorded focus sessions; estimated effort is not actual elapsed time.</p>
  {week.map(d=><div className="sq-history-row" key={d.date}><strong>{d.date.slice(5)}</strong><span>{d.completed} done</span><span>{d.estimatedMinutes}m est.</span><span>{d.focusMinutes}m focus</span>{settings.gamify&&<span>{d.xp} XP</span>}</div>)}
  {settings.gamify&&<><div className="sq-line"><strong>Weekly milestones</strong><small>Based on retained records</small></div><div className="sq-presets">{[['First quest',week.some(d=>d.completed>0)],['5 quests',week.reduce((n,d)=>n+d.completed,0)>=5],['Focus hour',week.reduce((n,d)=>n+d.focusMinutes,0)>=60],['3 active days',week.filter(d=>d.completed>0||d.sessions>0).length>=3]].map(([name,earned])=><span className={earned?'':'muted'} key={String(name)}>{earned?'★':'☆'} {name}</span>)}</div><p className="muted small-text">XP: 10 per completed daily quest, 5 per recorded focus session.</p></>}</div>
 </details>
 </div></dialog></>;
}
function QuestEditor({item,saving,onSave,onDelete}:{item:ChecklistItem;saving:boolean;onSave:(patch:Partial<{[K in keyof ChecklistItem]:ChecklistItem[K]|null}>)=>Promise<void>;onDelete:()=>Promise<void>}) {
 const [title,setTitle]=useState(item.title),[list,setList]=useState(item.list),[estimate,setEstimate]=useState(String(item.estimate??'')),[deadline,setDeadline]=useState(localInput(item.deadline)),[plannedFor,setPlannedFor]=useState(item.plannedFor??''),[notes,setNotes]=useState(item.notes??''),[blocked,setBlocked]=useState(!!item.blocked),[today,setToday]=useState(!!item.today),[quantity,setQuantity]=useState(item.quantity??''),[priority,setPriority]=useState(item.priority??'medium'),[subtasks,setSubtasks]=useState(item.subtasks??[]),[step,setStep]=useState(''),[repeat,setRepeat]=useState<'none'|'daily'|'weekly'>(item.repeat??'none');
 return <form className="sq-editor" onSubmit={e=>{e.preventDefault();void onSave({title:title.trim(),list,estimate:estimate?Number(estimate):null,deadline:deadline?new Date(deadline).toISOString():null,plannedFor:plannedFor||null,notes,blocked,today,quantity,priority,subtasks,repeat:repeat==='none'?null:repeat});}}>
 <label>Title<input required maxLength={240} value={title} onChange={e=>setTitle(e.target.value)}/></label>
 <div className="sq-grid"><label>List<select value={list} onChange={e=>setList(e.target.value as QuestList)}>{tabs.map(t=><option key={t.id} value={t.id}>{t.label}</option>)}</select></label><label>Estimate (minutes)<input type="number" min={1} max={1440} value={estimate} onChange={e=>setEstimate(e.target.value)}/></label></div>
 <div className="sq-grid"><label>Plan date<input type="date" value={plannedFor} onChange={e=>setPlannedFor(e.target.value)}/></label><label>Deadline<input type="datetime-local" value={deadline} onChange={e=>setDeadline(e.target.value)}/></label></div><label>Repeat after completion<select value={repeat} onChange={e=>setRepeat(e.target.value as typeof repeat)}><option value="none">Never</option><option value="daily">Next Sydney day</option><option value="weekly">In 7 days</option></select></label>
 {repeat!=='none'&&<small>Creates one fresh quest when due. Steps reset; deadline and blocked state do not carry over. Missed days do not stack up.</small>}
 <div className="sq-grid"><label>Priority<select value={priority} onChange={e=>setPriority(e.target.value as typeof priority)}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label><label>Quantity<input value={quantity} onChange={e=>setQuantity(e.target.value)} maxLength={2000}/></label></div>
 <label>Notes / materials / blocker details<textarea value={notes} maxLength={2000} onChange={e=>setNotes(e.target.value)} rows={2}/></label>
 <div className="sq-actions"><label className="sq-inline"><input type="checkbox" checked={blocked} onChange={e=>setBlocked(e.target.checked)}/> Blocked</label><label className="sq-inline"><input type="checkbox" checked={today} onChange={e=>setToday(e.target.checked)}/> Include in daily quests</label></div>
 <strong>Steps</strong>{subtasks.map(s=><div className="sq-line" key={s.id}><label className="sq-inline"><input type="checkbox" checked={s.done} onChange={e=>setSubtasks(prev=>prev.map(x=>x.id===s.id?{...x,done:e.target.checked}:x))}/>{s.title}</label><button type="button" className="icon-button" aria-label={`Remove step ${s.title}`} onClick={()=>setSubtasks(p=>p.filter(x=>x.id!==s.id))}>×</button></div>)}
 <div className="sq-add"><input aria-label="New step" value={step} maxLength={240} onChange={e=>setStep(e.target.value)}/><button type="button" className="button secondary small" disabled={!step.trim()||subtasks.length>=100} onClick={()=>{setSubtasks(p=>[...p,{id:crypto.randomUUID(),title:step.trim(),done:false}]);setStep('');}}>+ Step</button></div>
 <div className="sq-actions"><button className="button primary small" disabled={saving||!title.trim()}>Save changes</button><button type="button" className="button ghost small danger-text" disabled={saving} onClick={()=>void onDelete()}>Delete</button></div>
 </form>;
}
