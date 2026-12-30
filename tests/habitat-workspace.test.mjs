import test from 'node:test';
import assert from 'node:assert/strict';
import {habitatWorkspace} from '../lib/habitat-workspace.mjs';
const user={sub:'owner'};
const data={version:1,properties:[],pending:[],settings:{min:600,max:850,beds:2,buffer:10,duration:10,origin:'Sydney',regions:{Example:'Example'}},sources:[],ingestions:[]};
const respond=(body,status=200)=>({body,status});
const send=(rows,status=200)=>async()=>new Response(JSON.stringify(rows),{status});
test('owner-only scoped RPC read and write retain protocol',async()=>{
 const calls=[];
 let r=await habitatWorkspace('GET',null,async(path,opts)=>{calls.push([path,opts]);return new Response(JSON.stringify([{revision:3,data}]))},respond,user);
 assert.equal(r.status,200);assert.equal(r.body.userId,'owner');assert.equal(r.body.revision,3);assert.equal(r.body.app,'habitat');
 r=await habitatWorkspace('POST',{userId:'owner',revision:3,data},async(path,opts)=>{calls.push([path,opts]);return new Response(JSON.stringify([{revision:4}]))},respond,user);
 assert.equal(r.status,200);assert.equal(r.body.revision,4);
 assert.equal(calls[0][0],'/rest/v1/rpc/habitat_workspace_read');
 assert.equal(calls[1][0],'/rest/v1/rpc/habitat_workspace_write');
 assert.equal(JSON.parse(calls[1][1].body).expected_revision,3);
});
test('missing/anonymous identity or mismatched owner never makes a database request',async()=>{
 const never=()=>{throw Error('must not call DB')};
 for(const identity of [null,{sub:'owner',is_anonymous:true}]) assert.equal((await habitatWorkspace('GET',null,never,respond,identity)).status,401);
 assert.equal((await habitatWorkspace('POST',{userId:'other',revision:null,data},never,respond,user)).status,409);
});
test('invalid payload, unsafe revision and excessive size fail closed',async()=>{
 const never=()=>{throw Error('must not call DB')};
 for(const body of [{userId:'owner',revision:0,data},{userId:'owner',revision:null,data:{version:1}},{userId:'owner',revision:null,data:{...data,settings:{...data.settings,max:0}}}]) assert.equal((await habitatWorkspace('POST',body,never,respond,user)).status,400);
 assert.equal((await habitatWorkspace('POST',{userId:'owner',revision:null,data:{...data,extra:'é'.repeat(800000)}},never,respond,user)).status,413);
});
test('RPC denied, conflict, and no-row outcomes are distinct',async()=>{
 assert.equal((await habitatWorkspace('GET',null,send([],403),respond,user)).status,401);
 assert.equal((await habitatWorkspace('GET',null,send([],502),respond,user)).status,502);
 assert.equal((await habitatWorkspace('POST',{userId:'owner',revision:1,data},send([]),respond,user)).status,409);
 assert.equal((await habitatWorkspace('GET',null,send([]),respond,user)).body.revision,null);
});
test('buddy reads, conflicts, invalid photos and identity changes',async()=>{
 const call=(args,response)=>habitatWorkspace('POST',{operation:'buddy',userId:user.sub,...args},response?send(response):()=>assert.fail(),respond,user);
 assert.equal((await call({action:'open'},{data,revision:2})).body.rater,'renee');
 assert.equal((await call({action:'save',data,revision:1},{conflict:true})).status,409);
 assert.equal((await call({action:'upload',path:'../outside'})).status,400);
 assert.equal((await call({action:'accept',userId:'another'})).status,409);
 assert.equal((await call({action:'save',data:{},revision:1})).status,400);
});
test('two account sessions cast independently, conceal pending votes and retry a collision',async()=>{
 const ids=['a','b','c','d','e','f','g','h'];
 let revision=1,workspace={...data,podiumRounds:[{id:'s',state:'active',members:['owner','guest'],remaining:ids,duels:[[...ids.slice(0,2)]],votes:{owner:'a'},ties:[],choices:[]}]};
 const rpc=async(path,opt)=>{
  const {request,expected_revision,payload}=JSON.parse(opt.body);
  const result=x=>new Response(JSON.stringify(x));
  if(request?.action==='people')return result({people:['owner','guest'].map(id=>({id,active:true,notes:Object.fromEntries(ids.map(i=>[i,{rating:4,completedAt:'yes'}]))}))});
  if(request?.action==='open')return result({data:workspace,revision});
  if(path.endsWith('_read'))return result([{data:workspace,revision}]);
  if((request?.revision??expected_revision)!==revision)return result(request?{conflict:true}:[]);
  workspace=request?.data??payload;revision++;
  return result(request?{revision}:[{revision}]);
 };
 const guest={operation:'buddy',workspace:'owner',invite:'x',userId:'guest'};
 const open=async()=> (await habitatWorkspace('POST',{...guest,action:'open'},rpc,respond,{sub:'guest'})).body.data;
 assert.equal((await open()).podiumRounds[0].votes.owner,true);
 const cast=(id,i)=>habitatWorkspace('POST',{...(id==='guest'?{...guest,action:'save'}:{}),userId:id,revision,data:{...structuredClone(workspace),arenaRequest:{session:'s',attempt:0,match:'r1m'+i,choice:ids[i*2]}}},rpc,respond,{sub:id});
 for(const i of [1,2,3])assert.equal((await cast('owner',i)).status,200);
 assert.equal((await open()).podiumRounds[0].asyncTournament.rounds[0].matches[2].ballots.owner,true);
 for(const i of [0,1,2,3])assert.equal((await cast('guest',i)).status,200);
 assert.equal(workspace.podiumRounds[0].asyncTournament.rounds.length,2);
 assert.equal((await cast('guest',3)).status,409);
});
