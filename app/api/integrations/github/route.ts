import { NextRequest, NextResponse } from 'next/server';
import { integrationConfig, verifySignature, installationClient, workspaceStore, registerRepository, reconcileInstallation } from '@/lib/github-transport.mjs';
import { timingSafeEqual } from 'node:crypto';

export const runtime = 'nodejs';
export const maxDuration = 60;
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'no-store'}});
export async function POST(request:NextRequest){
 if(request.headers.get('content-type')?.split(';')[0]!=='application/json')return reply({error:'JSON required.'},415);
 if(Number(request.headers.get('content-length')||0)>1000000)return reply({error:'Payload too large.'},413);
 let config;try{config=integrationConfig();}catch{return reply({error:'Registration awaits secure server setup.'},503);}
 const raw=await request.text();
 if(Buffer.byteLength(raw)>1000000)return reply({error:'Payload too large.'},413);
 if(!verifySignature(raw,request.headers.get('x-hub-signature-256'),config.HYPER_GITHUB_WEBHOOK_SECRET))return reply({error:'Invalid signature.'},401);
 let event;try{event=JSON.parse(raw);}catch{return reply({error:'Invalid JSON.'},400);}
 if(String(event.installation?.id)!==config.HYPER_GITHUB_INSTALLATION_ID)return reply({error:'Installation is not authorised.'},403);
 const kind=request.headers.get('x-github-event');
 if(kind==='ping')return reply({status:'ready'});
 const relevant=kind==='repository'&&['created','edited','renamed','unarchived','publicized','privatized'].includes(event.action)||kind==='push'||kind==='installation_repositories'&&event.action==='added';
 if(!relevant)return reply({status:'ignored'});
 const ids=kind==='installation_repositories'?(event.repositories_added||[]).map((r:{id:number})=>r.id):[event.repository?.id];
 if(ids.length>20)return reply({error:'Use central reconciliation for this batch.'},503);
 try{
  const github=await installationClient(config);
  const store=workspaceStore(config);
  const results=[];for(const id of ids)results.push(await registerRepository(id,config,github,store));
  console.info('hyper_registration',{delivery:request.headers.get('x-github-delivery'),results});
  return reply({results});
 }catch{
  // Return a retryable error. Reconciliation also discovers missed deliveries.
  console.error('hyper_registration_failed',{delivery:request.headers.get('x-github-delivery')});
  return reply({error:'Registration failed. Retry delivery or run central reconciliation.'},503);
 }
}
export async function GET(request:NextRequest){
 const secret=process.env.CRON_SECRET;
 const given=request.headers.get('authorization')||'';
 const expected='Bearer '+secret;
 if(!secret||Buffer.byteLength(given)!==Buffer.byteLength(expected)||!timingSafeEqual(Buffer.from(given),Buffer.from(expected)))return reply({error:'Unauthorised.'},401);
 try{
  const config=integrationConfig();const github=await installationClient(config);
  const result=await reconcileInstallation(config,github,workspaceStore(config));
  return reply(result,result.complete&&!result.results.some((r:{status:string})=>r.status==='failed')?200:503);
 }catch{return reply({error:'Reconciliation unavailable.'},503);}
}
