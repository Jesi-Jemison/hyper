import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html=fs.readFileSync('public/reset.html','utf8');
const source=html.slice(html.indexOf('// Data Mage reads'),html.indexOf('function performance(){'));
const ctx=vm.createContext({Date,Map,Set,Number,Intl,shift:(d,n)=>new Date(Date.parse(d)+86400000*n).toISOString().slice(0,10),monday:d=>{const x=new Date(d);return new Date(Date.parse(d)-((x.getUTCDay()+6)%7)*86400000).toISOString().slice(0,10)}});
vm.runInContext(source,ctx);
const run=s=>vm.runInContext(s,ctx);
const plain=x=>JSON.parse(JSON.stringify(x));
test('calendar filters cover Sydney date strings and month and year boundaries',()=>{
 assert.deepEqual(plain(run("liftBounds('This week','2027-01-01')")),['2026-12-28','2027-01-01']);
 assert.deepEqual(plain(run("liftBounds('Previous month','2027-01-01')")),['2026-12-01','2026-12-31']);
 assert.deepEqual(plain(run("liftBounds('Last 30 days','2027-01-01')")),['2026-12-03','2027-01-01']);
});
test('sets, activation, sessions, repetitions and recovery are counted from unique recorded items',()=>{
 const result=run(`liftStats([
 {id:'1',date:'2026-12-01',kind:'Set A',exercise:'Bridge',reps:15},
 {id:'2',date:'2026-12-01',kind:'Set A',exercise:'Press',reps:10,kg:20},
 {id:'2',date:'2026-12-01',kind:'Set A',exercise:'Press',reps:10,kg:20},
 {id:'3',date:'2026-12-01',kind:'Set A',exercise:'Press',reps:8,kg:20},
 {id:'4',date:'2026-12-01',kind:'Recovery',name:'Sauna'},
 {id:'5',date:'2026-11-30',kind:'Set A',exercise:'Press',reps:8},
 {id:'6',date:'2026-12-01',kind:'Baseline',exercise:'Press',reps:90}
 ],{A:[{name:'Bridge',block:'Warm',n:1},{name:'Press',block:'A',n:2}]},'2026-12-01','2026-12-31')`);
 assert.equal(result.sets.length,3);assert.equal(result.working.length,2);assert.equal(result.reps,18);assert.equal(result.complete,1);assert.equal(result.recovery.length,1);
});
test('incomplete and unidentified sessions are not presented as complete',()=>{
 const result=run(`liftStats([{id:'x',date:'2026-12-01',kind:'Set B',exercise:'Press',reps:6},{id:'y',date:'2026-12-01',kind:'Set A',exercise:'Other',reps:6}],{A:[{name:'Press',block:'A',n:2}]},'2026-12-01','2026-12-31')`);
 assert.equal(result.complete,0);assert.equal(result.working.length,2);
});
test('volume separates equipment and excludes missing, timed and assisted data',()=>{
 const values=run(`Array.from(liftVolume([
 {exercise:'Press',setup:'Machine A',kg:20,reps:10},{exercise:'Press',setup:'Machine A',kg:'',reps:5},
 {exercise:'Press',setup:'Machine B',kg:30,reps:8},{exercise:'Assisted pull-up',kg:20,reps:8},
 {exercise:'Pull-up',assist:true,kg:10,reps:6},{exercise:'Plank',seconds:30},
 {exercise:'Weighted hold',seconds:30,kg:10,reps:1}
 ]))`);
 assert.deepEqual(plain(values),[[JSON.stringify(['Press','Machine A']),200],[JSON.stringify(['Press','Machine B']),240]]);
});
