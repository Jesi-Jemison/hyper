import test from 'node:test';
import assert from 'node:assert/strict';
import {
 createEmptyWorkspace,validateWorkspace,upsertSnapshot,deleteSnapshot,
 importCandidatesSnapshot,makeBackup,parseBackup,changeChecklistSnapshot
} from '../lib/local-core.mjs';

const project = (data,name='A project')=>upsertSnapshot(data,'projects',{name,slug:'p-'+name.toLowerCase().replace(/\W/g,''),priority:'medium'});
const getProject = data=>data.projects[0];
const task = (data,project_id,title='Do work')=>upsertSnapshot(data,'tasks',{project_id,title,status:'ready',priority:'high'});

test('new workspace contains each known collection and nothing pre-confirmed',()=>{
 const state=createEmptyWorkspace();
 assert.deepEqual(state.checklist, []);
 assert.equal(state.projects.length,0);assert.deepEqual(validateWorkspace(state),state);
});
test('project / task CRUD and dependency ownership can roundtrip through a v1 backup',()=>{
 let state=project(createEmptyWorkspace());
 const pid=getProject(state).id;
 state=task(state,pid);
 state=upsertSnapshot(state,'tasks',{status:'done'},state.tasks[0].id);
 assert.equal(state.tasks[0].status,'done');
 const backup=makeBackup(state);
 const restored=parseBackup(JSON.stringify(backup));
 assert.equal(restored.tasks[0].status,'done');
 assert.equal(restored.projects[0].id,pid);
 state=deleteSnapshot(restored,'tasks',restored.tasks[0].id);
 assert.equal(state.tasks.length,0);
 assert.equal(state.projects.length,1);
});
test('restore rejects unsupported formats, duplicate IDs and dangling references',()=>{
 assert.throws(()=>parseBackup({format:'watch-export',version:1,data:{}}),/Unsupported backup/);
 let state=project(createEmptyWorkspace());
 assert.throws(()=>task(state,'not-real'),/Unknown project/);
 state.projects.push({...state.projects[0]});
 assert.throws(()=>validateWorkspace(state),/Repeated ID/);
});
test('candidate import is idempotent and never marks projects verified',()=>{
 const rows=[{canonical_name:'TALOS',candidate_repo:'Jesi-Jemison/TALOS'},{canonical_name:'TALOS'},{canonical_name:'Watch',candidate_site_url:'https://example.org'}];
 const initial=createEmptyWorkspace();
 const first=importCandidatesSnapshot(initial,rows,'seed.csv','sha256-x');
 assert.equal(first.added,2);
 assert.equal(first.skipped,1);
 assert.ok(first.data.projects.every(p=>p.verification_state==='unverified'));
 assert.equal(first.data.source_mappings.length,2);
 const second=importCandidatesSnapshot(first.data,rows,'seed.csv','sha256-x');
 assert.equal(second.added,0);
 assert.equal(second.alreadyImported,true);
 assert.equal(second.data.projects.length,2);
});
test('cyclic and self task dependencies are rejected without changes',()=>{
 let state=project(createEmptyWorkspace());
 const p=getProject(state).id;
 state=task(state,p,'Task 1');state=task(state,p,'Task 2');
 const [a,b]=state.tasks.map(t=>t.id);
 state=upsertSnapshot(state,'task_dependencies',{task_id:a,depends_on_task_id:b});
 assert.throws(()=>upsertSnapshot(state,'task_dependencies',{task_id:b,depends_on_task_id:a}),/cycle/i);
 assert.throws(()=>upsertSnapshot(state,'task_dependencies',{task_id:a,depends_on_task_id:a}),/cycle/i);
 assert.equal(state.dependencies.length,1);
 assert.throws(()=>deleteSnapshot(state,'tasks',b),/dependencies/);
});
test('delete project with linked records protects data',()=>{
 let state=project(createEmptyWorkspace());state=task(state,state.projects[0].id);
 assert.throws(()=>deleteSnapshot(state,'projects',state.projects[0].id),/linked records/);
});

test('backup preview preserves edited local records and imports new linked records', async () => {
 const {previewBackupMerge} = await import('../lib/local-core.mjs');
 const original = upsertSnapshot(createEmptyWorkspace(), 'projects', {name:'Hyper',slug:'hyper'});
 const project = original.projects[0];
 const current = upsertSnapshot(original, 'projects', {name:'Updated Hyper'}, project.id);
 const incoming = upsertSnapshot(original, 'tasks', {title:'Restore task',project_id:project.id});
 const preview = previewBackupMerge(current,incoming);
 assert.equal(preview.data.projects[0].name,'Updated Hyper');
 assert.equal(preview.data.tasks[0].project_id,project.id);
 assert.equal(preview.changes.find(item=>item.collection==='projects').conflicts,1);
 assert.equal(previewBackupMerge(preview.data,incoming).changes.find(item=>item.collection==='tasks').duplicates,1);
 assert.equal(current.tasks.length,0);
});

test('task moves preserve a stable full-column ordering even with hidden cards', async () => {
 const {moveTaskSnapshot} = await import('../lib/local-core.mjs');
 let current = project(createEmptyWorkspace());
 for (const title of ['First','Hidden','Last']) {
  current = upsertSnapshot(current,'tasks',{title,status:'ready',position:current.tasks.length,project_id:getProject(current).id});
 }
 const [first,hidden,last] = current.tasks;
 const order = state => state.tasks.toSorted((a,b)=>a.position-b.position).map(item=>item.id);
 assert.deepEqual(order(moveTaskSnapshot(current,last.id,'ready',first.id)),[last.id,first.id,hidden.id]);
 assert.deepEqual(order(moveTaskSnapshot(current,first.id,'ready',null)),[hidden.id,last.id,first.id]);
 assert.throws(()=>moveTaskSnapshot(current,last.id,'done',first.id),/drop target moved/i);
});

