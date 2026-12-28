import test from 'node:test';
import assert from 'node:assert/strict';
import {playwithWorkspace} from '../lib/playwith-workspace.mjs';
const user={sub:'owner'},respond=(body,status=200)=>({body,status});
const snapshot={foundation:{version:1,step:[0,0,0,0,0,0],sessions:[]},training:[]};
const fake=(rows=[],status=200)=>{const calls=[];return {calls,request:async(path,options)=>{calls.push({path,options});return {status:path==='/auth/v1/user'?200:status,ok:true,json:async()=>path==='/auth/v1/user'?{id:'owner',email:'test@example.test'}:rows};}}};
test('verified owner reads only their Play With workspace',async()=>{const f=fake([{snapshot,version:3}]);const out=await playwithWorkspace('GET',null,f.request,respond,user);assert.equal(out.body.version,3);assert.match(f.calls[1].path,/playwith_workspaces.*user_id=eq.owner/);});
test('wrong owner and arbitrary action cannot write',async()=>{const f=fake();assert.equal((await playwithWorkspace('POST',{userId:'other',action:'save'},f.request,respond,user)).status,409);assert.equal((await playwithWorkspace('POST',{userId:'owner',action:'read-hyper'},f.request,respond,user)).status,400);assert.equal(f.calls.length,2);});
test('stale version fails without overwrite, writes are owner scoped',async()=>{const f=fake();const out=await playwithWorkspace('POST',{userId:'owner',action:'save',snapshot,version:3},f.request,respond,user);assert.equal(out.status,409);assert.match(f.calls[1].path,/user_id=eq.owner&version=eq.3/);assert.equal(JSON.parse(f.calls[1].options.body).version,4);});
test('practice handoff creates only bounded quick quest and never exposes records',async()=>{const calls=[];const req=async(path,options)=>{calls.push({path,options});return {status:200,ok:true,json:async()=>path==='/auth/v1/user'?{id:'owner'}:options?[{revision:2}]:[{revision:1,data:{}}]};};const out=await playwithWorkspace('POST',{userId:'owner',action:'practice-quest',minutes:20,notes:'private'},req,respond,user);assert.deepEqual(out.body,{ok:true,alreadyAdded:false});const saved=JSON.parse(calls[2].options.body);assert.equal(saved.data.checklist[0].title,'Guitar practice');assert.equal(saved.data.checklist[0].estimate,20);assert.equal(saved.data.checklist[0].notes,undefined);assert.match(calls[2].path,/revision=eq.1/);});

test('unauthenticated, anonymous and mismatched provider identities cannot access progress',async()=>{
 for(const identity of [{id:'other'},{id:'owner',is_anonymous:true}]){
  const req=async(path)=>{assert.equal(path,'/auth/v1/user');return {status:200,ok:true,json:async()=>identity};};
  assert.equal((await playwithWorkspace('GET',null,req,respond,user)).status,401);
 }
 const req=async(path)=>{assert.equal(path,'/auth/v1/user');return {status:401,ok:false};};
 assert.equal((await playwithWorkspace('GET',null,req,respond,user)).status,401);
});
test('practice handoff retries after a concurrent revision and does not duplicate or share notes',async()=>{
 const date=new Intl.DateTimeFormat('en-CA',{timeZone:'Australia/Sydney',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 let row={revision:7,data:{checklist:[]}},writes=0,fail=true;
 const req=async(path,options)=>{
  if(path==='/auth/v1/user')return {status:200,ok:true,json:async()=>({id:'owner'})};
  assert.match(path,/hyper_workspaces.*user_id=eq.owner/);
  if(!options)return {status:200,ok:true,json:async()=>[row]};
  writes++;assert.match(path,new RegExp('revision=eq.'+row.revision));
  if(fail){fail=false;row={...row,revision:8};return {status:200,ok:true,json:async()=>[]};}
  row=JSON.parse(options.body);return {status:200,ok:true,json:async()=>[{revision:row.revision}]};
 };
 const body={userId:'owner',action:'practice-quest',minutes:25,notes:'synthetic private notes'};
 assert.equal((await playwithWorkspace('POST',body,req,respond,user)).status,409);
 assert.deepEqual((await playwithWorkspace('POST',body,req,respond,user)).body,{ok:true,alreadyAdded:false});
 assert.deepEqual((await playwithWorkspace('POST',body,req,respond,user)).body,{ok:true,alreadyAdded:true});
 assert.equal(writes,2);assert.equal(row.data.checklist.length,1);
 assert.equal(row.data.checklist[0].id,'playwith-practice-'+date);
 assert.ok(!JSON.stringify(row).includes('synthetic private notes'));
});
