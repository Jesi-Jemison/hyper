'use client';
import {MasterAvatar} from './master-avatar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ProjectCarousel, ProjectFolders } from './project-browse';
import { BulletTasks } from './bullet-tasks';
import { SideQuests } from './side-quests';
import { Checklist } from './checklist';
import { IntegrationRegister } from './integration-register';
import { ProjectFiles, ProjectMark, readProjectIcons } from './project-files';
import { AlertCircle, ArrowRight, CalendarDays, Check, CheckCircle2, Clipboard, Download, ExternalLink, GitBranch, ListTodo, Menu, MoreHorizontal, Plus, RefreshCw, Search, Sparkles, Trash2, X, Eye, EyeOff } from 'lucide-react';
import {readDeviceWorkspace, readWorkspace, readWorkspaceState, upsertRecord, deleteRecord, mergeWorkspace, moveTask, importCandidateRows} from '@/lib/local-store';
import {createWorkspaceAccount, signInToWorkspace, signOutOfWorkspace, requestWorkspacePasswordReset, resetWorkspacePassword} from '@/lib/workspace-account';
import { recoveryAccessToken, validateRecoveryPasswords } from '@/lib/password-recovery.mjs';
import {parseBackup, makeBackup, previewBackupMerge, isAccessibilityLab} from '@/lib/local-core.mjs';
import type { DataState, Project, Task, ID, TaskStatus } from '@/lib/models';
import { emptyData, nice, TASK_STATUSES, PRIORITIES, localDate, isSafeLink } from '@/lib/models';
import { todayInZone, isOverdue, dailyPriorities, wouldCreateCycle, makeResumePack, parseCsv, previewCandidates, exportProjectsCsv, shiftCalendarDate } from '@/lib/logic.mjs';

type View = 'home'|'projects'|'project'|'board'|'timeline'|'roadmap'|'attention'|'log'|'settings'|'mistress'|'integrations';
type ScheduleItem = 'task'|'feature'|'milestone'|'release';
type ModalType = 'project'|'task'|'note'|'feature'|'blocker'|'waiting'|'session'|'decision'|'milestone'|'release'|'dependency'|null;
type FormField = {key:string;label:string;type?:'text'|'textarea'|'select'|'multiselect'|'date'|'checkbox'|'url';required?:boolean;options?:{value:string;label:string}[];hint?:string};
const projectViews = [
 {value:'grid',label:'Grid'},
 {value:'list',label:'List'},
 {value:'folders',label:'Folder stack'},
 {value:'carousel',label:'Carousel'},
] as const;
type ProjectDisplay = typeof projectViews[number]['value'];

const nav = [
 {href:'/',name:'Command Centre',view:'home'},
 {href:'/projects',name:'Projects',view:'projects'},
 {href:'/board',name:'Kanban Board',view:'board'},
 {href:'/timeline',name:'Timeline / Gantt',view:'timeline'},
 {href:'/roadmap',name:'Feature Roadmap',view:'roadmap'},
 {href:'/attention',name:'Needs Attention',view:'attention'},
 {href:'/log',name:'Build Log',view:'log'},
 {href:'/mistress',name:'Mistress',view:'mistress'},
 {href:'/integrations',name:'Integrations',view:'integrations'},
 {href:'/settings',name:'Settings',view:'settings'},
] as const;
type Artwork = typeof nav[number]['view'] | 'mark' | 'actions' | 'overdue' | 'console';

function NeonIcon({name, size, className}: {name:Artwork; size:number; className?:string}) {
 return <Image src={`/hyper/${name}.webp`} alt="" width={size} height={size} className={className} unoptimized/>;
}

const tableMap: Record<Exclude<ModalType,null>,string> = {project:'projects',task:'tasks',note:'build_notes',feature:'features',blocker:'blockers',waiting:'waiting_items',session:'build_sessions',decision:'decisions',milestone:'milestones',release:'releases',dependency:'task_dependencies'};
const pillClass = (label:string) => ['critical','blocked','open','overdue'].includes(label)?'danger': ['waiting','high','paused','unverified','testing'].includes(label)?'warn': ['done','complete','released','live','resolved'].includes(label)?'success':'neutral';
const options = (values:string[]) => values.map(value=>({value,label:nice(value)}));
const dateOptions=['Australia/Sydney','Australia/Brisbane','Australia/Perth','Pacific/Auckland','America/Los_Angeles','America/New_York','Europe/London','UTC'];
const missingValue = '-';

 const Badge=({value}:{value:string})=><span className={`badge badge-${pillClass(value)}`}>{nice(value)}</span>;
 const Header=({eyebrow,title,description,action}:{eyebrow?:string;title:string;description:string;action?:React.ReactNode})=><header className="section-heading"><div><div className="eyebrow">{eyebrow||'HYPER / WORKSPACE'}</div><h1>{title}</h1><p>{description}</p></div>{action&&<div className="heading-action">{action}</div>}</header>;
 const Empty=({title,body,action}:{title:string;body:string;action?:React.ReactNode})=><div className="empty"><Sparkles size={25}/><strong>{title}</strong><p>{body}</p>{action}</div>;

function PasswordField({name, label, autoComplete, minLength}: {name:string;label:string;autoComplete:string;minLength?:number}) {
 const [visible,setVisible]=useState(false);
 return <label>{label}<span className="password-input"><input type={visible?'text':'password'} name={name} autoComplete={autoComplete} minLength={minLength} required/><button type="button" className="password-toggle" aria-label={visible?'Hide '+label.toLowerCase():'Show '+label.toLowerCase()} aria-pressed={visible} onClick={()=>setVisible(!visible)}>{visible?<EyeOff size={18}/>:<Eye size={18}/>}</button></span></label>;
}