test('invalid and reversed day values cannot mutate a task', () => {
 const current = project(createEmptyWorkspace());
 const fields = {title:'Timeline task',project_id:getProject(current).id};
 assert.throws(()=>upsertSnapshot(current,'tasks',{...fields,due_date:'2026-02-31'}),/invalid due_date/i);
 assert.throws(()=>upsertSnapshot(current,'tasks',{...fields,start_date:'2026-04-02',due_date:'2026-04-01'}),/start date/i);
});

test('imports reconcile alternate names against saved records without overwriting them', () => {
 const current = project(createEmptyWorkspace(),'CX.EXP');
 const rows = [
  {canonical_name:'Customer Experience',known_aliases:'cx-exp'},
  {canonical_name:'Lab84',known_aliases:'Lab 84',next_action:'Check hosting',source:'Folder screenshot'},
  {canonical_name:'Lab 84'},
 ];
 const result = importCandidatesSnapshot(current,rows,'Portfolio','new-import');
 assert.deepEqual(result.data.projects.map(item=>item.name),['CX.EXP','Lab84']);
 assert.equal(result.data.projects[1].next_action,'Check hosting');
 assert.equal(result.data.projects[1].lifecycle,'untriaged');
 assert.equal(result.data.source_mappings[0].source_label,'Folder screenshot');
});

test('feature prerequisites stay within their project and cannot form cycles', () => {
 let current = project(project(createEmptyWorkspace(),'First'),'Second');
 const [first,second] = current.projects;
 current = upsertSnapshot(current,'features',{title:'Foundation',project_id:first.id});
 const [foundation] = current.features;
 current = upsertSnapshot(current,'features',{title:'UI',project_id:first.id,prerequisite_ids:[foundation.id]});
 const [,ui] = current.features;
 assert.throws(()=>upsertSnapshot(current,'features',{prerequisite_ids:[ui.id]},foundation.id),/cycle/i);
 assert.throws(()=>upsertSnapshot(current,'features',{title:'Other',project_id:second.id,prerequisite_ids:[foundation.id]}),/same project/i);
 assert.throws(()=>deleteSnapshot(current,'features',foundation.id),/remove links and dependencies/i);
 assert.deepEqual(parseBackup(JSON.stringify(makeBackup(current))).features[1].prerequisite_ids,[foundation.id]);
});

test('quick checklist ordering and transfers preserve completion through one workspace save', () => {
 const initial = project(createEmptyWorkspace());
 const add = (state, title, list='quick') => changeChecklistSnapshot(state, {type:'add', title, list});
 const seeded = add(add(add(initial, 'Write brief'), 'Export design'), 'Personal reminder', 'mistress');
 const [brief, design] = seeded.checklist;
 const reordered = changeChecklistSnapshot(seeded, {type:'reorder', id:design.id, direction:-1});
 assert.deepEqual(reordered.checklist.map(item=>item.title), ['Export design', 'Write brief', 'Personal reminder']);
 const checked = changeChecklistSnapshot(reordered, {type:'toggle', id:design.id});
 const moved = changeChecklistSnapshot(checked, {type:'project', id:design.id, projectId:getProject(initial).id});
 assert.equal(moved.tasks[0].title, 'Export design');
 assert.equal(moved.tasks[0].status, 'done');
 assert.equal(moved.checklist.some(item=>item.id===design.id), false);
 assert.throws(()=>changeChecklistSnapshot(moved, {type:'project', id:brief.id, projectId:'unknown'}), /current project/);
 assert.equal(moved.checklist.find(item=>item.id===brief.id).list,'quick');
 const filed = changeChecklistSnapshot(moved, {type:'mistress', id:brief.id});
 assert.deepEqual(parseBackup(makeBackup(filed)).checklist.map(item=>item.list), ['mistress', 'mistress']);
 assert.deepEqual(validateWorkspace({}).checklist, []);
});

test('stale record edit guard fails closed and unrelated workspace collections survive a reviewed update',async()=>{
 const {assertReviewedRecord,createEmptyWorkspace,upsertSnapshot,moveTaskSnapshot}=await import('../lib/local-core.mjs');
 let state=upsertSnapshot(createEmptyWorkspace(),'tasks',{title:'Synthetic task',status:'ready'});
 const original=state.tasks[0];
 state.user_preferences.push({id:'prefs',life_reset_v1:{version:1,unknownField:'keep'},bullet_tasks:[{id:'sibling'}]});
 assert.doesNotThrow(()=>assertReviewedRecord(state,'tasks',original.id,original));
 const done=moveTaskSnapshot(state,original.id,'done');
 assert.throws(()=>assertReviewedRecord(done,'tasks',original.id,original),/changed since you opened it/);
 assert.throws(()=>assertReviewedRecord(done,'tasks','missing',original),/changed since you opened it/);
 assert.deepEqual(done.user_preferences,state.user_preferences);
 const reopened=moveTaskSnapshot(done,original.id,'ready');
 assert.equal(reopened.tasks.length,1);assert.equal(reopened.tasks[0].id,original.id);
});
