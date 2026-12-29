import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createEmptyWorkspace,parseBackup,previewBackupMerge,upsertSnapshot,deleteSnapshot,moveTaskSnapshot} from '../lib/local-core.mjs';
import {applyQuestAction,questDay} from '../lib/side-quests.mjs';
const load=()=>parseBackup(readFileSync(new URL('../public/testing/hyper-accessibility-lab.json',import.meta.url),'utf8'));
const now=Date.parse('2026-12-29T00:00:00Z');
test('lab fixture is synthetic only and contains no enabled integrations, user preferences or real data',()=>{
 const lab=load();
 assert.equal(lab.projects[0].name,'Hyper Accessibility Lab');
 assert.ok(lab.tasks.every(t=>t.title.startsWith('LAB:')&&t.project_id===lab.projects[0].id));
 assert.ok(lab.checklist.every(t=>t.title.startsWith('LAB:')));
 for(const k of Object.keys(lab).filter(k=>!['projects','tasks','checklist'].includes(k)))assert.equal(lab[k].length,0,k);
 assert.deepEqual(previewBackupMerge(createEmptyWorkspace(),lab).data,lab);
 assert.deepEqual(previewBackupMerge(lab,lab).data,lab);
});
test('lab supports create edit complete delete and selective carry-forward without changing independent owner state',()=>{
 const owner=upsertSnapshot(createEmptyWorkspace(),'projects',{name:'Independent synthetic owner'});
 const original=structuredClone(owner);
 let lab=load();const id=lab.projects[0].id;
 lab=upsertSnapshot(lab,'tasks',{title:'LAB: new',project_id:id,status:'ready'});
 const created=lab.tasks.at(-1).id;
 lab=upsertSnapshot(lab,'tasks',{title:'LAB: edited'},created);
 lab=moveTaskSnapshot(lab,created,'done');
 assert.equal(lab.tasks.find(t=>t.id===created).status,'done');
 lab=deleteSnapshot(lab,'tasks',created);
 assert.equal(lab.tasks.some(t=>t.id===created),false);
 const day=questDay(now);lab=applyQuestAction(lab,{type:'morning-review',date:day,expectedRevision:0,priorityIds:['lab-quest-001','lab-quest-002'],capacityMinutes:90,intention:'Synthetic'},now);
 lab=applyQuestAction(lab,{type:'evening-review',date:day,expectedMorningRevision:1,rolloverIds:['lab-quest-002'],reflection:'Synthetic'},now);
 assert.equal(lab.checklist.find(t=>t.id==='lab-quest-002').plannedFor,'2026-12-30');
 assert.equal(lab.checklist.find(t=>t.id==='lab-quest-001').plannedFor,undefined);
 assert.deepEqual(owner,original);
});

test('lab backup cannot be mixed with a populated unrelated workspace in either direction',()=>{
 const owner=upsertSnapshot(createEmptyWorkspace(),'projects',{name:'Independent synthetic owner'});
 const lab=load(),before=structuredClone(owner);
 assert.throws(()=>previewBackupMerge(owner,lab),/Do not combine/);
 assert.throws(()=>previewBackupMerge(lab,owner),/Do not combine/);
 assert.deepEqual(owner,before);
});
