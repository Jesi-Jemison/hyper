/** Personal checklist actions run inside Hyper's existing revision-checked workspace. */
export const LISTS = ['quick','mistress','blockers','buy','groceries','irl','inbox'];
export const defaults = () => ({
 id:'side-quests', gamify:true, timer:null, plan:null, history:[], reviews:[],
 presets:[['Laundry',15],['Dishes',10],['Clean desk',10],['Emails',15],['Backups',20],['Guitar practice',25],['Water plants',10]].map(([title,estimate])=>({title,list:'quick',estimate})).concat(['Milk','Eggs','Bread','Coffee'].map(title=>({title,list:'groceries'})))
});
const assert = (condition, message) => { if(!condition) throw new Error(message); };
const minutes = n => Number.isInteger(n)&&n>=1&&n<=1440;
const date = d => typeof d==='string'&&Number.isFinite(Date.parse(d));
const dayKey = v => new Intl.DateTimeFormat('en-CA',{timeZone:'Australia/Sydney',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(v));
export const questDay = dayKey;
const calendarDay = d => typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&new Date(d+'T12:00:00Z').toJSON()?.slice(0,10)===d;
const shiftDay = (day,days) => new Date(Date.parse(day+'T12:00:00Z')+days*86400000).toISOString().slice(0,10);
export function repeatDue(item,now=Date.now()) {
 return !!(item.done&&item.completedAt&&['daily','weekly'].includes(item.repeat)&&dayKey(now)>=shiftDay(dayKey(item.completedAt),item.repeat==='daily'?1:7));
}
export function pendingQuestMaintenance(settings,items,now=Date.now()) {
 const timer=settings.timer;
 const expired=timer&&timer.endsAt!==null&&remainingMs(timer,now)===0?timer.id:null;
 return {timerId:expired,repeatIds:items.filter(i=>repeatDue(i,now)).map(i=>i.id)};
}
const title = t => typeof t==='string'&&t.trim().length>0&&t.length<=240;
export function validateQuestItem(i) {
 assert(i.estimate==null||minutes(i.estimate),'Invalid estimate.');
 assert(i.deadline==null||date(i.deadline),'Invalid deadline.');
 assert(i.plannedFor==null||calendarDay(i.plannedFor),'Invalid planned date.');
 assert(i.completedAt==null||date(i.completedAt),'Invalid completion date.');
 assert(i.repeat==null||['daily','weekly'].includes(i.repeat),'Invalid quest repetition.');
 for(const k of ['blocked','today']) assert(i[k]==null||typeof i[k]==='boolean','Invalid quest flag.');
 for(const k of ['notes','quantity']) assert(i[k]==null||(typeof i[k]==='string'&&i[k].length<=2000),'Invalid quest detail.');
 assert(i.priority==null||['low','medium','high'].includes(i.priority),'Invalid quest priority.');
 if(i.subtasks!=null) assert(Array.isArray(i.subtasks)&&i.subtasks.length<=100&&i.subtasks.every(s=>s&&typeof s.id==='string'&&title(s.title)&&typeof s.done==='boolean')&&new Set(i.subtasks.map(s=>s.id)).size===i.subtasks.length,'Invalid subtasks.');
}
const validIds = (ids,max) => Array.isArray(ids)&&ids.length<=max&&ids.every(id=>typeof id==='string'&&id.length>0&&id.length<=512)&&new Set(ids).size===ids.length;
const count = n => Number.isSafeInteger(n)&&n>=0;
const reviewNote = value => typeof value==='string'&&value.length<=1000;
const reviewStamp = (stamp,day) => date(stamp)&&dayKey(stamp)===day;
function validateReviews(reviews) {
 assert(Array.isArray(reviews)&&reviews.length<=3660,'Invalid daily reviews.');
 const dates=new Set();
 for(const r of reviews) {
  assert(r&&calendarDay(r.date)&&!dates.has(r.date)&&(r.morning||r.evening),'Invalid or duplicate daily review.');
  dates.add(r.date);
  const m=r.morning,e=r.evening;
  if(m)assert(Number.isSafeInteger(m.revision)&&m.revision>0&&reviewStamp(m.savedAt,r.date)&&validIds(m.priorityIds,3)&&(m.capacityMinutes===null||minutes(m.capacityMinutes))&&count(m.estimatedMinutes)&&m.estimatedMinutes<=4320&&count(m.unknownEstimates)&&m.unknownEstimates<=m.priorityIds.length&&reviewNote(m.intention),'Invalid morning review.');
  if(e)assert(reviewStamp(e.savedAt,r.date)&&validIds(e.rolledIds,1000)&&reviewNote(e.reflection)&&['completed','estimatedMinutes','focusMinutes','sessions','unfinished','blocked','prioritiesDone'].every(k=>count(e[k]))&&e.blocked<=e.unfinished&&e.prioritiesDone<=(m?.priorityIds.length??0)&&e.rolledIds.length<=e.unfinished&&(!m||Date.parse(e.savedAt)>=Date.parse(m.savedAt)),'Invalid evening review.');
 }
}
export function validateQuestSettings(s) {
 assert(s.id==='side-quests'&&typeof s.gamify==='boolean','Invalid quest settings.');
 assert(Array.isArray(s.presets)&&s.presets.length<=100&&s.presets.every(p=>p&&title(p.title)&&LISTS.includes(p.list)&&(p.estimate==null||minutes(p.estimate))),'Invalid presets.');
 if(s.reviews!==undefined)validateReviews(s.reviews);
 const t=s.timer;
 if(t!==null) assert(t&&typeof t.id==='string'&&['focus','break'].includes(t.kind)&&minutes(t.duration)&&Number.isFinite(t.remaining)&&t.remaining>=0&&t.remaining<=t.duration*60000&&(t.endsAt===null||Number.isFinite(t.endsAt))&&(t.taskId==null||typeof t.taskId==='string'),'Invalid focus timer.');
 const p=s.plan;
 if(p!==null) assert(p&&Number.isFinite(p.start)&&Number.isFinite(p.pausedMs)&&p.pausedMs>=0&&(p.pausedAt===null||Number.isFinite(p.pausedAt))&&Array.isArray(p.items)&&p.items.every(i=>i&&typeof i.id==='string'&&minutes(i.minutes)),'Invalid pacing plan.');
 assert(Array.isArray(s.history)&&s.history.length<=5000&&s.history.every(h=>h&&typeof h.id==='string'&&minutes(h.minutes)&&date(h.completedAt)&&(h.taskId==null||typeof h.taskId==='string')),'Invalid focus history.');
}
export const remainingMs = (timer,now=Date.now()) => timer ? Math.max(0,timer.endsAt===null?timer.remaining:Math.min(timer.remaining,timer.endsAt-now)) : 0;
const dailyQuest = i => i.list==='quick'||i.today===true;
export const todaysQuest = (i,now=Date.now()) => dailyQuest(i)&&(!i.plannedFor||i.plannedFor<=dayKey(now));
export function questDayGroup(i,now=Date.now()){
 if(i.done)return 'completed';
 const today=dayKey(now);
 if((i.deadline&&Date.parse(i.deadline)<now)||(i.plannedFor&&i.plannedFor<today))return 'overdue';
 if(i.plannedFor&&i.plannedFor>today)return 'upcoming';
 return 'today';
}
export const dailyReviewFor = (settings,now=Date.now()) => (settings.reviews??[]).find(r=>r.date===dayKey(now));
export const reviewCandidates = (items,now=Date.now()) => items.filter(i=>todaysQuest(i,now)&&!i.done);
export function reviewSummary(settings,items,now=Date.now()) {
 const current=questHistory(settings,items,now,1)[0];
 const unfinished=reviewCandidates(items,now);
 const priorities=dailyReviewFor(settings,now)?.morning?.priorityIds??[];
 const prioritiesDone=items.filter(i=>priorities.includes(i.id)&&i.done&&i.completedAt&&dayKey(i.completedAt)===dayKey(now)).length;
 return {completed:current.completed,estimatedMinutes:current.estimatedMinutes,focusMinutes:current.focusMinutes,sessions:current.sessions,unfinished:unfinished.length,blocked:unfinished.filter(i=>i.blocked).length,prioritiesDone};
}
export function taskFocusMinutes(settings,id){return settings.history.filter(h=>h.taskId===id).reduce((total,h)=>total+h.minutes,0);}
export function pace(settings,items,now=Date.now()) {
 const p=settings.plan;
 const byId=new Map(items.map(i=>[i.id,i]));
 const relevant=(p?.items??[]).filter(i=>byId.has(i.id)&&!byId.get(i.id).blocked&&todaysQuest(byId.get(i.id),now));
 const planned=relevant.reduce((sum,i)=>sum+i.minutes,0);
 const completed=relevant.filter(i=>byId.get(i.id).done).reduce((sum,i)=>sum+i.minutes,0);
 const elapsed=p?Math.max(0,((p.pausedAt??now)-p.start-p.pausedMs)/60000):0;
 const expected=Math.min(planned,elapsed);
 const lag=Math.max(0,expected-completed);
 const hp=planned?Math.max(0,Math.min(100,Math.round(100-100*lag/planned))):100;
 return {planned,completed,elapsed,expected,lag,hp,paused:p?.pausedAt!=null,active:!!p};
}
function finishTimer(settings,t,completedAt) {
 if(t.kind==='focus'&&!settings.history.some(h=>h.id===t.id))settings.history.push({id:t.id,taskId:t.taskId,minutes:t.duration,completedAt});
 settings.timer=null;
}
export function applyQuestAction(data,a,now=Date.now()) {
 const settings=structuredClone(data.quest_settings[0]??defaults());
 const item=data.checklist.find(i=>i.id===a.id);
 const stamp=new Date(now).toISOString();
 switch(a.type) {
 case 'add': {
  const {title:raw,list,estimate}=a;
  data.checklist.push({id:crypto.randomUUID(),title:raw.trim(),list,done:false,...(estimate?{estimate}:{})}); break;
 }
 case 'edit': {
  assert(item,'Quest not found.');
  const allowed=['title','list','estimate','deadline','notes','blocked','today','quantity','priority','subtasks','repeat','plannedFor'];
  for(const [key,value] of Object.entries(a.patch)) {assert(allowed.includes(key),'Unsupported quest field.'); if(value===null)delete item[key];else item[key]=value;}
  break;
 }
 case 'schedule': {
  assert(item&&!item.done,'Choose an unfinished quest.');
  assert(a.when==='today'||a.when==='tomorrow','Choose today or tomorrow.');
  item.plannedFor=shiftDay(dayKey(now),a.when==='tomorrow'?1:0);
  break;
 }
 case 'rollover': {
  const today=dayKey(now);
  // Only planned dates roll forward; genuine deadlines never change.
  for(const i of data.checklist)if(dailyQuest(i)&&!i.done&&i.plannedFor&&i.plannedFor<today)i.plannedFor=today;
  break;
 }
 case 'load-routine': {
  assert(LISTS.includes(a.list),'Invalid routine list.');
  const today=dayKey(now);
  for(const p of settings.presets.filter(p=>p.list===a.list)){
   const exists=data.checklist.some(i=>i.list===p.list&&i.title.trim().toLowerCase()===p.title.trim().toLowerCase()&&(!i.done||i.plannedFor===today||(i.completedAt&&dayKey(i.completedAt)===today)));
   if(!exists)data.checklist.push({id:crypto.randomUUID(),title:p.title.trim(),list:p.list,done:false,plannedFor:today,...(p.estimate?{estimate:p.estimate}:{})});
  }
  break;
 }
 case 'morning-review': {
  const today=dayKey(now), existing=dailyReviewFor(settings,now);
  assert(existing||(settings.reviews??[]).length<3660,'Daily review history is full; export your workspace before continuing.');
  assert(a.date===today,'The Sydney date changed. Reopen today’s review.');
  assert(!existing?.evening,'Today’s review is already closed.');
  assert(a.expectedRevision===(existing?.morning?.revision??0),'Morning plan changed. Reload before saving.');
  assert(validIds(a.priorityIds,3),'Choose up to three different priorities.');
  assert(a.capacityMinutes===null||minutes(a.capacityMinutes),'Choose a capacity of 1–1440 minutes or leave it blank.');
  assert(reviewNote(a.intention),'Keep the intention to 1000 characters.');
  const candidates=data.checklist.filter(i=>dailyQuest(i)&&((todaysQuest(i,now)&&!i.done&&!i.blocked)||(existing?.morning?.priorityIds.includes(i.id)&&i.done&&i.completedAt&&dayKey(i.completedAt)===today)));
  const selected=a.priorityIds.map(id=>candidates.find(i=>i.id===id));
  assert(selected.every(Boolean),'A priority is no longer available today. Reload and review the selection.');
  const morning={revision:a.expectedRevision+1,savedAt:stamp,priorityIds:[...a.priorityIds],capacityMinutes:a.capacityMinutes,estimatedMinutes:selected.reduce((n,i)=>n+(i.estimate??0),0),unknownEstimates:selected.filter(i=>!i.estimate).length,intention:a.intention.trim()};
  settings.reviews=[...(settings.reviews??[]).filter(r=>r.date!==today),{date:today,morning}];
  break;
 }
 case 'evening-review': {
  const today=dayKey(now),existing=dailyReviewFor(settings,now);
  assert(existing||(settings.reviews??[]).length<3660,'Daily review history is full; export your workspace before continuing.');
  assert(a.date===today,'The Sydney date changed. Reopen today’s review.');
  assert(!existing?.evening,'Today’s review is already closed.');
  assert(a.expectedMorningRevision===(existing?.morning?.revision??0),'Morning plan changed. Reload before closing today.');
  assert(validIds(a.rolloverIds,1000)&&reviewNote(a.reflection),'Invalid carry-forward selection or reflection.');
  const candidates=reviewCandidates(data.checklist,now);
  assert(a.rolloverIds.every(id=>candidates.some(i=>i.id===id)),'A selected quest is no longer available today. Reload and review your choices.');
  // Finish any already elapsed timer using its actual end instant; leave active/paused timers intact.
  const pending=pendingQuestMaintenance(settings,data.checklist,now);
  if(pending.timerId&&settings.timer)finishTimer(settings,settings.timer,new Date(settings.timer.endsAt).toISOString());
  const evening={...reviewSummary(settings,data.checklist,now),savedAt:stamp,rolledIds:[...a.rolloverIds],reflection:a.reflection.trim()};
  const tomorrow=shiftDay(today,1);
  for(const i of candidates)if(a.rolloverIds.includes(i.id))i.plannedFor=tomorrow;
  settings.plan=null;
  settings.reviews=[...(settings.reviews??[]).filter(r=>r.date!==today),{date:today,...(existing?.morning?{morning:existing.morning}:{}),evening}];
  break;
 }
 case 'remove': assert(item,'Quest not found.');data.checklist=data.checklist.filter(i=>i.id!==a.id);break;
 case 'move': {
  assert(item,'Quest not found.');
  const target=data.checklist.find(i=>i.id===a.beforeId);
  assert(target&&target.list===item.list,'Invalid drop target.');
  if(target.id===item.id)break;
  data.checklist=data.checklist.filter(i=>i.id!==item.id);
  data.checklist.splice(data.checklist.indexOf(target)+(a.after?1:0),0,item);break;
 }
 case 'presets': settings.presets=a.presets;break;
 case 'gamify': settings.gamify=a.enabled;break;
 case 'plan': {
  const items=data.checklist.filter(i=>todaysQuest(i,now)&&!i.done&&!i.blocked&&i.estimate).map(i=>({id:i.id,minutes:i.estimate}));
  assert(items.length,'Add an estimated duration to at least one active quest first.');
  settings.plan={start:now,pausedAt:null,pausedMs:0,items};break;
 }
 case 'pause-plan': if(settings.plan&&settings.plan.pausedAt===null)settings.plan.pausedAt=now;break;
 case 'resume-plan': if(settings.plan&&settings.plan.pausedAt!==null){settings.plan.pausedMs+=Math.max(0,now-settings.plan.pausedAt);settings.plan.pausedAt=null;}break;
 case 'reset-plan': settings.plan=null;break;
 case 'start-timer': {
  assert(minutes(a.minutes),'Choose a duration from 1 to 1440 minutes.');
  assert(!settings.timer,'Reset or finish the current timer first.');
  if(a.taskId)assert(data.checklist.some(i=>i.id===a.taskId&&!i.done),'Choose an active quest.');
  settings.timer={id:crypto.randomUUID(),kind:a.kind,duration:a.minutes,remaining:a.minutes*60000,endsAt:now+a.minutes*60000,...(a.taskId?{taskId:a.taskId}:{})};
  if(a.kind==='break'&&settings.plan&&settings.plan.pausedAt===null)settings.plan.pausedAt=now;
  break;
 }
 case 'pause-timer': if(settings.timer?.id===a.id){settings.timer.remaining=remainingMs(settings.timer,now);settings.timer.endsAt=null;}break;
 case 'resume-timer': if(settings.timer?.id===a.id&&settings.timer.endsAt===null)settings.timer.endsAt=now+settings.timer.remaining;break;
 case 'reset-timer': if(settings.timer?.id===a.id)settings.timer=null;break;
 case 'maintain': {
  // Only act on the current workspace; retries and stale views cannot duplicate a repeat or a session.
  const pending=pendingQuestMaintenance(settings,data.checklist,now);
  const timer=settings.timer;
  if(timer&&pending.timerId&&pending.timerId===a.timerId) finishTimer(settings,timer,new Date(timer.endsAt).toISOString());
  for(const id of pending.repeatIds.filter(id=>a.repeatIds.includes(id))) {
   const previous=data.checklist.find(i=>i.id===id);
   const template={...previous};
   for(const key of ['id','completedAt','deadline','updated_at'])delete template[key];
   if(template.plannedFor)template.plannedFor=dayKey(now);
   delete previous.repeat;
   data.checklist.push({...template,id:crypto.randomUUID(),done:false,blocked:false,...(template.subtasks?{subtasks:template.subtasks.map(s=>({...s,done:false}))}:{})});
  }
  break;
 }
 case 'finish-timer': {
  const t=settings.timer;
  if(!t||t.id!==a.id)break;
  assert(remainingMs(t,now)===0,'Timer has not finished.');
  finishTimer(settings,t,t.endsAt===null?stamp:new Date(t.endsAt).toISOString());break;
 }
 default: throw new Error('Unknown quest action.');
 }
 data.quest_settings=[settings];return data;
}

// Derived from retained completion dates and recorded sessions. No fabricated
// historical records or double-counting from repeated saves.
export function questHistory(settings,items,now=Date.now(),days=7){
 const dateKey=dayKey;
 const anchor=Date.parse(dateKey(now)+'T12:00:00Z');
 return Array.from({length:days},(_,index)=>{
  const date=new Date(anchor-(days-index-1)*86400000).toISOString().slice(0,10);
  const completed=items.filter(i=>i.done&&i.completedAt&&dateKey(i.completedAt)===date&&dailyQuest(i));
  const focus=settings.history.filter(h=>dateKey(h.completedAt)===date);
  return {date,completed:completed.length,estimatedMinutes:completed.reduce((n,i)=>n+(i.estimate??0),0),focusMinutes:focus.reduce((n,h)=>n+h.minutes,0),sessions:focus.length,xp:completed.length*10+focus.length*5};
 });
}
