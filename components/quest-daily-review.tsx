'use client';
import {useState} from 'react';
import type {ChecklistItem,QuestDailyReview,QuestSettings,QuestMorningReview,QuestReviewSummary} from '@/lib/models';
import {dailyReviewFor,questDay,reviewCandidates,reviewSummary,type QuestAction} from '@/lib/side-quests.mjs';

type Save = (action:QuestAction)=>Promise<boolean>;
function Stats({summary,priorityCount}:{summary:QuestReviewSummary;priorityCount:number}) {
 return <dl className="sq-review-stats">
  <div><dt>Quests done</dt><dd>{summary.completed}</dd></div>
  <div><dt>Focus recorded</dt><dd>{summary.focusMinutes}m</dd></div>
  <div><dt>Priorities done</dt><dd>{priorityCount?summary.prioritiesDone+'/'+priorityCount:'—'}</dd></div>
  <div><dt>Unfinished</dt><dd>{summary.unfinished}</dd></div>
 </dl>;
}
function PriorityList({ids,items}:{ids:string[];items:ChecklistItem[]}) {
 return ids.length?<ol className="sq-review-priorities">{ids.map(id=><li key={id}>{items.find(i=>i.id===id)?.title??'Removed quest'}</li>)}</ol>:<small>No priorities chosen.</small>;
}
function MorningForm({date,items,now,morning,saving,save,onCancel}:{date:string;items:ChecklistItem[];now:number;morning?:QuestMorningReview;saving:boolean;save:Save;onCancel:()=>void}) {
 const [ids,setIds]=useState(morning?.priorityIds??[]),[capacity,setCapacity]=useState(String(morning?.capacityMinutes??'')),[intention,setIntention]=useState(morning?.intention??''),[failed,setFailed]=useState(false);
 const candidates=reviewCandidates(items,now).filter(i=>!i.blocked);
 const retained=items.filter(i=>morning?.priorityIds.includes(i.id)&&i.done&&i.completedAt&&questDay(i.completedAt)===date&&(i.list==='quick'||i.today));
 const choices=[...candidates,...retained];
 const estimate=choices.filter(i=>ids.includes(i.id)).reduce((n,i)=>n+(i.estimate??0),0);
 const unknown=choices.filter(i=>ids.includes(i.id)&&!i.estimate).length;
 const stale=ids.filter(id=>!choices.some(i=>i.id===id));
 const toggle=(id:string)=>setIds(prev=>prev.includes(id)?prev.filter(x=>x!==id):prev.length<3?[...prev,id]:prev);
 return <form className="sq-review-form" onSubmit={async e=>{e.preventDefault();setFailed(false);if(await save({type:'morning-review',date,expectedRevision:morning?.revision??0,priorityIds:ids,capacityMinutes:capacity?Number(capacity):null,intention}))onCancel();else setFailed(true);}}>
  <fieldset><legend>Pick up to 3 priorities</legend><small>{ids.length}/3 selected · {estimate}m estimated{unknown?(' · '+unknown+' without estimates'):''}</small>
   <div className="sq-review-choices">{choices.map(i=><label key={i.id} className="sq-review-choice"><input type="checkbox" aria-label={'Priority: '+i.title} checked={ids.includes(i.id)} disabled={saving||(!ids.includes(i.id)&&ids.length===3)} onChange={()=>toggle(i.id)}/><span>{i.title}{i.done?' (done)':''}</span><small>{i.estimate?i.estimate+'m':'No estimate'}</small></label>)}
   {!choices.length&&<small>No available quests. You can still save a light day.</small>}
   {stale.map(id=><label key={id} className="sq-review-choice"><input type="checkbox" checked onChange={()=>toggle(id)} disabled={saving}/><span>{items.find(i=>i.id===id)?.title??'Removed quest'} (no longer available; deselect)</span></label>)}</div>
  </fieldset>
  <label>Available focus time (minutes, optional)<input type="number" min={1} max={1440} value={capacity} onChange={e=>setCapacity(e.target.value)} placeholder="e.g. 90"/></label>
  {capacity&&estimate>Number(capacity)&&<small role="status">Estimated priorities exceed your chosen focus time. You can adjust either, or save as is.</small>}
  <label>Today’s intention (optional)<textarea maxLength={1000} rows={2} value={intention} onChange={e=>setIntention(e.target.value)} placeholder="What matters today?"/></label>
  <div className="sq-actions"><button type="submit" className="button primary small" disabled={saving||!!stale.length}>Save morning plan</button>{morning&&<button type="button" className="button ghost small" disabled={saving} onClick={onCancel}>Cancel</button>}</div>
  {failed&&<small role="alert">Plan not saved. Review the error above and retry or reload.</small>}
 </form>;
}
function EveningForm({date,items,now,morning,saving,save,summary}:{date:string;items:ChecklistItem[];now:number;morning?:QuestMorningReview;saving:boolean;save:Save;summary:QuestReviewSummary}) {
 const [ids,setIds]=useState<string[]>([]),[reflection,setReflection]=useState(''),[failed,setFailed]=useState(false);
 const candidates=reviewCandidates(items,now);
 const stale=ids.some(id=>!candidates.some(i=>i.id===id));
 return <form className="sq-review-form" onSubmit={async e=>{e.preventDefault();setFailed(false);if(!await save({type:'evening-review',date,expectedMorningRevision:morning?.revision??0,rolloverIds:ids,reflection}))setFailed(true);}}>
  <Stats summary={summary} priorityCount={morning?.priorityIds.length??0}/>
  <small>{summary.estimatedMinutes}m estimated for completed quests · {summary.sessions} recorded focus sessions{summary.blocked?' · '+summary.blocked+' blocked':''}</small>
  <fieldset><legend>Carry to tomorrow (optional)</legend><small>Only selected quests move. Existing deadlines stay the same.</small>
   <div className="sq-review-choices">{candidates.map(i=><label key={i.id} className="sq-review-choice"><input type="checkbox" aria-label={'Carry forward: '+i.title} checked={ids.includes(i.id)} disabled={saving} onChange={()=>setIds(prev=>prev.includes(i.id)?prev.filter(id=>id!==i.id):[...prev,i.id])}/><span>{i.title}{i.blocked?' (blocked)':''}</span></label>)}{!candidates.length&&<small>Nothing unfinished for today.</small>}</div>
   {stale&&<button className="button ghost small" type="button" disabled={saving} onClick={()=>setIds(prev=>prev.filter(id=>candidates.some(i=>i.id===id)))}>Clear unavailable choices</button>}
  </fieldset>
  <label>Reflection (optional)<textarea rows={2} maxLength={1000} value={reflection} onChange={e=>setReflection(e.target.value)} placeholder="What worked? What would help tomorrow?"/></label>
  <small>Closing saves a snapshot and ends daily pacing. Other quests and running or paused focus timers are not stopped or changed.</small>
  <button type="submit" className="button primary small" disabled={saving||stale||ids.length>1000}>Close day{ids.length?' & carry '+ids.length+' forward':''}</button>
  {failed&&<small role="alert">Day not closed. Review the error above and retry or reload.</small>}
 </form>;
}
function SavedEvening({review}:{review:QuestDailyReview}) {
 const e=review.evening!;
 return <div className="sq-review-form"><Stats summary={e} priorityCount={review.morning?.priorityIds.length??0}/><small>Saved snapshot · {e.estimatedMinutes}m estimated done · {e.rolledIds.length} moved to tomorrow.</small>{e.reflection&&<p className="sq-review-note">{e.reflection}</p>}</div>;
}
export function QuestDailyReviews({settings,items,now,saving,save}:{settings:QuestSettings;items:ChecklistItem[];now:number;saving:boolean;save:Save}) {
 const date=questDay(now),review=dailyReviewFor(settings,now),morning=review?.morning,evening=review?.evening;
 const [editing,setEditing]=useState(false);
 const history=(settings.reviews??[]).filter(r=>r.date!==date).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,7);
 return <section className="sq-daily-review" aria-label="Daily reviews">
  <div className="sq-line"><strong>Daily reviews</strong><small>{date} · Sydney</small></div>
  <details className="sq-review-panel">
   <summary><strong>Morning plan</strong><span>{morning?'Saved':evening?'Not recorded':'Not started'}</span></summary>
   {morning&&(!editing||evening)?<div className="sq-review-form"><PriorityList ids={morning.priorityIds} items={items}/><small>{morning.estimatedMinutes}m estimated{morning.unknownEstimates?' · '+morning.unknownEstimates+' without estimates':''}{morning.capacityMinutes?' · '+morning.capacityMinutes+'m available':''}</small>{morning.intention&&<p className="sq-review-note">{morning.intention}</p>}{!evening&&<button type="button" className="button secondary small" disabled={saving} onClick={()=>setEditing(true)}>Edit morning plan</button>}</div>:!evening?<MorningForm key={date+':'+(morning?.revision??0)} date={date} items={items} now={now} morning={morning} saving={saving} save={save} onCancel={()=>setEditing(false)}/>:<p className="muted small-text">No morning plan recorded. It’s fine to begin again tomorrow.</p>}
  </details>
  <details className="sq-review-panel"><summary><strong>End-of-day review</strong><span>{evening?'Closed':'Open'}</span></summary>
   {evening?<SavedEvening review={review!}/>:<EveningForm key={date+':'+(morning?.revision??0)} date={date} items={items} now={now} morning={morning} saving={saving} save={save} summary={reviewSummary(settings,items,now)}/>}
  </details>
  {history.length>0&&<details className="sq-review-panel"><summary><strong>Recent reviews</strong><span>{history.length} days</span></summary><div className="sq-review-history">{history.map(r=><details key={r.date}><summary>{r.date} · {r.evening?'Closed':'Morning only'}</summary>{r.morning&&<div className="sq-review-form"><PriorityList ids={r.morning.priorityIds} items={items}/>{r.morning.intention&&<p className="sq-review-note">{r.morning.intention}</p>}</div>}{r.evening&&<SavedEvening review={r}/>}</details>)}</div></details>}
 </section>;
}
