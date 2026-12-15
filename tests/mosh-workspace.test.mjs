import test from 'node:test';
import assert from 'node:assert/strict';
import {moshWorkspace,validateMosh,bulletConcerts} from '../lib/mosh-workspace.mjs';
const owner='11111111-1111-4111-8111-111111111111';
const state=()=>({schema:3,vault:[{id:'test',artist:'Synthetic Band',status:'Attended',date:'2025-01-02',bookingRef:'PRIVATE',ticketAccessUrl:'https://example.org/private',notes:'PRIVATE',memory:{acts:[{artist:'Synthetic Band',songs:[{title:'Synthetic Song'}],sourceUrls:['https://example.org/source'],completeness:'partial'}]}}],watchlist:[],settings:{bulletEnabled:false},assets:[]});
const respond=(body,status=200)=>({body,status});
test('Bullet is opt-in, read-only, account-scoped and omits booking and ticket details',async()=>{
 const data=state();assert.deepEqual(bulletConcerts(data),[]);data.settings.bulletEnabled=true;
 const items=bulletConcerts(data);assert.equal(items[0].acts[0].songs[0].title,'Synthetic Song');assert.ok(!JSON.stringify(items).includes('PRIVATE'));
 const calls=[];const request=async path=>{calls.push(path);return Response.json([{revision:1,data}]);};
 const r=await moshWorkspace(null,request,respond,owner,{bullet:true});assert.equal(r.body.connected,true);assert.ok(calls[0].includes('user_id=eq.'+owner));
 assert.equal((await moshWorkspace({action:'mosh-write'},request,respond,owner,{bullet:true})).status,403);
});
test('account mismatch and revision races never overwrite a workspace',async()=>{
 const paths=[];const request=async(path,options)=>{paths.push({path,options});return options?Response.json([]):Response.json([{revision:3,data:state()}]);};
 assert.equal((await moshWorkspace({action:'mosh-write',accountId:'other',revision:3,data:state()},request,respond,owner)).status,409);
 const r=await moshWorkspace({action:'mosh-write',accountId:owner,revision:2,data:state()},request,respond,owner);assert.equal(r.status,409);assert.ok(paths.at(-1).path.includes('revision=eq.2'));
 assert.equal(JSON.parse(paths.at(-1).options.body).revision,3);
});
test('file signing cannot escape the owner folder; downloads require workspace metadata',async()=>{
 const paths=[];const request=async(path,options)=>{paths.push(path);if(!options)return Response.json([{revision:1,data:state()}]);return Response.json({url:'/object/upload/sign/mosh-private/'+owner+'/new?token=synthetic'});};
 const opts={providerUrl:'https://example.supabase.co'};
 assert.equal((await moshWorkspace({action:'mosh-file-upload',accountId:owner,id:'../other',type:'image/png',size:10},request,respond,owner,opts)).status,400);
 const r=await moshWorkspace({action:'mosh-file-upload',accountId:owner,id:'new',type:'image/png',size:10},request,respond,owner,opts);assert.equal(r.status,200);assert.ok(paths.at(-1).endsWith('/'+owner+'/new'));
 assert.ok(r.body.url.startsWith('https://example.supabase.co/storage/v1/object/upload/sign/'));
 assert.equal((await moshWorkspace({action:'mosh-file-download',accountId:owner,id:'not-mine'},request,respond,owner,opts)).status,404);
});
test('file metadata rejects executable files, oversized bytes and missing shows',()=>{
 for(const extra of [{type:'text/html'},{size:15728641},{gigId:'missing'},{kind:'poster',type:'application/pdf'}]){
  const data=state();data.assets=[{id:'f',gigId:'test',kind:'ticket',type:'image/png',size:10,...extra}];assert.throws(()=>validateMosh(data),/file/);
 }
});
