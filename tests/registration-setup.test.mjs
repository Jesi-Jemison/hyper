import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync} from 'node:crypto';
import {inspectRegistrationSetup} from '../scripts/check-registration-setup.mjs';

const key=generateKeyPairSync('rsa',{modulusLength:2048}).privateKey.export({type:'pkcs8',format:'pem'}).toString();
const setup=()=>({HYPER_GITHUB_APP_ID:'123',HYPER_GITHUB_PRIVATE_KEY:key,HYPER_GITHUB_INSTALLATION_ID:'456',HYPER_GITHUB_WEBHOOK_SECRET:'synthetic-webhook-value',HYPER_GITHUB_OWNER_ID:'333619825',HYPER_REGISTRATION_OWNER_ID:'11111111-1111-4111-a111-111111111111',HYPER_SUPABASE_URL:'https://example.invalid',HYPER_SUPABASE_SERVICE_ROLE_KEY:'synthetic-service-value',CRON_SECRET:'synthetic-cron-value'});
test('missing configuration prevents live testing',()=>{
 const result=inspectRegistrationSetup({});assert.equal(result.readyForLiveTest,false);assert.equal(result.configuration.length,9);assert(result.configuration.every(x=>x.status==='missing'));
});
test('valid format never claims live verification or exposes values',()=>{
 const env=setup(),result=inspectRegistrationSetup(env);assert.equal(result.readyForLiveTest,true);assert.equal(result.liveVerified,false);
 const output=JSON.stringify(result);for(const secret of [key,env.HYPER_GITHUB_WEBHOOK_SECRET,env.HYPER_SUPABASE_SERVICE_ROLE_KEY,env.CRON_SECRET])assert(!output.includes(secret));
});
test('malformed identities and keys are rejected without echoing input',()=>{
 const env=setup();env.HYPER_GITHUB_APP_ID='not-an-app-id';env.HYPER_REGISTRATION_OWNER_ID='not-a-user';env.HYPER_GITHUB_PRIVATE_KEY='not-a-key';const r=inspectRegistrationSetup(env);
 assert.equal(r.readyForLiveTest,false);assert.equal(r.configuration.filter(x=>x.status==='invalid_format').length,3);assert(!JSON.stringify(r).includes('not-a-key'));
});
test('backend endpoint must be an HTTPS origin without credentials or query',()=>{
 for(const value of ['http://example.invalid','https://example.invalid/path','https://user:pass@example.invalid','https://example.invalid/?key=secret']){
  const env=setup();env.HYPER_SUPABASE_URL=value;assert.equal(inspectRegistrationSetup(env).readyForLiveTest,false);
 }
});
test('escaped PEM works and whitespace-only credentials fail',()=>{
 const env=setup();env.HYPER_GITHUB_PRIVATE_KEY=key.replace(/\n/g,'\\n');assert.equal(inspectRegistrationSetup(env).readyForLiveTest,true);
 env.CRON_SECRET='  ';assert.equal(inspectRegistrationSetup(env).readyForLiveTest,false);
});
