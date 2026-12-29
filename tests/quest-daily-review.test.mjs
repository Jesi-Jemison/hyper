import test from 'node:test';
import assert from 'node:assert/strict';
import {createEmptyWorkspace,makeBackup,parseBackup,validateWorkspace} from '../lib/local-core.mjs';
import {applyQuestAction,defaults,dailyReviewFor,reviewSummary,reviewCandidates,questDay} from '../lib/side-quests.mjs';
const morning=Date.parse('2026-12-28T21:00:00Z'),night=Date.parse('2026-12-29T10:00:00Z'),date='2026-12-29';
const t={id:'a',title:'Priority',list:'quick',done:false,estimate:45,deadline:'2026-12-29T04:00:00Z'};
function seed(){const s=createEmptyWorkspace();s.checklist=[{...t},{id:'b',title:'Carry today',list:'quick',done:false,plannedFor:date,deadline:t.deadline},{id:'c',title:'Blocked',list:'quick',done:false,blocked:true},{id:'d',title:'Future',list:'quick',done:false,plannedFor:'2026-12-31'},{id:'e',title:'Private list',list:'buy',done:false}];return s}
const plan=(s,ids=['a'],rev=0,now=morning)=>applyQuestAction(s,{type:'morning-review',date,expectedRevision:rev,priorityIds:ids,capacityMinutes:90,intention:'Synthetic private intention'},now);
const close=(s,ids=['b'],rev=1,now=night)=>applyQuestAction(s,{type:'evening-review',date,expectedMorningRevision:rev,rolloverIds:ids,reflection:'Synthetic private reflection'},now);

test('morning up to three unique eligible priorities, optional capacity and validated version, old backups accepted',()=>{
 let s=seed();const previous={...defaults()};delete previous.reviews;s.quest_settings=[previous];
 assert.equal(validateWorkspace(s).quest_settings[0].reviews,undefined);
 s=plan(s,['a','b']);const m=dailyReviewFor(s.quest_settings[0],morning).morning;
 assert.deepEqual(m.priorityIds,['a','b']);assert.equal(m.revision,1);assert.equal(m.estimatedMinutes,45);assert.equal(m.unknownEstimates,1);
 assert.equal(s.checklist[0].plannedFor,undefined);assert.equal(s.checklist[0].deadline,t.deadline);
 assert.throws(()=>plan(s,['a'],0),/changed/);
 assert.throws(()=>plan(s,['a','a'],1),/different priorities/);
 assert.throws(()=>plan(s,['a','b','c','d'],1),/three/);
 assert.throws(()=>plan(s,['c'],1),/no longer available/);
 assert.throws(()=>plan(s,['d'],1),/no longer available/);
 assert.throws(()=>plan(s,['e'],1),/no longer available/);
 s=plan(s,[],1,morning+1000);assert.equal(dailyReviewFor(s.quest_settings[0],morning).morning.revision,2);
 assert.deepEqual(dailyReviewFor(s.quest_settings[0],morning).morning.priorityIds,[]);
 assert.equal(parseBackup(makeBackup(s)).quest_settings[0].reviews.length,1);
});
test('morning can retain completed priority, evening snapshot counts actual focus and moves only selected unfinished quests',()=>{
 let s=plan(seed(),['a','b']);s.checklist[0].done=true;s.checklist[0].completedAt=new Date(night-60000).toISOString();
 s=plan(s,['a','b'],1,night-1000);
 s=applyQuestAction(s,{type:'start-timer',kind:'focus',minutes:1,taskId:'b'},night-120000);
 s.quest_settings[0].plan={start:morning,pausedAt:null,pausedMs:0,items:[{id:'b',minutes:30}]};
 assert.deepEqual(reviewCandidates(s.checklist,night).map(x=>x.id),['b','c']);
 assert.throws(()=>close(s,['b'],1),/Morning plan changed/);
 assert.throws(()=>close(s,['a'],2),/no longer available/);
 assert.throws(()=>close(s,['d'],2),/no longer available/);
 assert.equal(s.checklist[1].plannedFor,date);
 s=close(s,['b'],2);
 const r=dailyReviewFor(s.quest_settings[0],night),e=r.evening;
 assert.equal(e.completed,1);assert.equal(e.prioritiesDone,1);assert.equal(e.estimatedMinutes,45);assert.equal(e.focusMinutes,1);assert.equal(e.sessions,1);assert.equal(e.unfinished,2);assert.equal(e.blocked,1);
 assert.deepEqual(e.rolledIds,['b']);assert.equal(s.checklist[1].plannedFor,'2026-12-30');assert.equal(s.checklist[1].deadline,t.deadline);assert.equal(s.checklist[2].plannedFor,undefined);assert.equal(s.checklist[3].plannedFor,'2026-12-31');assert.equal(s.quest_settings[0].plan,null);assert.equal(s.quest_settings[0].timer,null);
 assert.throws(()=>close(s,[],2),/already closed/);assert.throws(()=>plan(s,[],2,night),/already closed/);
 s.checklist[0].done=false;delete s.checklist[0].completedAt;assert.equal(dailyReviewFor(s.quest_settings[0],night).evening.completed,1);
 assert.equal(reviewSummary(s.quest_settings[0],s.checklist,night).completed,0);
 assert.equal(parseBackup(makeBackup(s)).quest_settings[0].reviews[0].evening.reflection,'Synthetic private reflection');
});
test('Sydney midnight rejects a stale review and allows evening without a morning plan; active timer survives',()=>{
 const boundary=Date.parse('2026-12-29T13:00:00Z');assert.equal(questDay(boundary),'2026-12-30');
 let s=seed();assert.throws(()=>plan(s,[],0,boundary),/Sydney date changed/);
 s=applyQuestAction(s,{type:'start-timer',kind:'focus',minutes:25},night);
 const timer=structuredClone(s.quest_settings[0].timer);
 assert.throws(()=>close(s,[],0,boundary),/Sydney date changed/);
 s=close(s,[],0,night+1000);
 assert.deepEqual(s.quest_settings[0].timer,timer);assert.equal(dailyReviewFor(s.quest_settings[0],night).morning,undefined);
 s=applyQuestAction(s,{type:'morning-review',date:'2026-12-30',expectedRevision:0,priorityIds:[],capacityMinutes:null,intention:''},boundary);
 assert.equal(s.quest_settings[0].reviews.length,2);assert.equal(dailyReviewFor(s.quest_settings[0],boundary).morning.capacityMinutes,null);
});
test('malformed daily review import rejected; scoped sibling sharing never returns review content',async()=>{
 const s=plan(seed());const dup=structuredClone(s);dup.quest_settings[0].reviews.push(dup.quest_settings[0].reviews[0]);assert.throws(()=>validateWorkspace(dup),/duplicate daily review/);
 const invalid=structuredClone(s);invalid.quest_settings[0].reviews[0].morning.intention='x'.repeat(1001);assert.throws(()=>validateWorkspace(invalid),/Invalid morning review/);
 const badDate=structuredClone(s);badDate.quest_settings[0].reviews[0].date='2026-02-30';assert.throws(()=>validateWorkspace(badDate),/Invalid or duplicate daily review/);
 const {sharedChecklist}=await import('../lib/bullet-tasks.mjs');const feed=sharedChecklist(s.checklist,{bullet_connection:true,bullet_quick:true});
 assert.ok(!JSON.stringify(feed).includes('Synthetic private intention'));assert.equal(feed[0]?.reviews,undefined);
});
