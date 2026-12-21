import test from 'node:test'; import assert from 'node:assert/strict';
import {alertCandidates,habitatGmailStage} from '../lib/habitat-gmail.mjs';
const env={HABITAT_GMAIL_OWNER_ID:'fixture-owner',HABITAT_GMAIL_MAILBOX:'habitat@example.com',HABITAT_GMAIL_CLIENT_ID:'fixture-client',HABITAT_GMAIL_CLIENT_SECRET:'fixture-secret',HABITAT_GMAIL_REFRESH_TOKEN:'fixture-refresh'};
const json=v=>new Response(JSON.stringify(v));const respond=(body,status=200)=>({body,status});
test('alert facts require explicit price and attributes, preserve unknown parking, omit links',()=>{
 const rows=alertCandidates('$750 per week\n2/10 Example Street, Miranda\n2 beds\n1 bath\nDetails https://tracker.example.test/private');
 assert.equal(rows.length,1);assert.equal(rows[0].rent,750);assert.equal(rows[0].parking,null);assert.equal(rows[0].url,'');assert.equal(rows[0].listingStatus,'Review');
});
test('fails closed if credential or owner missing before provider or mailbox requests',async()=>{
 const never=()=>{throw Error('unexpected request')};
 assert.equal((await habitatGmailStage({sub:'other'},never,respond,env,never)).status,403);
 assert.equal((await habitatGmailStage({sub:'fixture-owner'},never,respond,{},never)).status,503);
 assert.equal((await habitatGmailStage({sub:'fixture-owner'},async()=>json({id:'other'}),respond,env,never)).status,401);
});
test('checks exact mailbox and skips processed message IDs, reads approved metadata before body',async()=>{
 const calls=[];const send=async path=>path==='/auth/v1/user'?json({id:env.HABITAT_GMAIL_OWNER_ID}):json([{data:{sources:[{status:'Active',received:true,sender:'alerts@example.com'}],ingestions:[{gmailMessageId:'seen'}]}}]);
 const fetcher=async url=>{calls.push(url);if(url.includes('oauth2.googleapis'))return json({access_token:'fixture',scope:'https://www.googleapis.com/auth/gmail.readonly'});if(url.endsWith('/profile'))return json({emailAddress:env.HABITAT_GMAIL_MAILBOX});if(url.includes('messages?'))return json({messages:[{id:'seen'},{id:'good'},{id:'bad'}]});if(url.includes('bad?format=metadata'))return json({payload:{headers:[{name:'From',value:'unapproved@example.com'}]}});if(url.includes('good?format=metadata'))return json({payload:{headers:[{name:'From',value:'alerts@example.com'}]}});if(url.includes('good?format=full'))return json({payload:{mimeType:'text/plain',headers:[{name:'From',value:'alerts@example.com'}],body:{data:Buffer.from('$750 per week 2/10 Example Street, Miranda 2 beds 1 bath').toString('base64url')}}});throw Error('unexpected request')};
 const res=await habitatGmailStage({sub:env.HABITAT_GMAIL_OWNER_ID},send,respond,env,fetcher);
 assert.equal(res.status,200);assert.equal(res.body.items.length,1);assert.equal(res.body.items[0].records.length,1);assert(!calls.some(u=>u.includes('/seen?')||u.includes('bad?format=full')));
 assert(!JSON.stringify(res).includes(env.HABITAT_GMAIL_REFRESH_TOKEN));
});

test('HTML-only alert tables expose text facts but never link targets, scripts or tracking attributes',async()=>{
 const {visibleAlertText}=await import('../lib/habitat-gmail.mjs');
 const input='<html><head><style>.x{display:none}</style></head><body><script>$900 per week 12 Evil Street, Sydney 2 beds 1 bath</script><table><tr><td><a href="https://tracker.example/secret">$750 per week</a></td></tr><tr><td>15/38-40 Sample Street, Peakhurst</td></tr><tr><td>2</td><td>beds</td><td>2</td><td>baths</td><td>1</td><td>car</td></tr></table><table><tr><td>$650&nbsp;per week</td></tr><tr><td>14/69 Example Street, Rockdale</td></tr><tr><td>2</td><td>beds</td><td>1</td><td>bath</td></tr></table></body></html>';
 const text=visibleAlertText(input),rows=alertCandidates(text);
 assert.equal(rows.length,2);
 assert.deepEqual(rows.map(r=>[r.rent,r.beds,r.baths,r.parking]),[[750,2,2,1],[650,2,1,null]]);
 assert(!text.includes('tracker.example'));assert(!text.includes('Evil Street'));assert(rows.every(r=>!r.url));
 assert.equal(alertCandidates('$750 per week text with no real property 2 beds 1 bath').length,0);
});

test('featured home subject yields review-only address, never fabricated listing facts',async()=>{
 const {singleListingCandidate}=await import('../lib/habitat-gmail.mjs');
 const rows=singleListingCandidate('7/20 Example Road, Miranda NSW 2228 nsw: For rent','noreply@domain.com.au');
 assert.equal(rows.length,1);assert.equal(rows[0].address,'7/20 Example Road, Miranda, NSW 2228');assert.equal(rows[0].rent,null);assert.equal(rows[0].beds,null);assert.equal(rows[0].listingStatus,'Review');assert.equal(rows[0].url,'');
 assert.deepEqual(singleListingCandidate('7/20 Example Road, Miranda NSW 2228 nsw: For rent','unknown@example.com'),[]);assert.deepEqual(singleListingCandidate('Status change on 7/20 Example Road, Miranda NSW 2228','noreply@domain.com.au'),[]);
});
