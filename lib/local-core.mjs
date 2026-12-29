/** Pure Hyper local-first state operations, deliberately independent of a cloud provider. */
import { validateQuestItem, validateQuestSettings, applyQuestAction } from './side-quests.mjs';
import { previewCandidates, wouldCreateCycle } from './logic.mjs';

export const COLLECTION_KEYS = Object.freeze([
  'projects','tasks','features','blockers','waiting','notes','sessions','decisions',
  'milestones','releases','dependencies','links','tags','project_tags','feature_tasks',
  'activity_events','imports','source_mappings','user_preferences','checklist','integrations','quest_settings'
]);
export const TABLE_COLLECTION = Object.freeze({
  integrations:'integrations',projects:'projects',tasks:'tasks',features:'features',blockers:'blockers',
  waiting_items:'waiting',build_notes:'notes',build_sessions:'sessions',
  decisions:'decisions',milestones:'milestones',releases:'releases',
  task_dependencies:'dependencies',links:'links',tags:'tags',
  project_tags:'project_tags',feature_tasks:'feature_tasks',activity_events:'activity_events',
  imports:'imports',source_mappings:'source_mappings',user_preferences:'user_preferences'
});
export const createEmptyWorkspace = () => Object.fromEntries(COLLECTION_KEYS.map(k=>[k,[]]));
const validObject = v => v && typeof v==='object' && !Array.isArray(v);
const uuid = () => crypto.randomUUID();
const projectSlug = (name,id) => (String(name).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'project')+'-'+id.slice(0,8);
const validDate = value => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(value);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0,10) === value;
};
const taskStatuses = new Set(['backlog','ready','in_progress','blocked','waiting','review','done','cancelled']);
export function validateWorkspace(data) {
  if(!validObject(data)) throw new Error('Backup data must be an object.');
  const clean = {};
  for(const key of COLLECTION_KEYS) {
    const records = data[key] ?? [];
    if(!Array.isArray(records))throw new Error(`Backup field ${key} must be a list.`);
    if(records.length>50000)throw new Error(`Backup collection ${key} is unexpectedly large.`);
    const ids = new Set();
    clean[key] = records.map((row,index)=>{
      if(!validObject(row))throw new Error(`Invalid ${key} record at index ${index}.`);
      const id = key==='user_preferences' && !row.id && typeof row.user_id==='string' ? row.user_id : row.id;
      if(typeof id !== 'string'||!id)throw new Error(`Record in ${key} has no ID.`);
      if(ids.has(id))throw new Error(`Repeated ID in ${key}: ${id}`);
      ids.add(id);
      return {...row,id};
    });
  }
  for (const [key,field] of Object.entries({projects:'name',tasks:'title',features:'title',blockers:'title',waiting:'title',notes:'title',sessions:'summary',decisions:'title',milestones:'title',releases:'name'})) {
    for (const record of clean[key]) {
      if (typeof record[field] !== 'string' || !record[field].trim()) throw new Error(`Missing ${field} in ${key}.`);
      for (const date of ['start_date','due_date','target_date','follow_up_date','requested_at']) {
        if (record[date] != null && record[date] !== '' && !validDate(record[date])) throw new Error(`Invalid ${date} in ${key}.`);
      }
      if (record.start_date && record.due_date && record.start_date > record.due_date) {
        throw new Error('Start date must be on or before the due date.');
      }
    }
  }
  // The register holds metadata only, never secret values or arbitrary extra fields.
  const integrationFields = new Set(['id','user_id','created_at','updated_at','name','category','status','description','docs','targets','login_url','username','organisation','auth_method','credential_ref','environment','env_names','endpoint','provider_id','quota','cost','licence','verified','next_action','notes','connection_status']);
  for (const entry of clean.integrations) {
    if (!['name','category','status'].every(key => typeof entry[key] === 'string' && entry[key].trim())) throw new Error('Integration name, category and status are required.');
    if (!['research','setup','configured','testing','active','blocked','deprecated','verify','existing'].includes(entry.status)) throw new Error('Invalid integration status.');
    for (const [key,value] of Object.entries(entry)) {
      if (!integrationFields.has(key) || typeof value !== 'string' || value.length > 8000) throw new Error('Unsupported integration field. Keep credentials in a separate vault.');
      if (['docs','login_url','endpoint'].includes(key) && value) {
        let url; try { url = new URL(value); } catch { throw new Error('Use a valid HTTPS URL.'); }
        if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) throw new Error('Use an HTTPS URL without credentials, query strings or fragments.');
      }
      if (key === 'env_names' && value && !value.split(/[\s,;]+/).filter(Boolean).every(name => /^[A-Z_][A-Z0-9_]*$/.test(name))) throw new Error('Environment variable names only; do not enter values.');
    }
  }
  for (const task of clean.tasks) {
    task.status ??= 'backlog';
    task.priority ??= 'medium';
    task.position ??= 0;
    if (!taskStatuses.has(task.status) || !Number.isFinite(task.position)) throw new Error('Invalid task status or position.');
  }
  for (const item of clean.checklist) {
    if (typeof item.title !== 'string' || !item.title.trim() || item.title.length > 240 ||
        typeof item.done !== 'boolean' || !['quick', 'mistress','blockers','buy','groceries','irl','inbox'].includes(item.list)) {
      throw new Error('Invalid checklist item.');
    }
    validateQuestItem(item);
  }
  for (const settings of clean.quest_settings) validateQuestSettings(settings);
  const projects = new Set(clean.projects.map(p=>p.id));
  const tasks = new Set(clean.tasks.map(t=>t.id));
  for(const p of clean.projects) {
    if(typeof p.slug!=='string'||!p.slug.trim())throw new Error(`Project ${p.name} has no slug.`);
  }
  if(new Set(clean.projects.map(p=>p.slug)).size!==clean.projects.length)throw new Error('Duplicate project slugs in backup.');
  for(const key of ['tasks','features','blockers','waiting','notes','sessions','decisions','milestones','releases','links','project_tags','activity_events']) {
    for(const record of clean[key]) {
      if(record.project_id != null && record.project_id !== '' && !projects.has(record.project_id))
        throw new Error(`Unknown project for ${key} record ${record.id}.`);
    }
  }
  const features=new Set(clean.features.map(f=>f.id));
  const releases=new Map(clean.releases.map(r=>[r.id,r]));
  const tags=new Set(clean.tags.map(t=>t.id));
  for(const rec of [...clean.blockers,...clean.waiting])if(rec.task_id && !tasks.has(rec.task_id))throw new Error('Attention item has missing task.');
  for(const rec of clean.feature_tasks)if(!features.has(rec.feature_id)||!tasks.has(rec.task_id))throw new Error('Feature-task link has a missing reference.');
  for(const rec of clean.project_tags)if(!tags.has(rec.tag_id))throw new Error('Project-tag link has a missing tag.');
  for(const rec of clean.features) {
    if(rec.release_id && releases.get(rec.release_id)?.project_id !== rec.project_id) {
      throw new Error('Choose a release from the same project as the feature.');
    }
  }
  const featureMap = new Map(clean.features.map(feature => [feature.id,feature]));
  const featureEdges = [];
  for (const feature of clean.features) {
    const prerequisites = feature.prerequisite_ids ?? [];
    if (!Array.isArray(prerequisites) || new Set(prerequisites).size !== prerequisites.length) {
      throw new Error('Invalid or repeated feature dependencies.');
    }
    for (const prerequisiteId of prerequisites) {
      const prerequisite=featureMap.get(prerequisiteId);
      if (!prerequisite || prerequisite.project_id !== feature.project_id) {
        throw new Error('Feature dependencies must belong to the same project.');
      }
      featureEdges.push({task_id:feature.id,depends_on_task_id:prerequisiteId});
    }
  }
  for (const edge of featureEdges) {
    if (wouldCreateCycle(featureEdges,edge.task_id,edge.depends_on_task_id)) {
      throw new Error('Feature dependency cycle.');
    }
  }
  for(const record of clean.dependencies) {
    if(!tasks.has(record.task_id)||!tasks.has(record.depends_on_task_id))throw new Error('Dependency has a missing task.');
  }
  for(const dep of clean.dependencies){
    if(wouldCreateCycle(clean.dependencies.filter(d=>d.id!==dep.id),dep.task_id,dep.depends_on_task_id))
      throw new Error('Dependency cycle found in backup.');
  }
  return clean;
}
export function parseBackup(raw) {
  const input=typeof raw==='string'?JSON.parse(raw):raw;
  if(!validObject(input)||input.format!=='hyper-export'||input.version!==1)
    throw new Error('Unsupported backup. Choose a Hyper JSON export (format hyper-export, version 1).');
  return validateWorkspace(input.data);
}
export function makeBackup(data) {
  return {format:'hyper-export',version:1,app:'hyper',storage:'indexeddb',exported_at:new Date().toISOString(),data:validateWorkspace(data)};
}
/** Compare the actual record reviewed by the user, not the revision of a later GET. */
export function assertReviewedRecord(data, table, id, reviewed) {
  const key = TABLE_COLLECTION[table];
  const current = key && data[key]?.find(record => record.id === id);
  if (!current || !reviewed || JSON.stringify(current) !== JSON.stringify(reviewed))
    throw new Error('This record changed since you opened it. Refresh, close this edit and review the latest record before trying again.');
}
export function upsertSnapshot(data, table, values, existingId) {
  const key=TABLE_COLLECTION[table];if(!key)throw new Error(`Unsupported collection: ${table}`);
  if(!validObject(values))throw new Error('Invalid record.');
  const next=validateWorkspace(data);
  const original=existingId?next[key].find(x=>x.id===existingId):null;
  if(existingId&&!original)throw new Error(`Record not found: ${existingId}`);
  const now=new Date().toISOString();
  const record={...(original||{}),...values,id:original?.id||uuid(),user_id:'local-owner',created_at:original?.created_at||now,updated_at:now};
  if(Object.hasOwn(record,'project_id')&&record.project_id==='')record.project_id=null;
  if(table==='projects') {
    if(!String(record.name||'').trim())throw new Error('Project name is required.');
    record.slug ??= projectSlug(record.name,record.id);
    record.lifecycle ??= 'idea';record.verification_state ??= 'unverified';record.priority ??= 'medium';
  }
  if(table==='tasks') {if(!String(record.title||'').trim())throw new Error('Task title required.');record.status??='backlog';record.priority??='medium';record.position??=0;}
  if(table==='task_dependencies') {
    if(next.dependencies.some(d=>d.task_id===record.task_id&&d.depends_on_task_id===record.depends_on_task_id&&d.id!==record.id))throw new Error('Dependency already exists.');
    if(wouldCreateCycle(next.dependencies.filter(d=>d.id!==record.id),record.task_id,record.depends_on_task_id))throw new Error('Dependency cycle rejected.');
  }
  const index=next[key].findIndex(x=>x.id===record.id);
  if(index>=0)next[key][index]=record;else next[key].push(record);
  return validateWorkspace(next);
}
export function deleteSnapshot(data,table,id){
  const key=TABLE_COLLECTION[table];if(!key)throw new Error('Unsupported collection.');
  const next=validateWorkspace(data);
  if(key==='projects') {
    const dependents=['tasks','features','blockers','waiting','notes','sessions','decisions','milestones','releases','links','project_tags','activity_events'].some(k=>next[k].some(r=>r.project_id===id));
    if(dependents)throw new Error('Project has linked records. Delete or reassign them before deleting this project.');
  }
  if(key==='tasks') {
    if(next.dependencies.some(d=>d.task_id===id||d.depends_on_task_id===id)||next.feature_tasks.some(d=>d.task_id===id)||[...next.blockers,...next.waiting].some(d=>d.task_id===id))throw new Error('Remove task dependencies and linked records before deleting this task.');
  }
  if(key==='features' && (next.feature_tasks.some(d=>d.feature_id===id) || next.features.some(f=>f.prerequisite_ids?.includes(id)))) {
    throw new Error('Remove links and dependencies to this feature before deleting it.');
  }
  if(key==='releases' && next.features.some(f=>f.release_id===id))throw new Error('Unlink features before deleting this release.');
  if(key==='tags' && next.project_tags.some(d=>d.tag_id===id))throw new Error('Unlink project tags before deletion.');
  next[key]=next[key].filter(r=>r.id!==id);
  return next;
}
export function importCandidatesSnapshot(data, rows, sourceName, checksum) {
  const next=validateWorkspace(data);
  if(!Array.isArray(rows))throw new Error('Candidate rows must be a list.');
  if(next.imports.some(x=>x.checksum===checksum))return {data:next,added:0,skipped:rows.length,alreadyImported:true};
  const importId=uuid(),now=new Date().toISOString();let added=0;
  for(const entry of previewCandidates(rows,next.projects)){
    if(entry.preview_status!=='unverified_candidate')continue;
    const name=entry.canonical_name;
    const id=uuid();
    const slug=projectSlug(name,id);
    const repo=String(entry.candidate_repo||'');
    const site=String(entry.candidate_site_url||'');
    next.projects.push({id,user_id:'local-owner',name,slug,category:String(entry.category||'')||null,purpose:null,description:String(entry.description||'').trim()||null,known_aliases:String(entry.known_aliases||'').trim(),
      lifecycle:'untriaged',priority:'medium',verification_state:'unverified',next_action:String(entry.next_action||'').trim()||'Verify project status and next action',
      repository_url:/^Jesi-Jemison\/[a-z\d._-]+$/i.test(repo)?`https://github.com/${repo}`:null,
      site_url:/^https?:\/\//i.test(site)?site:null,risk_summary:null,created_at:now,updated_at:now});
    next.source_mappings.push({id:uuid(),user_id:'local-owner',import_id:importId,external_id:name,source_label:String(entry.source||sourceName),entity_type:'project',target_id:id,provenance:'unverified_candidate'});
    added++;
  }
  next.imports.push({id:importId,user_id:'local-owner',source_name:sourceName,checksum,status:'completed',inserted_count:added,skipped_count:rows.length-added,created_at:now,details:{kind:'candidate_csv_or_json',verification:'unverified'}});
  return {data:validateWorkspace(next),added,skipped:rows.length-added,alreadyImported:false};
}

// The fixture label is a UI/data-mixing safeguard, not an authorization boundary.
export const isAccessibilityLab = data => data.projects.some(project => project.id === 'lab-project-001');
const workspaceHasRecords = data => COLLECTION_KEYS.some(key => data[key].length > 0);

/** Import records with new IDs, retaining every local version on collision. */
export function previewBackupMerge(current, incoming) {
  const data = validateWorkspace(current);
  const backup = validateWorkspace(incoming);
  if (isAccessibilityLab(data) !== isAccessibilityLab(backup) &&
      workspaceHasRecords(data) && workspaceHasRecords(backup)) {
    throw new Error('Do not combine accessibility lab and other workspace backups. Use a separate, empty test account.');
  }
  const changes = [];
  for (const key of COLLECTION_KEYS) {
    const byId = new Map(data[key].map(record => [record.id, record]));
    let added = 0, duplicates = 0, conflicts = 0;
    for (const record of backup[key]) {
      const existing = byId.get(record.id);
      if (!existing) {
        data[key].push(record);
        added++;
      } else if (Object.keys(existing).length === Object.keys(record).length &&
        Object.keys(existing).every(field => JSON.stringify(existing[field]) === JSON.stringify(record[field]))) {
        duplicates++;
      } else {
        conflicts++;
      }
    }
    if (added || duplicates || conflicts) changes.push({ collection: key, added, duplicates, conflicts });
  }
  return { data: validateWorkspace(data), changes };
}

export function moveTaskSnapshot(data, taskId, status, beforeId) {
  const next = validateWorkspace(data);
  const task = next.tasks.find(item => item.id === taskId);
  if (!task) throw new Error('Task is unavailable.');
  if (beforeId === taskId || (task.status === status && beforeId === undefined)) return next;
  const column = next.tasks.filter(item => item.id !== taskId && item.status === status)
    .sort((a, b) => a.position - b.position || a.id.localeCompare(b.id));
  const before = beforeId == null ? column.length : column.findIndex(item => item.id === beforeId);
  if (before < 0) throw new Error('The drop target moved. Try again.');
  task.status = status;
  task.updated_at = new Date().toISOString();
  column.splice(before, 0, task);
  column.forEach((item, index) => { item.position = index; });
  return validateWorkspace(next);
}

export function changeChecklistSnapshot(data, change) {
  const next = validateWorkspace(data);
  if (change.type === 'quest') return validateWorkspace(applyQuestAction(next, change.action));
  if (change.type === 'add') {
    next.checklist.push({ id: uuid(), title: change.title.trim(), done: false, list: change.list });
    return validateWorkspace(next);
  }
  const index = next.checklist.findIndex(item => item.id === change.id);
  const item = next.checklist[index];
  if (!item) throw new Error('This checklist item is unavailable.');
  switch (change.type) {
    case 'toggle':
      item.done = !item.done;
      if(item.done) item.completedAt = new Date().toISOString(); else delete item.completedAt;
      break;
    case 'reorder': {
      if (change.direction !== -1 && change.direction !== 1) throw new Error('Invalid reorder direction.');
      const positions = next.checklist.flatMap((entry, position) => entry.list === item.list ? [position] : []);
      const other = positions[positions.indexOf(index) + change.direction];
      if (other !== undefined) [next.checklist[index], next.checklist[other]] = [next.checklist[other], item];
      break;
    }
    case 'mistress':
      if (item.list === 'quick') {
        next.checklist.splice(index, 1);
        next.checklist.push({ ...item, list: 'mistress' });
      }
      break;
    case 'project': {
      const project = next.projects.find(project => project.id === change.projectId);
      if (!project || project.lifecycle === 'archived') throw new Error('Choose a current project.');
      const status = item.done ? 'done' : 'backlog';
      const position = Math.max(0, ...next.tasks.filter(task => task.status === status).map(task => task.position + 1));
      const withTask = upsertSnapshot(next, 'tasks', { project_id: project.id, title: item.title, status, kind: 'task', position });
      withTask.checklist.splice(index, 1);
      return withTask;
    }
    default:
      throw new Error('Unknown checklist change.');
  }
  return next;
}
