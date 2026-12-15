import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHmac,generateKeyPairSync,verify} from 'node:crypto';
import {createEmptyWorkspace,makeBackup,parseBackup} from '../lib/local-core.mjs';
import {prepareManifest,registerSnapshot,reconcileWorkspace} from '../lib/github-registration.mjs';
import {verifySignature,appJwt,workspaceStore,registerRepository,reconcileInstallation} from '../lib/github-transport.mjs';
const ownerId='11111111-1111-4111-a111-111111111111';
const repo={id:123456,name:'test-project',owner:{login:'Jesi-Jemison',id:333619825},description:'Test scope',created_at:'2026-11-21T00:00:00Z',default_branch:'main'};
const raw={schema_version:1,project:{name:'Test project',slug:'test-project',description:'Test scope',category:'app',stage:'discovery',visibility:'private'},repository:{owner:'Jesi-Jemison',name:'test-project',id:123456},hyper:{enabled:true,auto_register:true,template:'jesicat-standard'},standards:{source:'Jesi-Jemison/jesicat-standards',version:'1'}};
const input=()=>({ownerId,repository:structuredClone(repo),manifest:prepareManifest(JSON.stringify(raw),repo),commit:'a'.repeat(40),now:'2026-11-21T01:00:00Z'});
test('creates exactly one complete project with all initial gates unverified',()=>{
 const r=registerSnapshot(createEmptyWorkspace(),input());
 assert.equal(r.data.projects.length,1);assert.equal(r.data.features.length,9);assert.equal(r.data.milestones.length,9);
 assert.equal(r.data.tasks.length,18);assert.equal(r.data.sessions.length,1);assert.equal(r.data.activity_events.length,2);
 assert.equal(r.data.projects[0].standard_registration.approval_gates.length,11);
 assert(r.data.projects[0].standard_registration.approval_gates.every(g=>g.status==='not_started'&&g.reviewer===null));
 assert.equal(r.data.projects[0].description,'Test scope');
 assert(r.data.milestones.every(m=>m.due_date===null));
 assert.equal(r.data.activity_events.find(e=>e.event_type==='repository_created').created_at,repo.created_at);
});
test('ten repeated deliveries preserve counts and identities',()=>{
 let data=createEmptyWorkspace();for(let i=0;i<10;i++)data=registerSnapshot(data,input()).data;
 assert.equal(data.projects.length,1);assert.equal(data.tasks.length,18);assert.equal(data.sessions.length,1);assert.equal(new Set(data.features.map(x=>x.id)).size,9);
});
test('metadata changes update managed fields without duplicating records',()=>{
 const first=registerSnapshot(null,input()).data;const next=input();next.manifest.project.description='Updated scope';
 const r=registerSnapshot(first,next);assert.equal(r.created,false);assert.equal(r.data.projects[0].description,'Updated scope');assert.equal(r.data.sessions.length,2);
 assert(r.data.projects[0].standard_registration.approval_gates.every(g=>g.revalidation_required));
});
test('preserves manual operational edits and approval history',()=>{
 const data=registerSnapshot(null,input()).data;data.projects[0].description='Jesi manual edit';data.projects[0].lifecycle='active';
 data.tasks[0].status='done';const gate=data.projects[0].standard_registration.approval_gates[8];gate.status='approved';gate.history.push({reviewer:ownerId,version:'a'.repeat(40)});
 const next=input();next.manifest.project.description='New automated value';
 const r=registerSnapshot(data,next);assert.equal(r.data.projects[0].description,'Jesi manual edit');assert.equal(r.data.projects[0].lifecycle,'active');assert.equal(r.data.tasks[0].status,'done');assert.equal(r.data.projects[0].standard_registration.approval_gates[8].history.length,1);assert(r.conflicts.includes('description'));
});
test('matches an existing exact GitHub URL and preserves existing ID',()=>{
 const data=registerSnapshot(null,input()).data;const old=data.projects[0].id;delete data.projects[0].standard_registration;data.projects[0].repository_url+=' .git'.trim();
 const r=registerSnapshot(data,input());assert.equal(r.projectId,old);assert.equal(r.data.projects.length,1);assert.equal(r.created,false);
});
test('renaming repository uses stable ID and retains manual title',()=>{
 const data=registerSnapshot(null,input()).data;data.projects[0].name='Manual title';const next=input();next.repository.name='renamed';next.manifest.repository.name='renamed';
 const r=registerSnapshot(data,next);assert.equal(r.data.projects.length,1);assert.equal(r.data.projects[0].name,'Manual title');assert.equal(r.data.projects[0].repository_url,'https://github.com/Jesi-Jemison/renamed');
});
test('ambiguous URL matches fail without mutation',()=>{
 const data=registerSnapshot(null,input()).data;const p=structuredClone(data.projects[0]);p.id='another';p.slug='another';delete p.standard_registration;data.projects.push(p);
 assert.throws(()=>registerSnapshot(data,input()),/Ambiguous/);assert.equal(data.projects.length,2);
});
test('backup round trip retains gate records',()=>{
 const data=registerSnapshot(null,input()).data;
 assert.deepEqual(parseBackup(makeBackup(data)).projects[0].standard_registration,data.projects[0].standard_registration);
});
test('concurrent initial registration produces one project',async()=>{
 let row=null;const store={async read(){return structuredClone(row);},async compareAndSwap(rev,data){await Promise.resolve();if((row?.revision??null)!==rev)return false;row={revision:(rev??0)+1,data:structuredClone(data)};return true;}};
 const results=await Promise.all([reconcileWorkspace(store,input()),reconcileWorkspace(store,input()),reconcileWorkspace(store,input())]);
 assert.equal(row.data.projects.length,1);assert.equal(row.data.tasks.length,18);assert.equal(results.filter(r=>r.created).length,1);
});
test('conflict retry retains an intervening manual edit',async()=>{
 let row={revision:1,data:registerSnapshot(null,input()).data};let first=true;
 const store={async read(){return structuredClone(row);},async compareAndSwap(rev,data){if(first){first=false;row.revision++;row.data.projects[0].name='Concurrent edit';return false;}if(rev!==row.revision)return false;row={revision:rev+1,data};return true;}};
 const r=await reconcileWorkspace(store,input());assert.equal(r.attempts,2);assert.equal(r.data.projects[0].name,'Concurrent edit');
});
test('bounded conflict retries fail clearly',async()=>assert.rejects(()=>reconcileWorkspace({read:async()=>null,compareAndSwap:async()=>false},input(),2),/remained busy/));
test('rejects untrusted or mismatched manifest identity',()=>{
 for(const mutate of [m=>m.repository.id=42,m=>m.repository.name='wrong',m=>m.repository.owner='other',m=>m.hyper.enabled=false,m=>m.secret='x']){
 const m=structuredClone(raw);mutate(m);assert.throws(()=>prepareManifest(JSON.stringify(m),repo));}
 assert.throws(()=>prepareManifest('x'.repeat(65537),repo),/64 KiB/);
});
test('template sentinel resolves actual repository metadata',()=>{
 const m=structuredClone(raw);m.repository.name='__REPOSITORY__';m.repository.id=null;
 const result=prepareManifest(JSON.stringify(m),repo);assert.equal(result.repository.id,repo.id);assert.equal(result.project.name,repo.name);
});
test('webhook verification rejects missing malformed tampered and wrong-secret payloads',()=>{
 const body='{"test":1}',secret='test-secret',signature='sha256='+createHmac('sha256',secret).update(body).digest('hex');
 assert.equal(verifySignature(body,signature,secret),true);
 for(const [b,s,k]of [[body,null,secret],[body,'sha256=aa',secret],[body+'x',signature,secret],[body,signature,'wrong']])assert.equal(verifySignature(b,s,k),false);
});
test('GitHub JWT has verifiable signature and short expiry',()=>{
 const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});const token=appJwt('123',privateKey.export({type:'pkcs8',format:'pem'}).toString(),1800000000000);const [h,p,s]=token.split('.');
 const claims=JSON.parse(Buffer.from(p,'base64url'));assert.equal(claims.iss,'123');assert(claims.exp-claims.iat<=600);assert(verify('RSA-SHA256',Buffer.from(h+'.'+p),publicKey,Buffer.from(s,'base64url')));
});
const config={HYPER_GITHUB_OWNER_ID:'333619825',HYPER_REGISTRATION_OWNER_ID:ownerId,HYPER_SUPABASE_URL:'https://example.supabase.co',HYPER_SUPABASE_SERVICE_ROLE_KEY:'test-only'};
test('REST adapter writes with owner filter and revision compare-and-swap',async()=>{
 const calls=[];const fetcher=async(url,options)=>{calls.push({url,options});return new Response(JSON.stringify([{revision:3}]),{status:200});};
 const store=workspaceStore(config,fetcher);assert.equal(await store.compareAndSwap(2,{}),true);
 assert(calls[0].url.includes('revision=eq.2'));assert(calls[0].url.includes(ownerId));assert.equal(JSON.parse(calls[0].options.body).revision,3);
});
test('REST adapter treats no matched revision and insert conflict as retryable',async()=>{
 const a=workspaceStore(config,async()=>new Response('[]',{status:200}));assert.equal(await a.compareAndSwap(1,{}),false);
 const b=workspaceStore(config,async()=>new Response('{}',{status:409}));assert.equal(await b.compareAndSwap(null,{}),false);
});
test('REST adapter never hides provider failures as success',async()=>{
 const store=workspaceStore(config,async()=>new Response('{}',{status:500}));await assert.rejects(()=>store.compareAndSwap(1,{}));
});
test('fake-provider end-to-end transport reads pinned manifest and reruns idempotently',async()=>{
 let row=null;const calls=[];const github=async path=>{calls.push(path);if(path==='/repositories/'+repo.id)return repo;if(path.includes('/branches/'))return {commit:{sha:'a'.repeat(40)}};if(path.includes('/contents/'))return {type:'file',encoding:'base64',size:1000,content:Buffer.from(JSON.stringify(raw)).toString('base64')};throw new Error('Unexpected path');};
 const store={read:async()=>structuredClone(row),compareAndSwap:async(rev,data)=>{if((row?.revision??null)!==rev)return false;row={revision:(rev??0)+1,data};return true;}};
 const first=await registerRepository(repo.id,config,github,store);const second=await registerRepository(repo.id,config,github,store);
 assert.equal(first.status,'created');assert.equal(second.status,'updated');assert.equal(row.data.projects.length,1);assert(calls.some(p=>p.endsWith('?ref='+'a'.repeat(40))));
});
test('transport rejects other account before workspace writes',async()=>{
 await assert.rejects(()=>registerRepository(repo.id,config,async()=>({...repo,owner:{login:'other',id:1}}),{read:()=>{throw new Error('must not read');}}),/outside/);
});
test('reconciliation reports inaccessible repositories as failures and continues',async()=>{
 const github=async path=>path.startsWith('/installation/repositories')?{repositories:[{id:1},{id:2}]}:(()=>{const e=new Error('missing');e.status=404;throw e;})();
 const result=await reconcileInstallation(config,github,{});assert.equal(result.complete,true);assert.equal(result.results.length,2);assert(result.results.every(x=>x.status==='failed'));
});
test('source-only changes require impact review while preserving reviewed version and decisions',()=>{
 const data=registerSnapshot(null,input()).data;const gate=data.projects[0].standard_registration.approval_gates[9];
 gate.status='approved';gate.history.push({reviewer:ownerId,version:'a'.repeat(40)});
 const next=input();next.commit='b'.repeat(40);const result=registerSnapshot(data,next).data.projects[0].standard_registration.approval_gates[9];
 assert.equal(result.revalidation_required,true);assert.equal(result.pending_version,next.commit);
 assert.equal(result.applicable_version,'a'.repeat(40));assert.equal(result.status,'approved');assert.equal(result.history.length,1);
 assert.equal(data.projects[0].standard_registration.approval_gates[9].pending_version,undefined);
});
test('unchanged source and manifest do not invalidate reviews',()=>{
 const data=registerSnapshot(null,input()).data;const result=registerSnapshot(data,input());
 assert(result.data.projects[0].standard_registration.approval_gates.every(g=>!g.revalidation_required));
});
test('expanded checklists retain evidence and history and require revalidation',()=>{
 const data=registerSnapshot(null,input()).data;const gate=data.projects[0].standard_registration.approval_gates[2];
 gate.checks=['Existing custom check'];gate.status='approved';gate.history=[{version:'a'.repeat(40)}];gate.evidence=['existing result'];
 const result=registerSnapshot(data,input()).data.projects[0].standard_registration.approval_gates[2];
 assert(result.checks.includes('Existing custom check'));assert(result.checks.includes('Row Level Security.'));
 assert(result.revalidation_required);assert.deepEqual(result.evidence,['existing result']);assert.deepEqual(result.history,gate.history);
});
test('repository URL cannot reassign an existing stable repository identity',()=>{
 const data=registerSnapshot(null,input()).data;const next=input();next.repository.id++;next.manifest.repository.id++;
 assert.throws(()=>registerSnapshot(data,next),/different repository ID/);assert.equal(data.projects[0].standard_registration.repository_id,repo.id);
});
test('only a missing manifest response is classified as missing_manifest',async()=>{
 const github=async path=>{
  if(path.startsWith('/installation/repositories'))return {repositories:[{id:repo.id}]};
  if(path.startsWith('/repositories/'))return repo;
  if(path.includes('/branches/'))return {commit:{sha:'a'.repeat(40)}};
  const error=new Error('Not found');error.status=404;throw error;
 };
 const result=await reconcileInstallation(config,github,{});assert.equal(result.results[0].status,'missing_manifest');
});
