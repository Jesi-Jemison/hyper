import test from 'node:test';
import assert from 'node:assert/strict';
import {moshWorkspace} from '../lib/mosh-workspace.mjs';

const respond=(body,status=200)=>({body,status});
const owner='account-a';
test('forwards only the allowlisted snapshot fields through the owner session',async()=>{
 const body={accountId:owner,action:'mosh-feed-create',kind:'concerts',entries:[],owner_id:'other'};
 const out=await moshWorkspace(body,async(path,options)=>{
  assert.equal(path,'/rest/v1/rpc/mosh_feed_create');
  assert.deepEqual(JSON.parse(options.body),{p_entries:[],p_kind:'concerts'});
  return Response.json({id:'feed',token:'synthetic',revision:1});
 },respond,owner);
 assert.equal(out.body.subscription.revision,1);
});
test('rejects a switched account and Bullet without touching the provider',async()=>{
 const noRequest=()=>assert.fail('Unexpected provider request');
 const body={accountId:owner,action:'mosh-feed-list'};
 assert.equal((await moshWorkspace(body,noRequest,respond,'other')).status,409);
 assert.equal((await moshWorkspace(body,noRequest,respond,owner,{bullet:true})).status,403);
});
test('preserves revision conflicts and does not disclose upstream fields',async()=>{
 const body={accountId:owner,action:'mosh-feed-replace',id:'e8a16052-5ca8-4ada-8a66-1e8bd6b4f64f',revision:1,entries:[]};
 const r=await moshWorkspace(body,()=>Response.json({code:'40001',detail:'private'},{status:400}),respond,owner);
 assert.equal(r.status,409);
 assert.doesNotMatch(JSON.stringify(r),/private/);
});

