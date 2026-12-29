import test from 'node:test';
import assert from 'node:assert/strict';
import {invitationRaw,deliver,finishSetup} from '../lib/habitat-invitations.mjs';
test('no header injection and fixed invitation',()=>{
 assert.throws(()=>invitationRaw('a@example.org','b@example.org\r\nCc: c@example.org'));
 const text=Buffer.from(invitationRaw('a@example.org','b@example.org'),'base64url').toString();
 assert.match(text,/To: b@example.org\r\nSubject:/);assert.match(text,/Buddies/);
});
test('invalid callback cannot store credentials',async()=>{
 await assert.rejects(finishSetup('',new URLSearchParams()));
});
test('only approved mailbox and pending destination, no fallback',async t=>{
 const before=process.env;process.env={...before,HABITAT_GMAIL_OWNER_ID:'owner',HABITAT_GMAIL_JOB_USER_ID:'job',HYPER_SUPABASE_URL:'https://example.invalid'};
 t.after(()=>{process.env=before});
 const sender='owner@example.org',recipient='buddy@example.org';
 let emails=0,identity='different@example.org';
 const send=async()=>Response.json({links:[{owner:true,state:'pending',email:recipient,invite:'fixture'}]});
 t.mock.method(globalThis,'fetch',async(url,opts)=>{
  if(url.includes('/auth/v1/token'))return Response.json({user:{id:'job'},access_token:'fake'});
  if(url.includes('/rpc/'))return Response.json({owner:'owner',email:sender,recipient,credential:'fake'});
  if(url.includes('oauth2.googleapis.com'))return Response.json({scope:'https://www.googleapis.com/auth/gmail.send',access_token:'fake'});
  if(url.endsWith('/userinfo'))return Response.json({verified_email:true,email:identity});
  if(url.endsWith('/messages/send')){
   emails++;assert.equal(JSON.parse(opts.body).raw,invitationRaw(sender,recipient));return Response.json({id:'test'});
  }
  throw Error();
 });
 assert.equal(await deliver({sub:'other'},send,recipient),'in-app only');
 assert.equal(await deliver({sub:'owner'},send,recipient),'unconfirmed');
 identity=sender;
 assert.equal(await deliver({sub:'owner'},send,'else@example.org'),'unconfirmed');
 assert.equal(emails,0);
 assert.equal(await deliver({sub:'owner'},send,recipient),'sent');
 assert.equal(emails,1);
});
