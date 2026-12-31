import test from 'node:test';
import assert from 'node:assert/strict';
import {journey} from '../lib/habitat-search.mjs';
import {digest} from '../lib/habitat-report.mjs';
import {makeRouteEvidence} from '../lib/habitat-journey-evidence.mjs';
const now=new Date('2030-01-01T12:00Z'),date='2030-01-02';
const workspace=()=>({settings:{origin:'Private origin',duration:10,buffer:10,min:600,max:900,beds:2},properties:[{id:'a',address:'Unit 2, 3 Example Street',suburb:'Example',rent:700,listingStatus:'Available',inspections:[{id:'visit',date,start:'10:00',end:'10:30',intention:'Going',availability:'Scheduled'}]}]});
const input={method:'traffic-range',low:12,high:25,provider:'Private provider',note:'Private note',source:'https://example.test/private-source',confirmed:true};
test('digest uses upper bound only for same date, direction, mode and arrival context; never includes private evidence data',()=>{
 const data=workspace(),prefs={places:[{address:'Private address',mode:'driving'}]},s=data.settings;
 const leg=journey(data.properties,date,s,prefs,now)[0];
 prefs.legs={[leg.key]:13};
 prefs.journeyEvidence={[leg.context.key]:makeRouteEvidence(leg.context,input,null,now)};
 const r=digest({workspace:data,prefs},now);
 assert.match(r.text,/25 min est\. · time-specific estimate · leave 09:25 · arrive 09:50/);
 assert.doesNotMatch(r.text,/Private|private-source|12–25|13 min est/);
 const changed=digest({workspace:data,prefs:{...prefs,arrivalBuffer:5}},now);
 assert.match(changed.text,/13 min est\. · previous estimate; timing not verified/);
});
test('failure retains prior route estimate but flags it and does not imply checked timing',()=>{
 const data=workspace(),prefs={places:[{address:'Private address',mode:'driving'}]};
 const leg=journey(data.properties,date,data.settings,prefs,now)[0];
 const before=makeRouteEvidence(leg.context,input,null,now);
 prefs.journeyEvidence={[leg.context.key]:makeRouteEvidence(leg.context,{...input,method:'blocked'},before,now)};
 assert.match(digest({workspace:data,prefs},now).text,/25 min est\. · route check blocked/);
 assert.doesNotMatch(digest({workspace:data,prefs},now).text,/Private/);
});
