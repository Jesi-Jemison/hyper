// Exercise the compiled HTTP boundary using synthetic configuration only.
import {spawn} from 'node:child_process';
import {createHmac} from 'node:crypto';
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';

const port=process.env.HYPER_SMOKE_PORT||'3211';
const origin='http://127.0.0.1:'+port;
const secret='synthetic-smoke-secret';
const child=spawn(process.execPath,['node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port',port],{
 env:{...process.env,NEXT_TELEMETRY_DISABLED:'1',HYPER_GITHUB_APP_ID:'1',HYPER_GITHUB_PRIVATE_KEY:'synthetic-unused-key',HYPER_GITHUB_INSTALLATION_ID:'2',HYPER_GITHUB_WEBHOOK_SECRET:secret,HYPER_GITHUB_OWNER_ID:'333619825',HYPER_REGISTRATION_OWNER_ID:'11111111-1111-4111-a111-111111111111',HYPER_SUPABASE_URL:'https://example.invalid',HYPER_SUPABASE_SERVICE_ROLE_KEY:'synthetic-unused-service-key',CRON_SECRET:'synthetic-cron-secret'},
 stdio:['ignore','pipe','pipe'],
});
let logs='';child.stdout.on('data',x=>logs+=x);child.stderr.on('data',x=>logs+=x);
const results=[];
const check=async(name,action)=>{await action();results.push({name,status:'passed'});};
const endpoint=origin+'/api/integrations/github';
const post=(value,signature=true,headers={})=>{
 const body=typeof value==='string'?value:JSON.stringify(value);
 return fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json','x-github-event':'ping',...(signature?{'x-hub-signature-256':'sha256='+createHmac('sha256',secret).update(body).digest('hex')} : {}),...headers},body});
};
try{
 let ready=false;
 for(let i=0;i<100;i++){
  if(child.exitCode!==null)throw new Error('Smoke server exited: '+logs);
  try{if((await fetch(endpoint)).status===401){ready=true;break;}}catch{}
  await delay(100);
 }
 assert(ready,'Smoke server did not start');
 for(const path of ['/','/projects','/settings','/connect/bullet']){
  await check('serves local production route '+path,async()=>{
   const r=await fetch(origin+path);assert.equal(r.status,200);assert.match(r.headers.get('content-type'),/text\/html/);
  });
 }
 await check('denies unauthorised reconciliation',async()=>assert.equal((await fetch(endpoint)).status,401));
 await check('requires JSON',async()=>assert.equal((await post('{}',false,{'Content-Type':'text/plain'})).status,415));
 await check('rejects unsigned webhook before provider access',async()=>assert.equal((await post({installation:{id:2}},false)).status,401));
 await check('rejects tampered payload',async()=>assert.equal((await post({installation:{id:2}},false,{'x-hub-signature-256':'sha256='+'0'.repeat(64)})).status,401));
 await check('rejects unauthorised installation',async()=>assert.equal((await post({installation:{id:3}})).status,403));
 await check('rejects signed invalid JSON',async()=>assert.equal((await post('{')).status,400));
 await check('accepts signed ping without provider access',async()=>{
  const r=await post({installation:{id:2}});assert.equal(r.status,200);assert.deepEqual(await r.json(),{status:'ready'});assert.equal(r.headers.get('cache-control'),'no-store');
 });
 await check('ignores unrelated signed events',async()=>{
  const r=await post({installation:{id:2}},true,{'x-github-event':'issues'});assert.equal(r.status,200);assert.deepEqual(await r.json(),{status:'ignored'});
 });
 await check('bounds signed repository batches',async()=>assert.equal((await post({installation:{id:2},action:'added',repositories_added:Array.from({length:21},(_,id)=>({id}))},true,{'x-github-event':'installation_repositories'})).status,503));
 console.log(JSON.stringify({configuration:'synthetic only; no real provider or workspace writes',results},null,2));
}finally{
 child.kill('SIGTERM');
}
