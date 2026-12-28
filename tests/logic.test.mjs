import test from 'node:test';
import assert from 'node:assert/strict';
import {todayInZone,nextUp,wouldCreateCycle,makeResumePack,previewCandidates,isOverdue} from '../lib/logic.mjs';
test('Sydney date is stable around UTC midnight and DST',()=>{
 assert.equal(todayInZone(new Date('2026-11-17T23:59:00Z')),'2026-11-18');
 assert.equal(todayInZone(new Date('2026-07-01T00:30:00Z')),'2026-07-01');
});
test('priority queue excludes blocked, waiting and done',()=>{
 const t=(status,priority,due_date)=>({status,priority,due_date});
 const got=nextUp([t('blocked','critical','2020-01-01'),t('ready','high','2026-11-18'),t('done','critical','2020-01-01'),t('backlog','low',null)],'2026-11-18');
 assert.equal(got.length,2); assert.equal(got[0].priority,'high');
 assert.equal(isOverdue('2026-11-17','2026-11-18'),true);
 assert.equal(isOverdue(null,'2026-11-18'),false);
});
test('dependency preview detects cycles and self edges',()=>{
 const edges=[{task_id:'a',depends_on_task_id:'b'},{task_id:'b',depends_on_task_id:'c'}];
 assert.equal(wouldCreateCycle(edges,'c','a'),true);
 assert.equal(wouldCreateCycle(edges,'c','c'),true);
 assert.equal(wouldCreateCycle(edges,'d','a'),false);
});
test('resume pack keeps waiting distinct from blockers and feature status distinct',()=>{
 const project={id:'p',name:'My Tool',lifecycle:'live',verification_state:'unverified',next_action:'Fix login'};
 const records={tasks:[{project_id:'p',title:'Fix login',status:'ready',priority:'high',due_date:null}],features:[{project_id:'p',title:'Export',status:'testing'}],blockers:[],waiting:[{project_id:'p',title:'Vendor reply',status:'waiting',waiting_on:'Vendor',is_blocking:false}],decisions:[],sessions:[],notes:[]};
 const pack=makeResumePack(project,records);
 assert.match(pack,/Status: live \(unverified\)/);
 assert.match(pack,/\[testing\] Export/);
 assert.match(pack,/Open blockers\n- None recorded/);
 assert.match(pack,/Vendor reply/);
});
test('candidate preview does not mark records confirmed',()=>{
 const out=previewCandidates([{canonical_name:'Watch'},{canonical_name:'Watch'},{canonical_name:'Hyper'}],[{name:'Watch'}]);
 assert.deepEqual(out.map(r=>r.preview_status),['duplicate','duplicate','unverified_candidate']);
});
test('CSV review parser preserves quoted commas and multiline notes',async()=>{
 const {parseCsv}=await import('../lib/logic.mjs');
 const parsed=parseCsv('canonical_name,verification_note\r\n"One, Two","Historical\nNot verified"\r\n');
 assert.equal(parsed[0].canonical_name,'One, Two');
 assert.equal(parsed[0].verification_note,'Historical\nNot verified');
});

test('calendar day shift survives an Australian daylight-saving boundary and keeps empty dates empty', async () => {
 const {shiftCalendarDate} = await import('../lib/logic.mjs');
 assert.equal(shiftCalendarDate('2026-04-04',2),'2026-04-06');
 assert.equal(shiftCalendarDate('2026-01-01',-1),'2025-12-31');
 assert.equal(shiftCalendarDate(null,3),null);
});

test('project CSV escapes commas, quotes and spreadsheet formula prefixes', async () => {
 const {exportProjectsCsv,parseCsv} = await import('../lib/logic.mjs');
 const csv = exportProjectsCsv([{name:'Hello, "World"',next_action:'=1+1'}]);
 assert.deepEqual(parseCsv(csv).map(({name,next_action})=>[name,next_action]),[['Hello, "World"',"'=1+1"]]);
});

test('daily priorities partition existing task IDs, with waiting and blocked overriding overdue dates', async()=>{
 const {dailyPriorities}=await import('../lib/logic.mjs');
 const make=(id,status,due_date,priority='medium')=>({id,status,due_date,priority});
 const tasks=[make('a','ready','2026-12-27'),make('b','ready','2026-12-28'),make('c','blocked','2026-12-27'),make('d','waiting','2026-12-27'),make('e','ready',null),make('f','done','2026-12-28'),make('g','cancelled','2026-12-28')];
 const groups=dailyPriorities(tasks,todayInZone(new Date('2026-12-27T13:00:00Z')));
 assert.deepEqual(Object.fromEntries(Object.entries(groups).map(([key,rows])=>[key,rows.map(t=>t.id)])),{overdue:['a'],due:['b'],blocked:['c'],waiting:['d'],next:['e']});
 assert.equal(groups.due[0],tasks[1]);
});
test('resume pack binds the current exact project and checkpoint and identifies missing verification',()=>{
 const p={id:'p1',name:'One',lifecycle:'active',verification_state:'unverified',next_action:'Review'};
 const session=(id,project_id,created_at,summary)=>({id,project_id,created_at,summary});
 const records={sessions:[session('old','p1','2026-12-20','old'),session('other','p2','2026-12-28','unrelated'),session('new','p1','2026-12-27','latest')]};
 const pack=makeResumePack(p,records);
 assert.match(pack,/Project ID: p1/);assert.match(pack,/Checkpoint ID: new/);assert.match(pack,/verification pending/);assert.doesNotMatch(pack,/unrelated|Checkpoint ID: old/);
});
