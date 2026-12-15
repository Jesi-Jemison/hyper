import {createPrivateKey} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

const requiredKeys = ['HYPER_GITHUB_APP_ID','HYPER_GITHUB_PRIVATE_KEY','HYPER_GITHUB_INSTALLATION_ID','HYPER_GITHUB_WEBHOOK_SECRET','HYPER_GITHUB_OWNER_ID','HYPER_REGISTRATION_OWNER_ID','HYPER_SUPABASE_URL','HYPER_SUPABASE_SERVICE_ROLE_KEY','CRON_SECRET'];

export function inspectRegistrationSetup(env){
 const numeric=value=>/^\d+$/.test(value);
 const uuid=value=>/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
 const origin=value=>{try{const u=new URL(value);return u.protocol==='https:'&&u.pathname==='/'&&!u.search&&!u.hash&&!u.username&&!u.password;}catch{return false;}};
 const rsa=value=>{try{return createPrivateKey(value.replace(/\\n/g,'\n')).asymmetricKeyType==='rsa';}catch{return false;}};
 const checks={HYPER_GITHUB_APP_ID:numeric,HYPER_GITHUB_PRIVATE_KEY:rsa,HYPER_GITHUB_INSTALLATION_ID:numeric,HYPER_GITHUB_WEBHOOK_SECRET:value=>value.trim().length>0,HYPER_GITHUB_OWNER_ID:numeric,HYPER_REGISTRATION_OWNER_ID:uuid,HYPER_SUPABASE_URL:origin,HYPER_SUPABASE_SERVICE_ROLE_KEY:value=>value.trim().length>0,CRON_SECRET:value=>value.trim().length>0};
 const configuration=Object.entries(checks).map(([key,validate])=>({key,status:typeof env[key]!=='string'||!env[key].trim()?'missing':validate(env[key])?'valid_format':'invalid_format'}));
 return {configuration,readyForLiveTest:configuration.every(x=>x.status==='valid_format'),liveVerified:false,note:'Format checks only. App installation, target workspace, isolated backend, protected ingress and live acceptance still require verification.'};
}

export function inspectVercelMetadata(input){
 const envs=Array.isArray(input?.envs)?input.envs:Array.isArray(input?.result?.envs)?input.result.envs:[];
 const byTarget=new Map();
 for(const item of envs){
  if(typeof item?.key!=='string'||!Array.isArray(item.target))continue;
  for(const target of item.target){if(typeof target!=='string')continue;const keys=byTarget.get(target)??new Set();keys.add(item.key);byTarget.set(target,keys);}
 }
 const environments={};
 for(const [target,keys] of [...byTarget.entries()].sort(([a],[b])=>a.localeCompare(b))){
  const missing=requiredKeys.filter(key=>!keys.has(key));
  const protectedUiVariablePresent=keys.has('HYPER_VERCEL_PROTECTED');
  environments[target]={missing,protectedUiVariablePresent,hyperSupabaseUrlPresent:keys.has('HYPER_SUPABASE_URL'),hyperSupabasePublishableKeyPresent:keys.has('HYPER_SUPABASE_PUBLISHABLE_KEY'),allRequiredVariablesPresent:missing.length===0};
 }
 const preview=environments.preview;
 return {environments,previewVariablesPresent:Boolean(preview?.allRequiredVariablesPresent),previewUiProtectionVariablePresent:Boolean(preview?.protectedUiVariablePresent),backendIsolationVerified:false,liveVerified:false,note:'Metadata checks variable names and target environments only. It does not inspect values, validate credentials, prove preview/production backend isolation, confirm Vercel protection settings, or verify webhook ingress and live registration.'};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const metadataIndex=process.argv.indexOf('--vercel-metadata');
 if(metadataIndex>=0){
  const file=process.argv[metadataIndex+1];
  if(!file){console.error('Provide a metadata-only JSON file after --vercel-metadata.');process.exitCode=2;}
  else{
   try{const report=inspectVercelMetadata(JSON.parse(readFileSync(file,'utf8')));console.log(JSON.stringify(report,null,2));process.exitCode=report.previewVariablesPresent&&report.previewUiProtectionVariablePresent?0:1;}
   catch{console.error('Could not read metadata JSON. No file contents were printed.');process.exitCode=2;}
  }
 }else{
  const report=inspectRegistrationSetup(process.env);
  console.log(JSON.stringify(report,null,2));
  process.exitCode=report.readyForLiveTest?0:1;
 }
}
