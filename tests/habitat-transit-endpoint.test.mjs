import test from 'node:test';
import assert from 'node:assert/strict';
import {habitatTransitLookup} from '../lib/habitat-transit-endpoint.mjs';
const id='11111111-2222-4333-8444-555555555555'; // Synthetic UUID shape only.
const respond=(body,status=200)=>({body,status});
test('rejects malformed requests and denied workspace reads before contacting TfNSW',async()=>{
 let requests=0,external=0;
 const send=async()=>{requests++;return {ok:false,status:403}};
 const fetchImpl=async()=>{external++;throw Error('unexpected external call')};
 assert.equal((await habitatTransitLookup({propertyId:'bad',date:'20261221'},send,respond,'dummy',fetchImpl)).status,400);
 assert.equal(requests,0);
 assert.equal((await habitatTransitLookup({propertyId:id,date:'20261221'},send,respond,'dummy',fetchImpl)).status,401);
 assert.equal(external,0);
});
test('provider is never contacted for a property outside the RLS-scoped workspace',async()=>{
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-AU',{timeZone:'Australia/Sydney',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(x=>[x.type,x.value]));
 const date=new Date(Date.UTC(+parts.year,+parts.month-1,+parts.day));
 do{date.setUTCDate(date.getUTCDate()+1)}while([0,6].includes(date.getUTCDay()));
 let external=0;
 const send=async(path)=>{assert.equal(path,'/rest/v1/rpc/habitat_workspace_read');return {ok:true,status:200,json:async()=>[{data:{properties:[]}}]}};
 const result=await habitatTransitLookup({propertyId:id,date:date.toISOString().slice(0,10).replaceAll('-','')},send,respond,'dummy',async()=>{external++;throw Error('unexpected')});
 assert.equal(result.body.journey.reason,'property-not-found');assert.equal(external,0);
});
test('quota denial or failure stops provider requests',async()=>{
 for(const quotaResponse of [{ok:true,status:200,json:async()=>false},{ok:false,status:500}]){
  let external=0;
  const send=async(path)=>path.endsWith('habitat_workspace_read')?{ok:true,status:200,json:async()=>[{data:{properties:[{id}]}}]}:quotaResponse;
  const result=await habitatTransitLookup({propertyId:id,date:'20261221'},send,respond,'dummy',async()=>{external++;throw Error('unexpected')});
  assert.equal(result.status,quotaResponse.ok?429:503);assert.equal(external,0);
 }
});
