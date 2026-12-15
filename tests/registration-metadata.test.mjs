import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectVercelMetadata} from '../scripts/check-registration-setup.mjs';

const required=['HYPER_GITHUB_APP_ID','HYPER_GITHUB_PRIVATE_KEY','HYPER_GITHUB_INSTALLATION_ID','HYPER_GITHUB_WEBHOOK_SECRET','HYPER_GITHUB_OWNER_ID','HYPER_REGISTRATION_OWNER_ID','HYPER_SUPABASE_URL','HYPER_SUPABASE_SERVICE_ROLE_KEY','CRON_SECRET'];
const envs=(target,keys)=>keys.map(key=>({key,target:[target],value:'sensitive-value-must-not-be-read'}));

test('reports missing variable names by environment without exposing values',()=>{
 const report=inspectVercelMetadata({result:{envs:envs('preview',['HYPER_GITHUB_APP_ID','HYPER_VERCEL_PROTECTED'])}});
 assert.deepEqual(report.environments.preview.missing,required.filter(key=>key!=='HYPER_GITHUB_APP_ID'));
 assert.equal(report.previewVariablesPresent,false);
 assert.equal(report.previewUiProtectionVariablePresent,true);
 assert.equal(report.backendIsolationVerified,false);
 assert(!JSON.stringify(report).includes('sensitive-value'));
});

test('keeps preview and production configuration separate',()=>{
 const report=inspectVercelMetadata({envs:[...envs('preview',required),...envs('production',['HYPER_SUPABASE_URL'])]});
 assert.equal(report.environments.preview.allRequiredVariablesPresent,true);
 assert.equal(report.environments.production.allRequiredVariablesPresent,false);
 assert.equal(report.environments.production.missing.length,required.length-1);
 assert.equal(report.liveVerified,false);
});

test('accepts only environment metadata keys and target arrays',()=>{
 const report=inspectVercelMetadata({envs:[{key:'HYPER_GITHUB_APP_ID',target:'preview'},{target:['preview']},{key:'HYPER_GITHUB_OWNER_ID',target:['preview']}]});
 assert.deepEqual(report.environments.preview.missing,required.filter(key=>key!=='HYPER_GITHUB_OWNER_ID'));
});