export function HyperApp({view, slug}:{view:View;slug?:string}) {
 const [data,setData]=useState<DataState>(emptyData); const [loading,setLoading]=useState(true); const [saving,setSaving]=useState(false);
 const [error,setError]=useState('');const [message,setMessage]=useState('');
 const [loadError,setLoadError]=useState('');
 const latestRead=useRef(0);
 const [reviewedRecord,setReviewedRecord]=useState<Record<string,unknown>|undefined>(undefined);
 const [account,setAccount]=useState<{mode:'device'|'account'; configured:boolean; email:string; userId?:string; revision?:number|null}|null>(null);
 const workspaceReady=!!account&&!loadError;
 const [accountBusy,setAccountBusy]=useState(false);
 const [projectIcons,setProjectIcons]=useState<Record<string,string>>({});
 const refreshIcons=useCallback(async()=>{setProjectIcons(await readProjectIcons());},[]);
 useEffect(()=>{
  if(account?.mode!=='account'||loadError)return;
  const refresh=()=>{void refreshIcons().catch(()=>{});};
  refresh();
  window.addEventListener('focus',refresh);
  return ()=>window.removeEventListener('focus',refresh);
 },[account?.mode,loadError,refreshIcons]);
 const [accountForm,setAccountForm]=useState<'sign-in'|'create'|'forgot'>('sign-in');
 const [recoveryToken,setRecoveryToken]=useState<string|null>(null);
 const recoveryLinkToken=useRef<string|null>(null);
 useEffect(()=>{
  const token = recoveryLinkToken.current ?? recoveryAccessToken(window.location.hash);
  if(!token)return;
  // Preserve the token through React Strict Mode's effect replay, after stripping it
  // from the URL so it cannot be copied or retained in browser history.
  recoveryLinkToken.current=token;
  window.history.replaceState(null,'',window.location.pathname+window.location.search);
  const timeout = window.setTimeout(()=>setRecoveryToken(token),0);
  return ()=>window.clearTimeout(timeout);
 },[]);
 const [modal,setModal]=useState<ModalType>(null);const [editId,setEditId]=useState<string|null>(null);const [draft,setDraft]=useState<Record<string,unknown>>({});
 const [search,setSearch]=useState('');const [filterProject,setFilterProject]=useState('all');const [filterStatus,setFilterStatus]=useState('all');
 const [projectDisplay,setProjectDisplay]=useState<ProjectDisplay|null>(null);
 const [projectStage,setProjectStage]=useState('current');
 const [projectOrder,setProjectOrder]=useState('updated');
 const [taskKind,setTaskKind]=useState('all');
 const [taskDates,setTaskDates]=useState('all');
 const [projectTab,setProjectTab]=useState<'overview'|'tasks'|'roadmap'|'timeline'|'log'|'decisions'|'links'|'files'|'activity'>('overview');
 const modalDialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>{if(modal&&workspaceReady){modalDialog.current?.showModal();}},[modal,workspaceReady]);
 const [menuOpen,setMenuOpen]=useState(false);const [zoom,setZoom]=useState<'day'|'week'|'month'|'quarter'>('month');
 const timelineDrag=useRef<{type:ScheduleItem;id:string;fields:Record<string,string|null|undefined>;x:number}|null>(null);
 const [timelineOffset,setTimelineOffset]=useState(0);const [dragging,setDragging]=useState<string|null>(null);
 const [backup,setBackup]=useState<{file:string; incoming:DataState; reviewed:DataState; changes:ReturnType<typeof previewBackupMerge>['changes']}|null>(null);
 const [selectedCandidates,setSelectedCandidates]=useState<number[]>([]);
 const [candidateText,setCandidateText]=useState('');
 const [backupText,setBackupText]=useState('');
 const [candidateRows,setCandidateRows]=useState<Record<string,unknown>[]>([]);
 const [candidateSource,setCandidateSource]=useState('');const [candidateChecksum,setCandidateChecksum]=useState('');
 const preferences=data.user_preferences[0];
 const timeZone=dateOptions.includes(String(preferences?.time_zone))?String(preferences?.time_zone):'Australia/Sydney';
 const defaultProjectView=projectViews.find(option=>option.value===preferences?.project_view)?.value??'grid';
 const theme=preferences?.theme==='light'?'light':'dark';
 const today=todayInZone(new Date(), timeZone);
 const archived=new Set(data.projects.filter(p=>p.lifecycle==='archived').map(p=>p.id));
 const isCurrent=(item:{project_id?:string|null})=>!item.project_id||!archived.has(item.project_id);
 const savePreference=(key:string,value:string)=>void mutate('user_preferences',{[key]:value},preferences?.id as string|undefined);
 const project=useMemo(()=>data.projects.find(p=>p.slug===slug),[data.projects,slug]);
 const projectName=(id:string|null|undefined)=>data.projects.find(p=>p.id===id)?.name||'Unassigned';
 const scoped = <T extends {project_id?:ID|null}>(items:T[]) => view==='project'&&project?items.filter(x=>x.project_id===project.id):items;

 const loadData=useCallback(async()=>{
  const request=++latestRead.current;
  setLoading(true);
  try {
   const {data: workspace, ...access}=await readWorkspaceState();
   if(request!==latestRead.current)return;
   setData(workspace);setAccount(access);setLoadError('');
  } catch(e) {
   if(request!==latestRead.current)return;
   setLoadError(e instanceof Error?e.message:'Could not load workspace records.');
   setAccount(null);setData(emptyData);setModal(null);setDraft({});setEditId(null);setReviewedRecord(undefined);
   setProjectIcons({});setBackup(null);setBackupText('');setCandidateRows([]);setCandidateText('');setMessage('');setError('');
  } finally {
   if(request===latestRead.current){setLoading(false);if(!document.hidden)document.body.style.visibility='';}
  }
 },[setModal,setDraft,setEditId,setReviewedRecord,setBackup,setBackupText,setCandidateRows,setCandidateText]);
 useEffect(()=>{
  const timeout=window.setTimeout(()=>void loadData(),0);
  return ()=>window.clearTimeout(timeout);
 },[loadData]);
 useEffect(()=>{
  const refresh=()=>{if(document.visibilityState==='visible')void loadData();};
  const visibility=()=>{
   if(document.hidden){document.body.style.visibility='hidden';}
   else {void loadData();}
  };
  const restored=(event:PageTransitionEvent)=>{if(event.persisted)window.location.reload();};
  window.addEventListener('hyper-workspace-updated',refresh);
  window.addEventListener('focus',refresh);
  document.addEventListener('visibilitychange',visibility);
  window.addEventListener('pageshow',restored);
  return ()=>{window.removeEventListener('hyper-workspace-updated',refresh);window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pageshow',restored);document.body.style.visibility='';};
 },[loadData]);
 const change = (field:string,value:unknown) => setDraft(prev=>({...prev,[field]:value,...(field==='project_id'?{release_id:null,task_id:null,prerequisite_ids:[]}:{})}));
 const open = (type:Exclude<ModalType,null>,record?:Record<string,unknown>,projectId?:string)=>{
  if(!workspaceReady||loading)return;
  setReviewedRecord(record?{...record}:undefined);
  setError('');setModal(type);setEditId((record?.id as string)||null);
  setDraft(record?{...record}:{project_id:projectId||(view==='project'?project?.id:undefined)||'',priority:'medium',status:type==='task'?'backlog':undefined,is_blocking:false});
 };
 const mutate=async(table:string,values:Record<string,unknown>,id?:string|null,reviewed?:unknown)=>{
  if(saving||!workspaceReady||loading)return false;
  setSaving(true);setError('');
  const cleaned=Object.fromEntries(Object.entries(values).filter(([key,v])=>key!=='id'&&key!=='user_id'&&key!=='created_at'&&key!=='updated_at'&&v!==undefined));
  try{await upsertRecord(table,cleaned,id,reviewed);await loadData();return true;}
  catch(e){setError(e instanceof Error?e.message:'Local save failed.');return false;}
  finally{setSaving(false);}
 };
 const remove=async(table:string,id:string)=>{
  if(saving||!workspaceReady||loading)return false;
  if(!window.confirm('Delete this record permanently?'))return false;
  setSaving(true);
  try{await deleteRecord(table,id,reviewedRecord);setMessage('Record deleted from this workspace.');await loadData();return true;}
  catch(e){setError(e instanceof Error?e.message:'Delete failed.');return false;}
  finally{setSaving(false);}
 };
 const fields=():FormField[]=>{
  const projectField:FormField={key:'project_id',label:'Project',type:'select',options:[{value:'',label:'Unassigned'},...data.projects.map(p=>({value:p.id,label:p.name}))]};
  const taskField:FormField={key:'task_id',label:'Linked task',type:'select',options:[{value:'',label:'Unassigned'},...data.tasks.filter(task=>task.project_id===(draft.project_id||null)).map(task=>({value:task.id,label:task.title}))]};
  const priority:FormField={key:'priority',label:'Priority',type:'select',options:options(PRIORITIES)};
  switch(modal){
   case 'project':return [{key:'name',label:'Project name',required:true},{key:'purpose',label:'One-line purpose'},{key:'category',label:'Category'},{key:'description',label:'Description',type:'textarea'},{key:'lifecycle',label:'Lifecycle',type:'select',options:options(['idea','planning','active','paused','live','maintenance','completed','archived','untriaged'])},priority,{key:'verification_state',label:'Status evidence',type:'select',options:options(['unverified','owner_confirmed','evidence_verified'])},{key:'next_action',label:'Next action'},{key:'current_focus',label:'Current focus'},{key:'owner',label:'Owner'},{key:'tags_text',label:'Tags (comma separated)'},{key:'known_aliases',label:'Alternate names (semicolon separated)'},{key:'target_release',label:'Target release'},{key:'repository_url',label:'GitHub repository',type:'url'},{key:'site_url',label:'Live website',type:'url'},{key:'chat_url',label:'ChatGPT conversation',type:'url'},{key:'docs_url',label:'Documentation',type:'url'},{key:'assets_url',label:'Assets',type:'url'},{key:'risk_summary',label:'Risk summary',type:'textarea'}];
   case 'task':return [{key:'title',label:'Task',required:true},projectField,{key:'description',label:'Details',type:'textarea'},{key:'status',label:'Workflow status',type:'select',options:options([...TASK_STATUSES,'cancelled'])},priority,{key:'kind',label:'Item type',type:'select',options:options(['task','bug','research','design','maintenance','tech_debt'])},{key:'start_date',label:'Start date',type:'date'},{key:'due_date',label:'Due date',type:'date'},{key:'next_step',label:'Small next step'}];
   case 'note':return [projectField,{key:'title',label:'Title',required:true},{key:'content',label:'Build note',type:'textarea',required:true}];
   case 'feature':return [projectField,{key:'title',label:'Feature',required:true},{key:'description',label:'Scope',type:'textarea'},{key:'status',label:'Feature status',type:'select',options:options(['idea','scoped','planned','building','testing','released','deferred','cancelled'])},{key:'phase',label:'Phase / version'},priority,{key:'acceptance_criteria',label:'Acceptance criteria',type:'textarea'},{key:'start_date',label:'Start date',type:'date'},{key:'due_date',label:'Target date',type:'date'},{key:'feature_type',label:'Feature type'},{key:'value_rating',label:'Value'},{key:'effort',label:'Effort'},{key:'release_id',label:'Target release',type:'select',options:[{value:'',label:'Unassigned'},...data.releases.filter(r=>r.project_id===draft.project_id).map(r=>({value:r.id,label:r.name}))]},{key:'testing_state',label:'Testing state',type:'select',options:options(['untested','in_progress','passed','failed'])},{key:'prerequisite_ids',label:'Prerequisite features',type:'multiselect',hint:'Use Ctrl or Command to select several features.',options:data.features.filter(f=>f.project_id===draft.project_id&&f.id!==editId).map(f=>({value:f.id,label:f.title}))},{key:'notes',label:'Notes',type:'textarea'}];
   case 'blocker':return [projectField,taskField,{key:'title',label:'Blocker',required:true},{key:'severity',label:'Severity',type:'select',options:options(PRIORITIES)},{key:'status',label:'State',type:'select',options:options(['open','mitigating','resolved'])},{key:'workaround',label:'Workaround',type:'textarea'},{key:'resolution_path',label:'Resolution path',type:'textarea'}];
   case 'waiting':return [projectField,taskField,{key:'title',label:'Waiting for',required:true},{key:'waiting_on',label:'Person / provider / dependency'},{key:'requested_at',label:'Requested on',type:'date'},{key:'follow_up_date',label:'Follow up on',type:'date'},{key:'is_blocking',label:'Prevents progress?',type:'checkbox'},{key:'status',label:'State',type:'select',options:options(['waiting','followed_up','resolved','cancelled'])},{key:'escalation_action',label:'Escalation / next follow-up',type:'textarea'}];
   case 'session':return [projectField,{key:'summary',label:'What changed?',type:'textarea',required:true},{key:'works',label:'What works?',type:'textarea'},{key:'broken',label:'What is broken?',type:'textarea'},{key:'next_actions',label:'What to do next?',type:'textarea'},{key:'blockers',label:'What is blocked?',type:'textarea'},{key:'commit_sha',label:'Commit SHA'},{key:'deployment_url',label:'Deployment URL',type:'url'},{key:'tests_evidence',label:'Tests / evidence',type:'textarea'}];
   case 'decision':return [projectField,{key:'title',label:'Decision',required:true},{key:'rationale',label:'Why this was decided',type:'textarea'}];
   case 'milestone':return [projectField,{key:'title',label:'Milestone',required:true},{key:'due_date',label:'Target date',type:'date'},{key:'status',label:'State',type:'select',options:options(['planned','active','complete','cancelled'])}];
   case 'release':return [projectField,{key:'name',label:'Release name',required:true},{key:'target_date',label:'Target date',type:'date'},{key:'status',label:'Release state',type:'select',options:options(['planned','building','testing','released','cancelled'])}];
   case 'dependency':return [{key:'task_id',label:'Task',type:'select',required:true,options:data.tasks.map(t=>({value:t.id,label:t.title}))},{key:'depends_on_task_id',label:'Depends on',type:'select',required:true,options:data.tasks.map(t=>({value:t.id,label:t.title}))}];
   default:return [];
  }
 };

 const submitModal=async(e:React.FormEvent)=>{
  e.preventDefault();if(!modal)return;
  const values={...draft};
  for(const field of fields()) {
   if(field.type==='select'&&values[field.key]==null) values[field.key]=field.options?.[0]?.value;
  }
  if(modal==='feature'&&values.status==='released'&&(!editId||data.features.find(f=>f.id===editId)?.status!=='released')){
   if(!window.confirm('Mark this feature as released? Only confirm with deployment or acceptance evidence.'))return;
  }
  if(modal==='project'&&values.verification_state!=='unverified'&&(!editId||data.projects.find(p=>p.id===editId)?.verification_state==='unverified')){
   if(!window.confirm('Confirm you have personally verified this project status?'))return;
  }
  if(modal==='dependency'&&wouldCreateCycle(data.dependencies.filter(edge=>edge.id!==editId),String(values.task_id),String(values.depends_on_task_id))){setError('That dependency would create a cycle.');return;}
  if(!['project','dependency'].includes(modal)&&!values.project_id&&['feature','session','note','decision','milestone','release'].includes(modal)){setError('Choose a project first.');return;}
  for(const key of ['project_id','start_date','due_date','follow_up_date','requested_at','target_date','release_id','milestone_id','task_id']) if(values[key]==='')values[key]=null;
  if(!editId){if(modal==='project'){values.lifecycle=values.lifecycle||'idea';values.priority=values.priority||'medium';} if(modal==='feature')values.status=values.status||'idea';if(modal==='blocker'){values.status=values.status||'open';values.severity=values.severity||'medium';}if(modal==='waiting')values.status=values.status||'waiting';if(modal==='milestone')values.status=values.status||'planned';if(modal==='release')values.status=values.status||'planned';}
  const ok=await mutate(tableMap[modal],values,editId,reviewedRecord);
  if(ok){setModal(null);setEditId(null);setMessage(`${nice(modal)} saved.`);}
 };
 const changeTask=async(task:Task,status:TaskStatus,beforeId?:string|null)=>{
  if(saving||!workspaceReady||loading||(status===task.status&&beforeId===undefined))return;
  setSaving(true);setError('');
  try{setData(await moveTask(task.id,status,beforeId,task));}
  catch(e){setError(e instanceof Error?e.message:'Could not move task.');}
  finally{setSaving(false);}
 };
 const pack=(p:Project)=>makeResumePack(p,data);
 const download=(name:string,body:string,type='text/plain')=>{
  const blob=new Blob([body],{type});const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download=name;
  document.body.appendChild(link);
  try { link.click(); } finally { link.remove(); window.setTimeout(()=>URL.revokeObjectURL(url),60000); }
 };
 const copy=async(text:string)=>{try{await navigator.clipboard.writeText(text);setMessage('Copied to clipboard.');}catch{setError('Clipboard unavailable. Download instead.');}};
 const projectCard=(p:Project)=>{
  const active=data.tasks.filter(t=>t.project_id===p.id&&!['done','cancelled'].includes(t.status)).length;
  const b=data.blockers.filter(x=>x.project_id===p.id&&x.status!=='resolved').length;
  return <Link key={p.id} href={`/projects/${p.slug}`} className="project-card"><div className="card-head"><ProjectMark project={p} version={projectIcons[p.id]}/><Badge value={p.lifecycle}/></div><h3>{p.name}</h3><p className="truncate2">{p.purpose||p.description||'Add a one-line project purpose'}</p><div className="card-next"><span className="eyebrow">NEXT ACTION</span><div>{p.next_action||'Not yet recorded'}</div></div><div className="project-card-bottom"><span><ListTodo size={14}/>{active} open</span><span><AlertCircle size={14}/>{b} blockers</span><Badge value={p.verification_state}/></div></Link>;
 };
 const dashboard=()=>{
  const today=todayInZone();
  const activeProjects=data.projects.filter(p=>!archived.has(p.id));
  const openTasks=data.tasks.filter(t=>isCurrent(t)&&!['done','cancelled'].includes(t.status));
  const attention=data.blockers.filter(b=>isCurrent(b)&&b.status!=='resolved');
  const waiting=data.waiting.filter(w=>isCurrent(w)&&(w.status==='waiting'||w.status==='followed_up'));
  const soon=new Date(today+'T00:00:00Z');
  soon.setUTCDate(soon.getUTCDate()+7);
  const weekEnd=soon.toISOString().slice(0,10);
  const dueSoon=openTasks.filter(task=>task.due_date&&task.due_date>=today&&task.due_date<=weekEnd);
  const milestones=data.milestones.filter(item=>isCurrent(item)&&['planned','active'].includes(item.status)&&item.due_date&&item.due_date>=today).sort((a,b)=>a.due_date!.localeCompare(b.due_date!)).slice(0,5);
  const completed=data.tasks.filter(task=>isCurrent(task)&&task.status==='done').sort((a,b)=>b.updated_at.localeCompare(a.updated_at)).slice(0,5);
  const overdue=openTasks.filter(t=>isOverdue(t.due_date,today)).length;
  const daily=dailyPriorities(openTasks,today);
  const recent=[...activeProjects].sort((a,b)=>b.updated_at.localeCompare(a.updated_at)).slice(0,4);
  const metrics = [
   {href:'/projects', label:'Projects', total:activeProjects.length, detail:`${activeProjects.filter(p=>p.lifecycle==='active').length} active`, icon:'projects'},
   {href:'/board', label:'Open actions', total:openTasks.length, detail:`${openTasks.filter(t=>t.status==='in_progress').length} in progress`, icon:'actions'},
   {href:'/attention', label:'Need attention', total:attention.length+waiting.length, detail:`${attention.length} blocked · ${waiting.length} waiting`, icon:'attention'},
   {href:'/timeline', label:'Overdue tasks', total:overdue, detail:`${dueSoon.length} due within a week`, icon:'overdue'},
  ] as const;
  return <>
   <header className="dashboard-hero">
    <div className="hero-copy">
     <h1>Command Centre</h1>
     <p>Your projects, priorities and next actions in one place.</p>
     <button className="button primary" onClick={()=>open('task')}><Plus size={17}/> Quick capture</button>
    </div>
    <NeonIcon name="console" size={326} className="hero-art"/>
   </header>
   <div className="dashboard-grid"><section className="panel"><div className="panel-heading"><div><h2>Daily priorities</h2><small className="muted">{localDate(today)} · Sydney</small></div><Link className="inline-link" href="/board">Full board <ArrowRight size={15}/></Link></div>{(['overdue','due','blocked','waiting','next'] as const).map(key=>{const items=daily[key];return <div className="daily-group" key={key}><h3>{({overdue:'Overdue',due:'Due today',blocked:'Blocked',waiting:'Waiting',next:'Next actions'})[key]} <span className="muted">({items.length})</span></h3>{items.length?items.slice(0,5).map(t=>{const p=data.projects.find(p=>p.id===t.project_id);return <div className="daily-task" key={t.id}><button className="task-check" disabled={saving||loading} aria-label={`Mark ${t.title} done`} onClick={()=>void changeTask(t,'done')}/><div className="action-main"><button className="daily-title" onClick={()=>open('task',t as unknown as Record<string,unknown>)}>{t.title}</button><span>{p?<Link href={`/projects/${p.slug}`}>{p.name}</Link>:'Unassigned'} · {t.due_date?localDate(t.due_date):'Unscheduled'}</span></div><Badge value={t.priority}/></div>}):<p className="muted small-text">None</p>}{items.length>5&&<Link className="inline-link" href="/board">View remaining {items.length-5} on board</Link>}</div>})}</section>
   <section className="panel"><div className="panel-heading"><div><div className="eyebrow">PICK UP WHERE YOU LEFT OFF</div><h2>Resume work</h2></div><Link className="inline-link" href="/projects">All projects <ArrowRight size={15}/></Link></div>{recent.length?recent.map(p=>{const session=[...data.sessions].filter(s=>s.project_id===p.id).sort((a,b)=>b.created_at.localeCompare(a.created_at))[0];return <div className="resume-row" key={p.id}><ProjectMark project={p} version={projectIcons[p.id]} small/><div><Link href={`/projects/${p.slug}`} className="strong-link">{p.name}</Link><small>{session?.next_actions||p.next_action||'No next action recorded'}</small><small>{session?<Link href={`/projects/${p.slug}#checkpoint`}>View saved checkpoint</Link>:'No checkpoint recorded'} · {nice(p.verification_state)}</small></div><button className="icon-button" title="Copy Resume Pack" aria-label={`Copy resume pack for ${p.name}`} onClick={()=>void copy(pack(p))}><Clipboard size={17}/></button></div>}):<Empty title="Your workspace is clear" body="Create a project, then capture tasks and checkpoints."/>}</section></div>

   <BulletTasks preferences={data.user_preferences} onError={setError}/>
   <Checklist list="quick" items={data.checklist} projects={data.projects} onError={setError}/>
   <div className="stat-grid top-gap">
    {metrics.map(metric=><Link href={metric.href} className="stat" key={metric.href}>
     <span>{metric.label}</span>
     <strong>{metric.total}</strong>
     <small>{metric.detail}</small>
     <NeonIcon name={metric.icon} size={40} className="stat-art"/>
    </Link>)}
   </div>
   <div className="two-col top-gap"><section className="panel"><h2>Upcoming milestones</h2>{milestones.length?milestones.map(item=><div key={item.id} className="data-row"><span className="data-primary"><strong>{item.title}</strong><small>{projectName(item.project_id)} · {localDate(item.due_date)}</small></span><button className="button ghost small" onClick={()=>open('milestone',item as unknown as Record<string,unknown>)}>Edit</button></div>):<p className="muted">No upcoming milestones.</p>}</section>
    <section className="panel"><h2>Recently completed</h2>{completed.length?completed.map(item=><div key={item.id} className="data-row"><span className="data-primary"><strong>{item.title}</strong><small>{projectName(item.project_id)}</small></span><button className="button ghost small" disabled={saving||loading} onClick={()=>void changeTask(item,'ready')}>Reopen</button></div>):<p className="muted">No completed tasks.</p>}</section></div>
   <section className="panel top-gap"><div className="panel-heading"><div><div className="eyebrow">PORTFOLIO</div><h2>Projects to revisit</h2></div><button className="button secondary small" onClick={()=>open('project')}><Plus size={15}/> New project</button></div><div className="compact-projects">{activeProjects.filter(p=>!p.next_action).slice(0,5).map(p=><Link key={p.id} href={`/projects/${p.slug}`}><span>{p.name}</span><span>Needs a next action <ArrowRight size={14}/></span></Link>)}{activeProjects.length===0&&<p className="muted">No projects yet.</p>}{activeProjects.length>0&&activeProjects.every(p=>p.next_action)&&<p className="muted">Every project has a next action recorded. Nice.</p>}</div></section>
  </>;
 };
 const projectsView=()=>{
  const display=projectDisplay??defaultProjectView;
  const stages=[...new Set(data.projects.map(project=>project.lifecycle))].sort();
  const found=data.projects.filter(project=>{
   const matchesStage=projectStage==='all'||(projectStage==='current'?!archived.has(project.id):project.lifecycle===projectStage);
   return matchesStage&&[project.name,project.purpose,project.category,project.next_action,project.tags_text,project.known_aliases].join(' ').toLowerCase().includes(search.trim().toLowerCase());
  }).sort((a,b)=>projectOrder==='name'?a.name.localeCompare(b.name):projectOrder==='stage'?a.lifecycle.localeCompare(b.lifecycle)||a.name.localeCompare(b.name):b.updated_at.localeCompare(a.updated_at));
  const groups=projectOrder==='stage'?stages.map(stage=>({stage,projects:found.filter(project=>project.lifecycle===stage)})).filter(group=>group.projects.length):[{stage:'',projects:found}];
  return <><Header title="Projects" description="Search your projects and find the next action." action={<button className="button primary" onClick={()=>open('project')}><Plus size={16}/> New project</button>}/>
   <div className="toolbar"><div className="searchbox"><Search size={17}/><input aria-label="Search projects" placeholder="Search projects" value={search} onChange={e=>setSearch(e.target.value)}/></div>
    <select aria-label="Project stage" value={projectStage} onChange={e=>setProjectStage(e.target.value)}><option value="current">Current projects</option><option value="all">All projects</option>{stages.map(stage=><option key={stage} value={stage}>{nice(stage)}</option>)}</select>
    <select aria-label="Project sorting" value={projectOrder} onChange={e=>setProjectOrder(e.target.value)}><option value="updated">Recently updated</option><option value="name">Name</option><option value="stage">Group by stage</option></select>
    <select aria-label="Project view" value={display} onChange={e=>setProjectDisplay(e.target.value as ProjectDisplay)}>{projectViews.map(option=><option key={option.value} value={option.value}>{option.label}</option>)}</select>
    <span className="toolbar-count">{found.length} projects</span><button className="button secondary small" onClick={()=>download('hyper-projects-'+today+'.csv',exportProjectsCsv(found),'text/csv;charset=utf-8')}><Download size={14}/> Export shown projects</button>
   </div>
   {found.length?groups.map(group=>{
    const label=group.stage?nice(group.stage)+' projects':'Projects';
    return <section key={group.stage} className="top-gap">
     {group.stage&&<h2 className="project-group-title">{nice(group.stage)}</h2>}
     {display==='folders'&&<ProjectFolders projects={group.projects} renderCard={projectCard} label={label+' folder stack'}/>}
     {display==='carousel'&&<ProjectCarousel key={group.projects.map(project=>project.id).join('|')}
      projects={group.projects} renderCard={projectCard} label={label}/>}
     {display==='grid'&&<div className="projects-grid">{group.projects.map(projectCard)}</div>}
     {display==='list'&&<div className="data-list panel">{group.projects.map(p=><Link className="data-row" key={p.id} href={`/projects/${p.slug}`}>
      <span className="data-primary"><strong>{p.name}</strong><small>{p.next_action||'No next action recorded'}</small></span>
      <Badge value={p.lifecycle}/><Badge value={p.priority}/>
     </Link>)}</div>}
    </section>;
   }):<Empty title="No matching projects" body="Add a project or adjust your filters."/>}
  </>;
 };
 const taskRows=(tasks:Task[])=><div className="data-list">{tasks.map(t=><div className="data-row" key={t.id}><button className={`task-check ${t.status==='done'?'checked':''}`} title="Toggle done" aria-label={`Mark ${t.title} ${t.status==='done'?'open':'done'}`} onClick={()=>void changeTask(t,t.status==='done'?'ready':'done')}>{t.status==='done'&&<Check size={13}/>}</button><div className="data-primary"><strong>{t.title}</strong><small>{projectName(t.project_id)} · {t.due_date?localDate(t.due_date):'Unscheduled'}{t.next_step?' · '+t.next_step:''}</small></div><Badge value={t.priority}/><select aria-label={`Status of ${t.title}`} value={t.status} onChange={e=>void changeTask(t,e.target.value as TaskStatus)}>{[...TASK_STATUSES,'cancelled'].map(s=><option key={s} value={s}>{nice(s)}</option>)}</select><button className="icon-button" onClick={()=>open('task',t as unknown as Record<string,unknown>)} aria-label={`Edit ${t.title}`}><MoreHorizontal size={17}/></button></div>)}</div>;
 const boardView=()=>{
  const boardTasks=data.tasks.filter(t=>isCurrent(t)&&t.status!=='cancelled'&&(taskKind==='all'||(t.kind||'task')===taskKind)
   &&(taskDates==='all'||(taskDates==='undated'?!t.start_date&&!t.due_date:t.status!=='done'&&isOverdue(t.due_date,today)))&&(filterProject==='all'||t.project_id===filterProject)&&(filterStatus==='all'||t.priority===filterStatus));
  return <><Header title="Kanban board" description="One shared workflow across every project. Drag cards or use the status selector." action={<button className="button primary" onClick={()=>open('task')}><Plus size={16}/> Add task</button>}/><div className="toolbar"><select value={filterProject} aria-label="Filter project" onChange={e=>setFilterProject(e.target.value)}><option value="all">All projects</option>{data.projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select><select value={filterStatus} aria-label="Filter priority" onChange={e=>setFilterStatus(e.target.value)}><option value="all">All priorities</option>{PRIORITIES.map(p=><option key={p} value={p}>{nice(p)}</option>)}</select><select aria-label="Filter task type" value={taskKind} onChange={e=>setTaskKind(e.target.value)}><option value="all">All task types</option>{options(['task','bug','research','design','maintenance','tech_debt']).map(option=><option key={option.value} value={option.value}>{option.label}</option>)}</select><select aria-label="Filter task dates" value={taskDates} onChange={e=>setTaskDates(e.target.value)}><option value="all">All dates</option><option value="undated">Unscheduled</option><option value="overdue">Overdue</option></select><span className="toolbar-count">{boardTasks.length} tasks</span></div>
   <div className="board-scroll"><div className="board">{TASK_STATUSES.map(status=>{const column=boardTasks.filter(t=>t.status===status).sort((a,b)=>a.position-b.position||a.id.localeCompare(b.id));return <div className="board-col" key={status} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const task=boardTasks.find(t=>t.id===dragging);if(task)void changeTask(task,status,null);setDragging(null);}}><div className="board-col-header"><strong>{nice(status)}</strong><span>{column.length}</span></div><div className="board-items">{column.map((t,index)=><article key={t.id} className={`kanban-card ${dragging===t.id?'dragging':''}`} draggable onDragStart={()=>setDragging(t.id)} onDragEnd={()=>setDragging(null)} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();e.stopPropagation();const source=boardTasks.find(task=>task.id===dragging);if(source&&source.id!==t.id)void changeTask(source,status,t.id);setDragging(null);}}><div className="kanban-top"><Badge value={t.priority}/><button className="icon-button" aria-label={`Edit ${t.title}`} onClick={()=>open('task',t as unknown as Record<string,unknown>)}><MoreHorizontal size={17}/></button></div><strong>{t.title}</strong><small>{projectName(t.project_id)}</small>{t.due_date&&<span className={isOverdue(t.due_date,today)?'due overdue':'due'}><CalendarDays size={13}/>{localDate(t.due_date)}</span>}
 {data.dependencies.filter(edge=>edge.task_id===t.id).map(edge=><small key={edge.id}>Depends on {data.tasks.find(task=>task.id===edge.depends_on_task_id)?.title}</small>)}
 {data.blockers.filter(item=>item.task_id===t.id&&item.status!=='resolved').map(item=><small key={item.id}>Blocked by {item.title}</small>)}
 {data.waiting.filter(item=>item.task_id===t.id&&['waiting','followed_up'].includes(item.status)).map(item=><small key={item.id}>{item.title}{item.follow_up_date?' · Follow up '+localDate(item.follow_up_date):''}</small>)}
 <div className="actions"><button className="icon-button" aria-label={`Move ${t.title} up`} disabled={index===0} onClick={()=>void changeTask(t,status,column[index-1]?.id)}>↑</button><button className="icon-button" aria-label={`Move ${t.title} down`} disabled={index===column.length-1} onClick={()=>void changeTask(t,status,column[index+2]?.id??null)}>↓</button></div><select aria-label={`Move ${t.title}`} value={t.status} onChange={e=>void changeTask(t,e.target.value as TaskStatus)}>{TASK_STATUSES.map(s=><option key={s} value={s}>{nice(s)}</option>)}</select></article>)}{!column.length&&<div className="board-placeholder">Drop tasks here</div>}</div></div>;})}</div></div>
  </>;
 };
 const attentionView=()=>{
  const blockers=data.blockers.filter(b=>filterProject==='all'||b.project_id===filterProject);
  const waiting=data.waiting.filter(w=>filterProject==='all'||w.project_id===filterProject);
  return <><Header title="Needs attention" description="Blockers and people you are waiting on are separate - not every follow-up stops progress." action={<div className="actions"><button className="button secondary" onClick={()=>open('waiting')}><Plus size={15}/> Waiting</button><button className="button primary" onClick={()=>open('blocker')}><Plus size={15}/> Blocker</button></div>}/><div className="toolbar"><select value={filterProject} onChange={e=>setFilterProject(e.target.value)}><option value="all">All projects</option>{data.projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></div><div className="two-col"><section className="panel"><div className="panel-heading"><div><div className="eyebrow">PREVENTING PROGRESS</div><h2>Open blockers</h2></div><Badge value="blocked"/></div>{blockers.filter(b=>b.status!=='resolved').map(b=><div className="attention-item" key={b.id}><div className="attention-title"><strong>{b.title}</strong><Badge value={b.severity}/></div><small>{projectName(b.project_id)} · {b.workaround||'No workaround recorded'}</small><div className="actions"><button className="button ghost small" onClick={()=>open('blocker',b as unknown as Record<string,unknown>)}>Edit</button><button className="button ghost small" onClick={()=>void mutate('blockers',{status:'resolved',resolved_at:new Date().toISOString()},b.id)}>Resolve <Check size={14}/></button></div></div>)}{!blockers.some(b=>b.status!=='resolved')&&<Empty title="No active blockers" body="Add a blocker when something genuinely prevents progress."/>}</section><section className="panel"><div className="panel-heading"><div><div className="eyebrow">AWAITING REPLY / ACTION</div><h2>Waiting on others</h2></div><Badge value="waiting"/></div>{waiting.filter(w=>!['resolved','cancelled'].includes(w.status)).sort((a,b)=>(a.follow_up_date||'9999').localeCompare(b.follow_up_date||'9999')).map(w=><div className="attention-item" key={w.id}><div className="attention-title"><strong>{w.title}</strong>{w.is_blocking?<Badge value="blocked"/>:<Badge value="waiting"/>}</div><small>{w.waiting_on||'Someone / something'} · {projectName(w.project_id)}</small><span className={isOverdue(w.follow_up_date,today)?'due overdue':'due'}><CalendarDays size={14}/>{w.follow_up_date?'Follow up '+localDate(w.follow_up_date):'No follow-up date'}</span><div className="actions"><button className="button ghost small" onClick={()=>open('waiting',w as unknown as Record<string,unknown>)}>Edit</button><button className="button ghost small" onClick={()=>void mutate('waiting_items',{status:'resolved',resolved_at:new Date().toISOString()},w.id)}>Resolve <Check size={14}/></button></div></div>)}{!waiting.some(w=>!['resolved','cancelled'].includes(w.status))&&<Empty title="Nothing outstanding" body="Track who you are waiting on and when to follow up."/>}</section></div></>;
 };
 const roadmapView=()=>{
  const features=data.features.filter(f=>filterProject==='all'||f.project_id===filterProject);
  const statuses=['idea','scoped','planned','building','testing','released','deferred','cancelled'];
  return <><div className="actions" style={{marginBottom:16}}><Link className="button secondary" href="/connect/quests">Connect Quests roadmap</Link></div><Header title="Feature roadmap" description="Scope, versions and release readiness are tracked independently from to-dos." action={<button className="button primary" onClick={()=>open('feature',undefined,project?.id)}><Plus size={16}/> New feature</button>}/><div className="toolbar"><select value={filterProject} onChange={e=>setFilterProject(e.target.value)}><option value="all">All projects</option>{data.projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select><span className="toolbar-count">{features.length} features · {features.filter(f=>f.status==='released').length} confirmed released</span></div><section className="panel"><div className="feature-table"><div className="feature-table-head"><span>Feature</span><span>Project</span><span>Phase</span><span>Priority</span><span>Status</span></div>{features.sort((a,b)=>a.title.localeCompare(b.title)).map(f=><div key={f.id} className="feature-table-row"><button className="feature-name" onClick={()=>open('feature',f as unknown as Record<string,unknown>)}><strong>{f.title}</strong><small>{f.acceptance_criteria||f.description||'Define acceptance criteria'}</small></button><span>{projectName(f.project_id)}</span><span>{f.phase||missingValue}</span><Badge value={f.priority}/><select aria-label={`Status of ${f.title}`} value={f.status} onChange={e=>{if(e.target.value==='released'&&!window.confirm('Only mark released if verified. Confirm release?'))return;void mutate('features',{status:e.target.value},f.id);}}>{statuses.map(s=><option key={s} value={s}>{nice(s)}</option>)}</select></div>)}</div>{!features.length&&<Empty title="Roadmap is ready" body="Capture a feature idea without treating it like an active task."/>}</section></>;
 };
 const ganttView=(tasks:Task[],milestones:DataState['milestones'],releases:DataState['releases'],features:DataState['features'])=>{
  const base=new Date(today+'T12:00:00Z');
  const shiftDays=(date:Date,days:number)=>new Date(date.getTime()+days*86400000);
  const from=zoom==='month'||zoom==='quarter'
   ?new Date(Date.UTC(base.getUTCFullYear(),base.getUTCMonth()-(zoom==='quarter'?base.getUTCMonth()%3:0)+timelineOffset*(zoom==='quarter'?3:1),1,12))
   :shiftDays(base,timelineOffset*(zoom==='week'?7:1)-(zoom==='week'?(base.getUTCDay()+6)%7:0));
  const until=zoom==='month'||zoom==='quarter'
   ?new Date(Date.UTC(from.getUTCFullYear(),from.getUTCMonth()+(zoom==='quarter'?3:1),1,12))
   :shiftDays(from,zoom==='week'?7:1);
  const iso=(date:Date)=>date.toISOString().slice(0,10);
  const fromIso=iso(from),untilIso=iso(until);
  const daysDiff=(date:string)=>(Date.parse(date+'T12:00:00Z')-from.getTime())/86400000;
  const days=daysDiff(untilIso);
  const marks=Array.from({length:days},(_,index)=>index).filter(index=>index%(zoom==='week'||zoom==='day'?1:zoom==='month'?7:14)===0);
  const unscheduled=tasks.filter(item=>!item.start_date&&!item.due_date);
  const rows=[
   ...tasks.map(item=>({item,type:'task' as const, label:item.title,start:item.start_date,end:item.due_date})),
   ...features.map(item=>({item,type:'feature' as const,label:item.title,start:item.start_date,end:item.due_date})),
   ...milestones.map(item=>({item,type:'milestone' as const,label:item.title,start:item.due_date,end:item.due_date})),
   ...releases.map(item=>({item,type:'release' as const,label:item.name,start:item.target_date,end:item.target_date})),
  ];
  const dated=rows.filter(row=>row.start||row.end).sort((a,b)=>projectName(a.item.project_id).localeCompare(projectName(b.item.project_id))||(a.start||a.end||'').localeCompare(b.start||b.end||''));
  const allTasks=new Map(data.tasks.map(item=>[item.id,item]));
  const visibleTasks=new Set(tasks.map(item=>item.id));
  const edges=data.dependencies.filter(edge=>visibleTasks.has(edge.task_id));
  const featureIndex=new Map(features.map(feature=>[feature.id,feature]));
  const featureEdges=features.flatMap(feature=>(feature.prerequisite_ids||[]).map(id=>({feature,id})));
  const locations=new Map<string,{left:number;right:number;y:number}>();
  let rowTop=46;
  for(const [index,row] of dated.entries()){
   if(index===0||row.item.project_id!==dated[index-1].item.project_id)rowTop+=36;
   const start=row.start||row.end!,end=row.end||start;
   if(start<untilIso&&end>=fromIso)locations.set(row.item.id,{
    left:Math.max(0,daysDiff(start)/days)*1000,
    right:Math.min(1,(daysDiff(end)+1)/days)*1000,
    y:rowTop+27,
   });
   rowTop+=54;
  }
  const arrows=[...edges.map(edge=>({from:edge.depends_on_task_id,to:edge.task_id})),...featureEdges.map(({feature,id})=>({from:id,to:feature.id}))].flatMap(edge=>{
   const from=locations.get(edge.from),to=locations.get(edge.to);
   if(!from||!to)return [];
   const x=Math.max(4,Math.min(984,from.right+12));
   const end=Math.max(4,to.left);
   return [{key:edge.from+'-'+edge.to,curve:`M ${from.right} ${from.y} H ${x} V ${to.y} H ${end}`,tip:`M ${end+(x>end?7:-7)} ${to.y-4} L ${end} ${to.y} L ${end+(x>end?7:-7)} ${to.y+4}`}];
  });
  return <>
   <div className="timeline-control"><select aria-label="Timeline zoom" value={zoom} onChange={e=>{setZoom(e.target.value as typeof zoom);setTimelineOffset(0);}}>{options(['day','week','month','quarter']).map(option=><option key={option.value} value={option.value}>{option.label}</option>)}</select>
    <div><button className="icon-button" onClick={()=>setTimelineOffset(v=>v-1)} aria-label="Previous period">‹</button><button className="button ghost small" onClick={()=>setTimelineOffset(0)}>Today</button><button className="icon-button" onClick={()=>setTimelineOffset(v=>v+1)} aria-label="Next period">›</button></div>
    <span>{localDate(fromIso)} – {localDate(iso(shiftDays(until,-1)))}</span></div>
   <div className="gantt-scroll"><div className="gantt">
    <div className="gantt-header"><span>Work item</span><div className="gantt-track">{marks.map(index=><div key={index} className="gantt-label" style={{left:`${index/days*100}%`}}>{shiftDays(from,index).toLocaleDateString('en-AU',{day:'numeric',month:'short',timeZone:'UTC'})}</div>)}</div></div>
    {dated.map((row,index)=>{
     const start=row.start||row.end!,end=row.end||start;
     const left=Math.max(0,daysDiff(start)/days*100);
     const width=Math.min(100,(daysDiff(end)+1)/days*100)-left;
     const edit=()=>open(row.type,row.item as unknown as Record<string,unknown>);
     return <div key={row.type+row.item.id}>
      {(index===0||row.item.project_id!==dated[index-1].item.project_id)&&<h3 className="gantt-group">{projectName(row.item.project_id)}</h3>}
      <div className="gantt-row"><button className="gantt-title" onClick={edit}><strong>{row.label}</strong><small>{nice(row.type)} · {localDate(start)}{start!==end?' – '+localDate(end):''}</small></button><div className="gantt-track" onDragOver={event=>{
       if(timelineDrag.current){event.preventDefault();event.dataTransfer.dropEffect='move';}
      }} onDrop={event=>{
       const move=timelineDrag.current;
       if(!move)return;
       event.preventDefault();
       timelineDrag.current=null;
       const delta=Math.round((event.clientX-move.x)*days/event.currentTarget.clientWidth);
       if(delta){
        const shifted=Object.fromEntries(Object.entries(move.fields).filter(([,date])=>date).map(([key,date])=>[key,shiftCalendarDate(date,delta)]));
        void mutate(tableMap[move.type],shifted,move.id);
       }
      }}>
       {start<untilIso&&end>=fromIso&&width>0&&<button title={row.label} className={`gantt-bar ${row.item.status}`} style={{left:`${left}%`,width:`${width}%`}} draggable onDragStart={event=>{
        const fields=row.type==='release'?{target_date:row.start}:row.type==='milestone'?{due_date:row.end}:{start_date:row.start,due_date:row.end};
        timelineDrag.current={type:row.type,id:row.item.id,fields,x:event.clientX};
        event.dataTransfer.effectAllowed='move';
        event.dataTransfer.setData('text/plain',row.label);
       }} onDragEnd={()=>{timelineDrag.current=null;}} onClick={edit}><span>{row.label}</span></button>}
       {today>=fromIso&&today<untilIso&&<div className="gantt-today" style={{left:`${daysDiff(today)/days*100}%`}}/>}
      </div></div>
     </div>;
    })}
    {!dated.length&&<p className="gantt-group muted">No scheduled work.</p>}
    {arrows.length>0&&<svg className="gantt-dependency-lines" role="img" aria-label="Scheduled dependency connections" viewBox={`0 0 1000 ${rowTop}`} preserveAspectRatio="none">
     {arrows.map(arrow=><path key={arrow.key} d={arrow.curve+' '+arrow.tip} vectorEffect="non-scaling-stroke"/>)}
    </svg>}
   </div></div>
   <section className="panel top-gap"><h3>Task dependencies</h3>
    {edges.length?edges.map(edge=>{
     const item=allTasks.get(edge.task_id),prerequisite=allTasks.get(edge.depends_on_task_id);
     const conflict=item?.start_date&&prerequisite?.due_date&&item.start_date<prerequisite.due_date;
     return <div className="data-row" key={edge.id}><span className="data-primary"><strong>{item?.title} depends on {prerequisite?.title}</strong>{conflict&&<small className="danger-text">Scheduled to start before its prerequisite is due.</small>}</span><button className="button ghost small" onClick={()=>open('dependency',edge as unknown as Record<string,unknown>)}>Edit</button></div>;
    }):<p className="muted">No dependencies for these tasks.</p>}
    {featureEdges.length>0&&<><h3 className="top-gap">Feature dependencies</h3>{featureEdges.map(({feature,id})=>{
     const prerequisite=featureIndex.get(id);
     const conflict=feature.start_date&&prerequisite?.due_date&&feature.start_date<prerequisite.due_date;
     return <div className="data-row" key={feature.id+'-'+id}><span className="data-primary"><strong>{feature.title} depends on {prerequisite?.title||'A feature outside this view'}</strong>{conflict&&<small className="danger-text">Scheduled to start before its prerequisite is due.</small>}</span><button className="button ghost small" onClick={()=>open('feature',feature as unknown as Record<string,unknown>)}>Edit</button></div>;
    })}</>}
   </section>
   <section className="panel top-gap"><h3>Unscheduled work</h3>{unscheduled.length?taskRows(unscheduled):<p className="muted">No undated tasks in this view.</p>}</section>
  </>;
 };
 const timelineView=()=>{
  const inScope=(item:{project_id:string|null})=>isCurrent(item)&&(filterProject==='all'||item.project_id===filterProject);
  const tasks=data.tasks.filter(t=>isCurrent(t)&&(filterProject==='all'||t.project_id===filterProject)&&t.status!=='cancelled');
  return <><Header title="Timeline & Gantt" description="See dates and milestones without inventing schedules for undated work." action={<button className="button primary" onClick={()=>open('milestone')}><Plus size={16}/> Milestone</button>}/><div className="toolbar"><select value={filterProject} onChange={e=>setFilterProject(e.target.value)}><option value="all">All projects</option>{data.projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select><button className="button secondary small" onClick={()=>open('dependency')}><GitBranch size={15}/> Add dependency</button></div>{ganttView(tasks, data.milestones.filter(inScope), data.releases.filter(inScope), data.features.filter(inScope))}</>;
 };
 const logView=()=>{
  const logs=[...data.sessions].filter(s=>filterProject==='all'||s.project_id===filterProject).sort((a,b)=>b.created_at.localeCompare(a.created_at));
  return <><Header title="Build log" description="Record real checkpoints so you can resume the next session with confidence." action={<button className="button primary" onClick={()=>open('session')}><Plus size={16}/> End session / checkpoint</button>}/><div className="toolbar"><select value={filterProject} onChange={e=>setFilterProject(e.target.value)}><option value="all">All projects</option>{data.projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select><button className="button secondary small" onClick={()=>open('note')}><Plus size={15}/> Build note</button></div><div className="two-col"><section className="panel"><div className="panel-heading"><h2>Checkpoints</h2><span className="muted">{logs.length} sessions</span></div>{logs.map(s=><article className="log-item" key={s.id}><div className="eyebrow">{projectName(s.project_id)} · {new Date(s.created_at).toLocaleDateString('en-AU')}</div><h3>{s.summary}</h3>{s.next_actions&&<p><strong>Next:</strong> {s.next_actions}</p>}{s.commit_sha&&<small>Commit: {s.commit_sha}</small>}<div className="actions"><button className="button ghost small" onClick={()=>open('session',s as unknown as Record<string,unknown>)}>Edit</button>{data.projects.find(p=>p.id===s.project_id)&&<button className="button ghost small" onClick={()=>void copy(pack(data.projects.find(p=>p.id===s.project_id)!))}>Copy resume pack</button>}</div></article>)}{!logs.length&&<Empty title="No build checkpoints" body="Finish a build session to record exactly what changed."/>}</section><section className="panel"><div className="panel-heading"><h2>Project notes</h2></div>{data.notes.filter(n=>filterProject==='all'||n.project_id===filterProject).sort((a,b)=>b.created_at.localeCompare(a.created_at)).map(n=><article className="log-item" key={n.id}><div className="eyebrow">{projectName(n.project_id)}</div><h3>{n.title}</h3><p className="truncate3 prewrap">{n.content}</p><button className="button ghost small" onClick={()=>open('note',n as unknown as Record<string,unknown>)}>Edit</button></article>)}{!data.notes.length&&<p className="muted">No notes captured yet.</p>}</section></div></>;
 };
 const detailView=()=>{
  if(loading&&!project)return <p role="status">Loading project…</p>;
  if(!project)return <><Header title="Project not found" description="This project may have moved or been deleted."/><Link href="/projects" className="button secondary">Back to projects</Link></>;
  const tasks=scoped(data.tasks), features=scoped(data.features), blockers=scoped(data.blockers), waiting=scoped(data.waiting),sessions=scoped(data.sessions),notes=scoped(data.notes);
  const tabs=[['overview','Overview'],['tasks','Tasks'],['roadmap','Roadmap'],['timeline','Timeline'],['log','Build log'],['decisions','Decisions'],['links','Links & assets'],['files','Files'],['activity','Activity']] as const;
  return <><div className="crumb"><Link href="/projects">Projects</Link><span>/</span>{project.name}</div><Header eyebrow={`${project.category||'PROJECT'} / ${nice(project.lifecycle)}`} title={project.name} description={project.current_focus||project.purpose||'Define the purpose and next action for this project.'} action={<div className="actions"><button className="button secondary" onClick={()=>open('project',project as unknown as Record<string,unknown>)}>Edit project</button><button className="button primary" onClick={()=>open('task',undefined,project.id)}><Plus size={16}/> Add task</button></div>}/><div className="project-statusbar"><ProjectMark project={project} version={projectIcons[project.id]} small/><Badge value={project.lifecycle}/><Badge value={project.verification_state}/><span>Priority: {nice(project.priority)}</span><span>Updated: {new Date(project.updated_at).toLocaleDateString('en-AU')}</span></div><nav className="tabstrip" aria-label="Project sections">{tabs.map(([key,label])=><button key={key} className={projectTab===key?'selected':''} onClick={()=>setProjectTab(key)}>{label}</button>)}</nav>
   {projectTab==='overview'&&<><div className="detail-top"><section className="panel highlight-panel"><div className="eyebrow">NEXT SMALL ACTION</div><h2>{project.next_action||'No next action recorded'}</h2><p className="muted">Make it easy to restart this project weeks from now.</p><div className="actions"><button className="button secondary small" onClick={()=>open('project',project as unknown as Record<string,unknown>)}>Edit action</button><button className="button secondary small" onClick={()=>void copy(pack(project))}><Clipboard size={14}/> Copy Resume Pack</button><button className="button ghost small" onClick={()=>download(`hyper-${project.slug}-resume.md`,pack(project),'text/markdown')}>Download .md</button></div></section><section className="panel"><div className="eyebrow">AT A GLANCE</div><div className="mini-stats"><span><strong>{tasks.filter(t=>!['done','cancelled'].includes(t.status)).length}</strong>Open tasks</span><span><strong>{blockers.filter(b=>b.status!=='resolved').length}</strong>Blockers</span><span><strong>{waiting.filter(w=>w.status==='waiting').length}</strong>Waiting</span><span><strong>{features.filter(f=>f.status==='released').length}/{features.length}</strong>Released features</span></div><p className="muted small-text">Feature releases and task completion are independent states.</p></section></div><div className="two-col top-gap"><section className="panel"><div className="panel-heading"><h2>Current tasks</h2><button className="button ghost small" onClick={()=>open('task',undefined,project.id)}><Plus size={14}/> Add</button></div>{tasks.length?taskRows(tasks.filter(t=>t.status!=='cancelled').slice(0,8)):<Empty title="No tasks yet" body="Capture what is left to do, rather than relying on old chat history."/>}</section><section className="panel" id="checkpoint"><div className="panel-heading"><h2>Last build checkpoint</h2><button className="button ghost small" onClick={()=>open('session',undefined,project.id)}><Plus size={14}/> Add</button></div>{sessions.length?(()=>{const last=[...sessions].sort((a,b)=>b.created_at.localeCompare(a.created_at))[0];return <div className="checkpoint"><small>{new Date(last.created_at).toLocaleDateString('en-AU')}</small><strong>{last.summary}</strong><p><b>Next:</b> {last.next_actions||'Not recorded'}</p><p><b>Known issues:</b> {last.broken||'Not recorded'}</p><p><b>Blockers:</b> {last.blockers||'Not recorded'}</p><p><b>Tests / evidence:</b> {last.tests_evidence||'Not recorded — verification pending'}</p><p><b>Commit:</b> {last.commit_sha||'Not recorded'}</p><button className="button ghost small" onClick={()=>open('session',last as unknown as Record<string,unknown>)}>View / edit checkpoint</button></div>})():<Empty title="No build sessions" body="Save a checkpoint to make handovers accurate."/>}</section></div></>}
   {projectTab==='tasks'&&<section className="panel"><div className="panel-heading"><h2>Tasks <span className="muted">({tasks.length})</span></h2><button className="button secondary small" onClick={()=>open('task',undefined,project.id)}><Plus size={14}/> Add task</button></div>{taskRows(tasks)}</section>}
   {projectTab==='roadmap'&&<div><div className="panel"><div className="panel-heading"><h2>Features</h2><button className="button secondary small" onClick={()=>open('feature',undefined,project.id)}><Plus size={14}/> Add feature</button></div>{features.map(f=><div className="data-row" key={f.id}><div className="data-primary"><strong>{f.title}</strong><small>{f.phase||'No phase'} · {f.acceptance_criteria||'Acceptance not recorded'}</small></div><Badge value={f.status}/><button className="button ghost small" onClick={()=>open('feature',f as unknown as Record<string,unknown>)}>Edit</button></div>)}{!features.length&&<p className="muted">No features captured.</p>}</div><section className="panel top-gap"><div className="panel-heading"><h2>Releases & milestones</h2><div className="actions"><button className="button ghost small" onClick={()=>open('milestone',undefined,project.id)}>+ Milestone</button><button className="button ghost small" onClick={()=>open('release',undefined,project.id)}>+ Release</button></div></div>{scoped(data.releases).map(r=><div className="data-row" key={r.id}><strong>{r.name}</strong><span>{r.target_date?localDate(r.target_date):'No target date'}</span><Badge value={r.status}/><button className="button ghost small" onClick={()=>open('release',r as unknown as Record<string,unknown>)}>Edit</button></div>)}{scoped(data.milestones).map(m=><div className="data-row" key={m.id}><strong>{m.title}</strong><span>{localDate(m.due_date)}</span><Badge value={m.status}/><button className="button ghost small" onClick={()=>open('milestone',m as unknown as Record<string,unknown>)}>Edit</button></div>)}</section></div>}
   {projectTab==='timeline'&&ganttView(tasks.filter(task=>task.status!=='cancelled'),scoped(data.milestones),scoped(data.releases),features)}
   {projectTab==='log'&&<div className="two-col"><section className="panel"><div className="panel-heading"><h2>Build sessions</h2><button className="button ghost small" onClick={()=>open('session',undefined,project.id)}>+ Checkpoint</button></div>{sessions.map(s=><div className="log-item" key={s.id}><small>{new Date(s.created_at).toLocaleDateString('en-AU')}</small><h3>{s.summary}</h3><p>Next: {s.next_actions||missingValue}</p><button className="button ghost small" onClick={()=>open('session',s as unknown as Record<string,unknown>)}>Edit</button></div>)}</section><section className="panel"><div className="panel-heading"><h2>Build notes</h2><button className="button ghost small" onClick={()=>open('note',undefined,project.id)}>+ Note</button></div>{notes.map(n=><div className="log-item" key={n.id}><h3>{n.title}</h3><p className="prewrap">{n.content}</p><button className="button ghost small" onClick={()=>open('note',n as unknown as Record<string,unknown>)}>Edit</button></div>)}</section></div>}
   {projectTab==='decisions'&&<section className="panel"><div className="panel-heading"><h2>Decisions</h2><button className="button secondary small" onClick={()=>open('decision',undefined,project.id)}>+ Decision</button></div>{scoped(data.decisions).map(d=><div className="log-item" key={d.id}><h3>{d.title}</h3><p>{d.rationale}</p><button className="button ghost small" onClick={()=>open('decision',d as unknown as Record<string,unknown>)}>Edit</button></div>)}{!scoped(data.decisions).length&&<p className="muted">Record why choices were made, not just what changed.</p>}</section>}
   {projectTab==='files'&&<ProjectFiles key={project.id} project={project} signedIn={account?.mode==='account'} onIconChange={refreshIcons}/>}
   {projectTab==='activity'&&<section className="panel"><h2>Recent activity</h2>
    {[...tasks,...features,...notes,...sessions,...scoped(data.decisions)].map(item=>({id:item.id,label:'title' in item?item.title:item.summary,date:'updated_at' in item?item.updated_at:item.created_at})).sort((a,b)=>b.date.localeCompare(a.date)).map(item=><div className="data-row" key={item.id}><strong>{item.label}</strong><time dateTime={item.date}>{localDate(item.date)}</time></div>)}
    {!tasks.length&&!features.length&&!notes.length&&!sessions.length&&!scoped(data.decisions).length&&<p className="muted">No activity recorded.</p>}
   </section>}
   {projectTab==='links'&&<section className="panel"><div className="panel-heading"><h2>Links & handovers</h2></div><div className="link-list">{[['GitHub',project.repository_url],['Website',project.site_url],['Conversation',project.chat_url],['Documentation',project.docs_url],['Assets',project.assets_url]].map(([name,url])=><div key={name}><span>{name}</span>{url&&isSafeLink(url)?<a href={url} target="_blank" rel="noopener noreferrer">{url} <ExternalLink size={14}/></a>:<span className="muted">Not linked</span>}</div>)}</div><div className="actions top-gap"><button className="button secondary" onClick={()=>void copy(pack(project))}><Clipboard size={15}/> Copy Resume Pack</button><button className="button primary" onClick={()=>download(`${project.slug}-resume.md`,pack(project),'text/markdown')}><Download size={15}/> Download handover</button></div><p className="muted small-text top-gap">The handover is assembled from your saved records, not inferred from inaccessible chats or deployments.</p></section>}
  </>;
 };
 const previewCandidateText=async(raw:string,source:string)=>{
  setError('');setCandidateRows([]);setSelectedCandidates([]);
  if(!raw.trim())return;
  try {
   const bytes=new TextEncoder().encode(raw);
   if(bytes.length>2_000_000)throw new Error('Import preview maximum is 2 MB.');
   const digest=await crypto.subtle.digest('SHA-256',bytes);
   const candidates=/^\s*[\[{]/.test(raw)?JSON.parse(raw):parseCsv(raw);
   if(!Array.isArray(candidates)||!candidates.every(c=>typeof c==='object'&&c!==null&&!Array.isArray(c)))throw new Error('Expected CSV or an array of project records.');
   const current=await readWorkspace();
   const rows=previewCandidates(candidates,current.projects);
   if(!rows.length)throw new Error('No projects were found in this file.');
   setCandidateChecksum(Array.from(new Uint8Array(digest)).map(x=>x.toString(16).padStart(2,'0')).join(''));
   setCandidateSource(source);setCandidateRows(rows);
   setSelectedCandidates(rows.flatMap((row,index)=>row.preview_status==='unverified_candidate'?[index]:[]));
  } catch(e){setError(e instanceof Error?e.message:'Could not read candidate list.');}
 };
 const handleImportFile=async(file?:File)=>{
  if(!file)return;
  try {
   if(file.size>2_000_000)throw new Error('Import preview maximum is 2 MB.');
   await previewCandidateText(await file.text(),file.name);
  } catch(e){setCandidateRows([]);setSelectedCandidates([]);setError(e instanceof Error?e.message:'Could not read candidate file.');}
 };
 const importReviewedCandidates=async()=>{
  const chosen=selectedCandidates.map(index=>candidateRows[index]);
  if(!chosen.length||saving)return;
  setSaving(true);setError('');
  try{
   const result=await importCandidateRows(chosen,candidateSource,candidateChecksum+':'+[...selectedCandidates].sort((a,b)=>a-b).join(','));
   await loadData();setCandidateRows([]);setCandidateText('');
   setMessage(result.alreadyImported?'This exact candidate file was previously imported. No duplicates created.':`${result.added} unverified projects added, ${result.skipped} skipped. Provenance recorded.`);
  }catch(e){setError(e instanceof Error?e.message:'Candidate import failed.');}
  finally{setSaving(false);}
 };
 const previewBackupText=async(raw:string,source:string)=>{
  setError('');setBackup(null);
  try {
   if(new Blob([raw]).size>25*1024*1024)throw new Error('Backup exceeds the 25 MB limit.');
   const incoming=parseBackup(raw);
   const reviewed=await readWorkspace();
   const {changes}=previewBackupMerge(reviewed,incoming);
   setBackup({file:source,incoming,reviewed,changes});
  } catch(e){setError(e instanceof Error?e.message:'Could not review backup.');}
 };
 const inspectBackup=async(file?:File)=>{
  if(!file)return;
  try {
   if(file.size>25*1024*1024)throw new Error('Backup exceeds the 25 MB limit.');
   await previewBackupText(await file.text(),file.name);
  } catch(e){setBackup(null);setError(e instanceof Error?e.message:'Could not read backup file.');}
 };
 const applyBackup=async()=>{
  if(!backup||saving)return;
  setSaving(true);setError('');
  try {
   await mergeWorkspace(backup.incoming,backup.reviewed);
   setBackup(null);setBackupText('');await loadData();
   setMessage('Backup imported. Existing versions were preserved.');
  } catch(e){setError(e instanceof Error?e.message:'Could not import backup.');}
  finally{setSaving(false);}
 };
 useEffect(()=>{
  if(account?.mode!=='account')return;
  let active=true;
  const interval=window.setInterval(()=>{
   if(document.visibilityState==='visible') {
    if(active)void loadData();
   }
  },30000);
  return ()=>{active=false;window.clearInterval(interval);};
 },[account?.mode,loadData]);

 const changeAccount=async (form?: FormData)=>{
  setAccountBusy(true);setError('');setMessage('');
  try{
   if(!form)await signOutOfWorkspace();
   else {
    const email=String(form.get('email')??'');
    if(accountForm==='forgot'){
     await requestWorkspacePasswordReset(email);
     setMessage('If an account uses that email, a password reset link will arrive shortly. Check spam too.');
     return;
    }
    const password=String(form.get('password')??'');
    if(accountForm==='create'){
     await createWorkspaceAccount(email,password);
     setAccountForm('sign-in');
     setMessage('If your account is new, check your email to confirm it. Then sign in here.');
     return;
    }
    await signInToWorkspace(email,password);
   }
   window.location.reload();
  }catch(e){
   setError(e instanceof Error?e.message:'Could not update your account session.');
  }finally{
   setAccountBusy(false);
  }
 };

 const completePasswordReset=async(form:FormData)=>{
  setAccountBusy(true);setError('');setMessage('');
  try{
   const password=String(form.get('password')??'');
   const confirm=String(form.get('confirmPassword')??'');
   const validationError=validateRecoveryPasswords(password,confirm);
   if(validationError){setError(validationError);return;}
   if(!recoveryToken){setError('This reset link is invalid or has expired. Request another email.');return;}
   await resetWorkspacePassword(recoveryToken,password);
   setRecoveryToken(null);
   setAccountForm('sign-in');
   setMessage('Your password has been changed. Sign in with the new password.');
  }catch(e){setError(e instanceof Error?e.message:'Could not reset your password.');}
  finally{setAccountBusy(false);}
 };

 const reviewDeviceWorkspace=async()=>{
  setError('');setBackup(null);
  try {
   const incoming=await readDeviceWorkspace();
   const reviewed=await readWorkspace();
   const {changes}=previewBackupMerge(reviewed,incoming);
   setBackup({file:'Workspace on this device',incoming,reviewed,changes});
  }catch(e){setError(e instanceof Error?e.message:'Could not read this device’s workspace.');}
 };

 const settingsView=()=>{
  return <><Header title="Settings & data" description="Manage account sync, workspace preferences and backups."/>
  <div className="two-col"><section className="panel"><div className="eyebrow">WORKSPACE</div><h2>Account sync</h2>
   {recoveryToken?<form className="paste-import account-form" onSubmit={event=>{event.preventDefault();void completePasswordReset(new FormData(event.currentTarget));}}>
    <p>Set a new password for your Hyper account. Your projects and records will remain in your workspace.</p>
    <PasswordField name="password" label="New password" autoComplete="new-password" minLength={8}/>
    <PasswordField name="confirmPassword" label="Confirm new password" autoComplete="new-password" minLength={8}/>
    <div className="actions"><button className="button primary small" type="submit" disabled={accountBusy}>{accountBusy?'Updating…':'Update password'}</button>
     <button className="button secondary small" type="button" onClick={()=>{setRecoveryToken(null);setAccountForm('forgot');}}>Request another link</button></div>
   </form>:account?.mode==='account'?<>
    <p>Signed in{account.email?` as ${account.email}`:''}. Changes save to your account.</p>
    {account.userId&&<MasterAvatar key={account.userId} userId={account.userId}/>}
    <div className="actions">
     <button className="button primary small" disabled={accountBusy||saving} onClick={()=>void reviewDeviceWorkspace()}>Review records from this device</button>
     <button className="button secondary small" disabled={accountBusy||saving} onClick={()=>void changeAccount()}>Sign out</button>
    </div>
    <p className="muted small-text">The review appears under Export and restore. Any records already in your account keep their existing versions.</p>
   </>:account?.configured?<form key={accountForm} className="paste-import account-form" onSubmit={event=>{event.preventDefault();void changeAccount(new FormData(event.currentTarget));}}>
    <p>{accountForm==='create'?'Create an account with the email you use for Jesicat Platform. Confirm the email before signing in.':accountForm==='forgot'?'Enter your account email address and we will send a password reset link.':'Sign in to open the same workspace on your other devices.'}</p>
    <label>Email<input type="email" name="email" autoComplete="username" required/></label>
    {accountForm!=='forgot'&&<PasswordField name="password" label="Password" autoComplete={accountForm==='create'?'new-password':'current-password'} minLength={accountForm==='create'?8:undefined}/>}
    <div className="actions">
     <button className="button primary small" disabled={accountBusy||saving} type="submit">{accountBusy?'Please wait…':accountForm==='create'?'Create account':accountForm==='forgot'?'Send reset link':'Sign in'}</button>
     {accountForm==='sign-in'?<><button className="button secondary small" type="button" disabled={accountBusy} onClick={()=>setAccountForm('create')}>Create account</button><button className="button ghost small" type="button" disabled={accountBusy} onClick={()=>setAccountForm('forgot')}>Forgot password?</button></>:<button className="button secondary small" type="button" disabled={accountBusy} onClick={()=>setAccountForm('sign-in')}>Back to sign in</button>}
    </div>
   </form>:<p>{account?'Account sync is awaiting setup. You can keep working on this device.':'Checking workspace access…'}</p>}
   {account?.mode==='device'&&<p className="muted small-text">This workspace is saved in this browser. Export a backup to keep a copy outside the browser.</p>}
   <div className="settings-row"><span>Time zone</span><select aria-label="Time zone" value={timeZone} onChange={e=>savePreference('time_zone',e.target.value)}>{dateOptions.map(zone=><option key={zone}>{zone}</option>)}</select></div>
   <div className="settings-row"><span>Appearance</span><select aria-label="Appearance" value={theme} onChange={e=>savePreference('theme',e.target.value)}><option value="dark">Dark</option><option value="light">Light</option></select></div>
   <div className="settings-row"><span>Default project view</span><select aria-label="Default project view" value={defaultProjectView} onChange={e=>savePreference('project_view',e.target.value)}>{projectViews.map(option=><option key={option.value} value={option.value}>{option.label}</option>)}</select></div>
   <div className="settings-row"><span>Storage</span><strong>{account?.mode==='account'?'Account workspace':account?'This device':'Checking…'}</strong></div>
   {account?.mode==='account'&&<div className="settings-row"><span>Last checked server revision</span><strong>{loading?'Checking…':account.revision??'No saved workspace'}</strong><button className="button secondary small" disabled={loading||saving} onClick={()=>void loadData()}>Refresh sync status</button></div>}
  </section><section className="panel"><div className="eyebrow">PORTABLE BACKUP</div><h2>Export and restore</h2>
   <p>Save a versioned, downloadable Hyper JSON backup. Keep a secure copy somewhere outside this browser after each important work session.</p>
   <div className="actions"><button className="button primary" onClick={()=>download('hyper-backup-'+today+'.json',JSON.stringify(makeBackup(data),null,2),'application/json')}><Download size={15}/> Export full backup</button>
    <label className="button secondary file-button">Review Hyper backup<input aria-label="Review Hyper backup" type="file" accept=".json,application/json" onChange={e=>{void inspectBackup(e.target.files?.[0]);e.target.value='';}}/></label></div>
   <p className="muted small-text top-gap">Review additions, duplicates and conflicts before importing. Existing records are preserved.</p>
   <details className="paste-import top-gap">
    <summary>Copy or paste backup JSON</summary>
    <button className="button secondary small" onClick={()=>void copy(JSON.stringify(makeBackup(data)))}>Copy workspace backup</button>
    <button className="button secondary small" onClick={()=>{try{setBackupText(JSON.stringify(makeBackup(data),null,2));setBackup(null);setMessage('Backup JSON is ready below. Save it securely before changing records.');}catch(error){setError(error instanceof Error?error.message:'Could not prepare backup.');}}}>Show workspace backup</button>
    <label>Backup JSON<textarea rows={4} value={backupText} onChange={event=>{setBackupText(event.target.value);setBackup(null);}}/></label>
    <button className="button secondary small" disabled={!backupText.trim()} onClick={()=>void previewBackupText(backupText,'Pasted Hyper backup')}>Review pasted backup</button>
   </details>
   {backup&&<div className="import-preview">
    <h3>{backup.file}</h3>
    {backup.changes.length?<ul>{backup.changes.map(change=><li key={change.collection}>{nice(change.collection)} · {change.added} new · {change.duplicates} identical · {change.conflicts} conflicting</li>)}</ul>:<p>This is a valid empty backup.</p>}
    <div className="actions"><button className="button primary small" disabled={saving||!backup.changes.some(change=>change.added)} onClick={()=>void applyBackup()}>Import new records</button><button className="button secondary small" onClick={()=>setBackup(null)}>Close preview</button></div>
   </div>}
  </section></div>
  <section className="panel top-gap"><div className="eyebrow">HISTORICAL RECORDS</div><h2>Import projects</h2>
   <p>Review projects from CSV or JSON. Existing names and known aliases are skipped. New entries are marked unverified.</p>
   <div className="import-controls"><label className="button secondary file-button">Choose candidate CSV / JSON<input aria-label="Choose candidate CSV or JSON" type="file" accept=".csv,.json" onChange={e=>void handleImportFile(e.target.files?.[0])}/></label>
    <span className="muted small-text">Original roadmap and seed CSV are included privately in the source package.</span></div>
   <details className="paste-import">
    <summary>Paste project list</summary>
    <label>Project CSV or JSON<textarea rows={5} value={candidateText} onChange={event=>{setCandidateText(event.target.value);setCandidateRows([]);setSelectedCandidates([]);}}/></label>
    <button className="button secondary small" disabled={!candidateText.trim()} onClick={()=>void previewCandidateText(candidateText,'Pasted portfolio inventory')}>Review pasted projects</button>
   </details>
   {candidateRows.length>0&&<div className="import-preview"><div className="panel-heading"><h3>Import preview · {candidateRows.length} rows</h3>
    <button className="button primary small" disabled={saving||!selectedCandidates.length} onClick={()=>void importReviewedCandidates()}>{saving?'Importing…':`Import ${selectedCandidates.length} projects`}</button></div>
    {candidateRows.map((r,i)=><div className="data-row" key={i}><input type="checkbox" aria-label={'Import '+String(r.canonical_name||'Unnamed')} disabled={r.preview_status!=='unverified_candidate'} checked={selectedCandidates.includes(i)} onChange={e=>setSelectedCandidates(previous=>e.target.checked?[...previous,i]:previous.filter(index=>index!==i))}/><div className="data-primary"><strong>{String(r.canonical_name||'Unnamed')}</strong><small>{String(r.category||'')}</small></div><Badge value={String(r.preview_status||'unverified_candidate')}/></div>)}
</div>}
   <p className="muted small-text top-gap">Quest HQ proprietary JSON requires a separate, schema-aware importer. This candidate importer intentionally does not claim historic work is completed.</p>
  </section></>;
 };
 const attentionCount=data.blockers.filter(b=>b.status!=='resolved').length+data.waiting.filter(w=>w.status==='waiting').length;
 return <div className="app-shell" data-theme={theme}>
 <aside id="workspace-sidebar" className={`sidebar ${menuOpen?'open':''}`}>
  <Link href="/" className="brand" onClick={()=>setMenuOpen(false)}>
   <NeonIcon name="mark" size={45} className="logo-emblem"/>
   <span>HYPER<small>PROJECT COMMAND</small></span>
  </Link>
  <nav aria-label="Main navigation">
   {nav.map(item=>{
    const active=view===item.view||(view==='project'&&item.view==='projects');
    return <Link key={item.href} href={item.href} className={`nav-link${active?' active':''}`}
     aria-current={active?'page':undefined} onClick={()=>setMenuOpen(false)}>
     <NeonIcon name={item.view==='mistress'?'actions':item.view==='integrations'?'settings':item.view} size={28} className="nav-art"/>
     {item.name}
     {workspaceReady&&item.view==='attention'&&attentionCount>0&&<span className="nav-count">{attentionCount}</span>}
    </Link>;
   })}
  </nav>
  <div className="sidebar-bottom">
   <div className="side-health"><span className="pulse-dot"/><div><strong>{loadError?'Workspace unavailable':loading?'Checking workspace':account?.mode==='account'?'Account workspace':account?'Device workspace':'Checking workspace'}</strong><small>{loadError?'Retry to restore access':loading?'Checking access':account?.mode==='account'?'Account sync enabled':account?'Saved on this device':'Loading records'}</small></div></div>
   <a className="nav-link" href="/reset.html">Life Reset</a>
   <Link href="/settings" className="nav-link logout" onClick={()=>setMenuOpen(false)}><Download size={18}/> Back up data</Link>
  </div>
  <button className="icon-button sidebar-close" aria-label="Close navigation" onClick={()=>setMenuOpen(false)}><X size={20}/></button>
 </aside>
 <div className="main-column"><div className="topbar"><button className="icon-button mobile-menu" aria-label="Open navigation" aria-expanded={menuOpen} aria-controls="workspace-sidebar" onClick={()=>setMenuOpen(v=>!v)}><Menu size={21}/></button><div className="topbar-breadcrumb">HYPER <span>/</span> {view==='project'?(project?.name||'Project'):nav.find(n=>n.view===view)?.name}</div><div className="topbar-right"><span className="connection"><span className="pulse-dot"/> {loadError?'Unavailable':loading?'Checking workspace':account?.mode==='account'?'Account sync':account?'This device':'Checking workspace'}</span><button className="icon-button" title="Refresh" aria-label="Refresh records" onClick={()=>void loadData()}><RefreshCw size={17} className={loading?'spin':''}/></button><button className="button primary small" disabled={!workspaceReady||loading||saving} onClick={()=>open('task',undefined,project?.id)}><Plus size={16}/> <span>Capture</span></button></div></div><main className="content">{workspaceReady&&isAccessibilityLab(data)&&<div className="notice" role="status"><AlertCircle size={16}/>Hyper Accessibility Lab: synthetic test records only. Do not enter real data.</div>}{error&&<div className="notice error" role="alert"><AlertCircle size={16}/>{error}<button className="icon-button" aria-label="Dismiss error" onClick={()=>setError('')}><X size={15}/></button></div>}{message&&<div className="notice success" role="status"><CheckCircle2 size={16}/>{message}<button className="icon-button" aria-label="Dismiss notice" onClick={()=>setMessage('')}><X size={15}/></button></div>}{loading&&<div className="loading-line"/>}{!workspaceReady?<section className="panel" aria-busy={loading}><h1>{loadError?'Workspace unavailable':'Loading your workspace'}</h1><p role={loadError?'alert':'status'}>{loadError||'Checking account access before displaying records.'}</p>{loadError&&<><button className="button primary" onClick={()=>void loadData()} disabled={loading}>Retry workspace</button><p className="muted">No records are displayed or editable until access is verified. Your saved records have not been replaced.</p></>}</section>:<>{view==='home' &&dashboard()}{view==='projects'&&projectsView()}{view==='project'&&detailView()}{view==='board'&&boardView()}{view==='attention'&&attentionView()}{view==='roadmap'&&roadmapView()}{view==='timeline'&&timelineView()}{view==='log'&&logView()}{view==='settings'&&settingsView()}{view==='integrations'&&<IntegrationRegister records={data.integrations} accountReady={account?.mode==='account'} loading={loading} projects={data.projects.map(p=>p.name)} refresh={loadData}/>}{view==='mistress'&&<><Header title="Mistress" description="Your general to-do list."/><Checklist list="mistress" items={data.checklist} projects={data.projects} onError={setError}/></>}</>}</main></div>
 {workspaceReady&&<SideQuests data={data} ready={!loading} onUpdate={setData}/>}
 {workspaceReady&&modal&&<div className="modal-scrim" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)setModal(null)}}><dialog className="modal" ref={modalDialog} onCancel={()=>setModal(null)} aria-label={`${editId?'Edit':'Create'} ${modal}`}><div className="modal-title"><div><div className="eyebrow">HYPER / QUICK CAPTURE</div><h2>{editId?'Edit':'New'} {nice(modal)}</h2></div><button className="icon-button" aria-label="Close form" onClick={()=>setModal(null)}><X size={20}/></button></div><form onSubmit={e=>void submitModal(e)}><div className="form-fields">{fields().map(f=><label key={f.key} className={f.type==='textarea'?'full':''}>{f.type==='checkbox'?<span className="checkbox-wrap"><input aria-label={f.label} type="checkbox" checked={Boolean(draft[f.key])} onChange={e=>change(f.key,e.target.checked)}/>{f.label}</span>:<>{f.label}{f.type==='textarea'?<textarea aria-label={f.label} rows={4} required={f.required} value={String(draft[f.key]??'')} onChange={e=>change(f.key,e.target.value)} />:f.type==='multiselect'?<select aria-label={f.label} multiple value={Array.isArray(draft[f.key])?draft[f.key] as string[]:[]} onChange={e=>change(f.key,Array.from(e.target.selectedOptions,option=>option.value))}>{f.options?.map(opt=><option key={opt.value} value={opt.value}>{opt.label}</option>)}</select>:f.type==='select'?<select aria-label={f.label} required={f.required} value={String(draft[f.key]??f.options?.[0]?.value??'')} onChange={e=>change(f.key,e.target.value)}>{f.options?.map(opt=><option key={opt.value} value={opt.value}>{opt.label}</option>)}</select>:<input aria-label={f.label} required={f.required} type={f.type==='date'?'date':f.type==='url'?'url':'text'} value={String(draft[f.key]??'')} onChange={e=>change(f.key,e.target.value)}/>}</>}{f.hint&&<small>{f.hint}</small>}</label>)}</div>{error&&<div className="notice error" role="alert">{error}{/changed|refresh|reload/i.test(error)&&<button type="button" className="button secondary small" onClick={()=>{setModal(null);setError('');void loadData();}}>Close and refresh</button>}</div>}<div className="modal-footer">{editId&&<button type="button" className="button ghost danger-text" onClick={async()=>{if(editId&&modal){if(await remove(tableMap[modal],editId))setModal(null);}}}><Trash2 size={15}/> Delete</button>}<button className="button secondary" type="button" onClick={()=>setModal(null)}>Cancel</button><button className="button primary" type="submit" disabled={saving||loading}>{saving?'Saving…':'Save record'} <Check size={16}/></button></div></form></dialog></div>}</div>;
}

