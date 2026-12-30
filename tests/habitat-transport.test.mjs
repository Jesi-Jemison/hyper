import test from 'node:test';
import assert from 'node:assert/strict';
import {buildingAddress,resolveAddress,centralStop,stopFinderURL,calculateJourney,validReferenceDate} from '../lib/habitat-transport.mjs';

const house={type:'singlehouse',buildingNumber:'10',streetName:'Example Street',parent:{type:'locality',name:'Miranda'},coord:[-34.03,151.1]};
test('address matching requires a unique building, street and suburb in NSW',()=>{
 assert.deepEqual(resolveAddress('3/10 Example St, Miranda, NSW 2228','Miranda',[house]),{latitude:-34.03,longitude:151.1,match:'exact-address'});
 assert.equal(resolveAddress('3/10 Example St, Miranda','Miranda',[house,house]),null);
 assert.equal(resolveAddress('3/10 Example St, Miranda','Miranda',[{...house,parent:{name:'Sutherland'}}]),null);
 assert.equal(resolveAddress('3/10 Example St, Miranda','Miranda',[{...house,type:'locality'}]),null);
 assert.equal(resolveAddress('3/10 Example St, Miranda','Miranda',[{...house,coord:[151.1,-34.03]}]),null);
});
test('journey lookup uses only an owned workspace property and fails closed on ambiguity',async()=>{
 const workspace={properties:[{id:'p1',address:'3/10 Example St, Miranda, NSW 2228',suburb:'Miranda'}]};
 const calls=[];
 const fetchImpl=async(url,options)=>{calls.push({url,options});const path=url.pathname;
  if(path.endsWith('/stop_finder'))return {ok:true,json:async()=>({locations:url.searchParams.get('name_sf')==='Central Station'?[{type:'stop',id:'123',name:'Central Station'}]:[house]})};
  return {ok:true,json:async()=>({journeys:[{legs:[{duration:1800,origin:{departureTimePlanned:'2026-12-20T21:00:00Z'},destination:{arrivalTimePlanned:'2026-12-20T21:30:00Z'},transportation:{product:{class:1}}}]}]})};};
 const checkedAt=new Date('2026-12-19T00:00:00Z');
 const result=await calculateJourney({workspace,propertyId:'p1',date:'20261221',apiKey:'example-key',fetchImpl,checkedAt});
 assert.equal(result.minutes,30);assert.equal(result.status,'planned');assert.equal(result.addressMatch,'exact-address');assert.equal(calls[0].url.searchParams.get('name_sf'),'10 Example St Miranda');assert.equal(result.referenceTime,'08:30');assert.equal(calls.length,3);
 assert(calls.every(c=>!c.url.href.includes('example-key')&&c.options.headers.Authorization==='apikey example-key'));
 assert.equal((await calculateJourney({workspace,propertyId:'other',date:'20261221',apiKey:'example-key',fetchImpl,checkedAt})).reason,'property-not-found');
 assert.equal(calls.length,3);
 const lateFetch=async(url,options)=>url.pathname.endsWith('/stop_finder')?fetchImpl(url,options):({ok:true,json:async()=>({journeys:[{legs:[{origin:{departureTimePlanned:'2026-12-20T21:00:00Z'},destination:{arrivalTimePlanned:'2026-12-20T22:00:00Z'},transportation:{product:{class:1}}}]}]})});
 assert.equal((await calculateJourney({workspace,propertyId:'p1',date:'20261221',apiKey:'example-key',fetchImpl:lateFetch,checkedAt})).reason,'journey-outside-reference');
});
test('reference date is a valid future Sydney weekday within the provider window',()=>{
 const now=new Date('2026-12-19T00:00:00Z');
 assert.equal(validReferenceDate('20261221',now),true);
 for(const invalid of ['20261219','20261220','20261301','20270104','bad'])assert.equal(validReferenceDate(invalid,now),false);
});
test('Central stop resolution rejects ambiguity and request URL has no key',()=>{
 assert.equal(centralStop([{type:'stop',id:'123',name:'Central Station'}]),'123');
 assert.equal(centralStop([{type:'stop',id:'123',name:'Central Station'},{type:'stop',id:'456',name:'Central Station'}]),null);
 assert.equal(centralStop([{type:'platform',id:'123',name:'Central Station'}]),null);
 assert.equal(stopFinderURL('Central Station').searchParams.get('type_sf'),'any');
 assert.throws(()=>stopFinderURL(''));
});

test('selects a valid planned alternative after a late first result, using Sydney time',async()=>{
 const workspace={properties:[{id:'p1',address:'3/10 Example St, Miranda, NSW 2228',suburb:'Miranda'}]};
 const trip=(departure,arrival)=>({legs:[{origin:{departureTimePlanned:departure},destination:{arrivalTimePlanned:arrival},transportation:{product:{class:1}}}]});
 const late=trip('2026-12-20T21:00:00Z','2026-12-20T21:31:00Z');
 const valid=trip('2026-12-21T07:40:00+11:00','2026-12-21T08:20:00+11:00');
 const earlier=trip('2026-12-20T20:15:00Z','2026-12-20T21:00:00Z');
 let trips=0;
 const fetchImpl=async(url)=>url.pathname.endsWith('/stop_finder')?{ok:true,json:async()=>({locations:url.searchParams.get('name_sf')==='Central Station'?[{type:'stop',id:'123',name:'Central Station'}]:[house]})}:{ok:true,json:async()=>({journeys:++trips===1?[late,earlier,valid]:[]})};
 const result=await calculateJourney({workspace,propertyId:'p1',date:'20261221',apiKey:'example-key',fetchImpl,checkedAt:new Date('2026-12-19T00:00:00Z')});
 assert.equal(result.minutes,40);assert.equal(result.arrival,'2026-12-20T21:20:00.000Z');assert.equal(trips,1);
});
test('bounded earlier search never relaxes reference cutoff and rejects ambiguous timezone',async()=>{
 const workspace={properties:[{id:'p1',address:'10 Example St, Miranda',suburb:'Miranda'}]};
 const trip=(departure,arrival)=>({legs:[{origin:{departureTimePlanned:departure},destination:{arrivalTimePlanned:arrival},transportation:{product:{class:1}}}]});
 const times=[];
 const fetchImpl=async(url)=>url.pathname.endsWith('/stop_finder')?{ok:true,json:async()=>({locations:url.searchParams.get('name_sf')==='Central Station'?[{type:'stop',id:'123',name:'Central Station'}]:[house]})}:{ok:true,json:async()=>{const t=url.searchParams.get('itdTime');times.push(t);assert.equal(url.searchParams.get('TfNSWTR'),'false');return {journeys:t==='0830'?[trip('2026-12-20T21:00:00Z','2026-12-20T21:30:01Z'),trip('2026-12-21T07:00:00','2026-12-21T08:00:00')]:[trip('2026-12-20T20:00:00Z','2026-12-20T20:45:00Z')]}}};
 const result=await calculateJourney({workspace,propertyId:'p1',date:'20261221',apiKey:'example-key',fetchImpl,checkedAt:new Date('2026-12-19T00:00:00Z')});
 assert.equal(result.minutes,45);assert.equal(result.referenceTime,'08:30');assert.deepEqual(times,['0830','0800']);
});

test('search compact building first, retry full unit-free address on a miss, never on ambiguity',async()=>{
 const calls=[];
 const run=first=>calculateJourney({workspace:{properties:[{id:'p',address:'1/10 Example St, Miranda NSW 2228',suburb:'Miranda'}]},propertyId:'p',date:'20261221',checkedAt:new Date('2026-12-19T00:00:00Z'),apiKey:'fixture',fetchImpl:async url=>{
  const name=url.searchParams.get('name_sf');calls.push(name);
  return Response.json({locations:name==='Central Station'?[]:calls.length===1?first:[house]});
 }});
 assert.equal((await run([])).reason,'central-not-uniquely-matched');
 assert.deepEqual(calls,['10 Example St Miranda','10 Example St, Miranda NSW 2228','Central Station']);
 calls.length=0;
 assert.equal((await run([house,house])).reason,'address-not-uniquely-matched');
 assert.equal(calls.length,1);
});
test('explicit Sydney Metro service labels count as transit',async()=>{
 const {summariseJourney}=await import('../lib/habitat-trip-planner.mjs');
 const j=summariseJourney({legs:[{origin:{departureTimePlanned:'2026-12-20T21:00:00Z'},destination:{arrivalTimePlanned:'2026-12-20T21:10:00Z'},transportation:{name:'Sydney Metro Network M1 Metro North West & Bankstown Line'}}]});
 assert.equal(j.legs[0].mode,'Metro');assert.equal(j.transfers,0);
});

test('unit-free building-first query supports Australian apartment formats without changing stored address',()=>{
 const examples=[
  '3/10 Example St, Miranda NSW 2228',
  'Unit 3/10 Example St, Miranda',
  'Apartment 3, 10 Example St, Miranda',
  'Apt. 3 10 Example St Miranda NSW 2228',
  'U3/10 Example St, Miranda',
  'G03/10 Example St Miranda',
  '10 Example St, Miranda',
  'Flat 3, 10 Example St'
 ];
 for(const address of examples){
  assert.equal(buildingAddress(address,'Miranda').query,'10 Example St Miranda',address);
  assert.equal(resolveAddress(address,'Miranda',[house])?.match,'exact-address',address);
 }
 assert.equal(buildingAddress('Apartment 24, 513–517 Kingsway, Miranda NSW 2228','Miranda').query,'513-517 Kingsway Miranda');
 assert.equal(buildingAddress('Example St','Miranda'),null);
 assert.equal(buildingAddress('Unit 3','Miranda'),null);
});
test('fuzzy matches a unique explicit street-number range only, preserves suffixes and rejects adjacent or wrong addresses',()=>{
 const at=n=>({...house,buildingNumber:n});
 assert.equal(resolveAddress('2/10–14 Example St','Miranda',[at('12')])?.match,'building-range-estimate');
 assert.equal(resolveAddress('12 Example St','Miranda',[at('10–14')])?.match,'building-range-estimate');
 assert.equal(resolveAddress('2/10–14 Example St','Miranda',[at('10-14'),at('12')])?.match,'exact-address');
 assert.equal(resolveAddress('2/10–14 Example St','Miranda',[at('10'),at('12')]),null);
 assert.equal(resolveAddress('2/10–14 Example St','Miranda',[at('11')]),null);
 assert.equal(resolveAddress('10 Example St','Miranda',[at('11')]),null);
 assert.equal(resolveAddress('10A Example St','Miranda',[at('10')]),null);
 assert.equal(resolveAddress('10A Example St','Miranda',[at('10A')])?.match,'exact-address');
 assert.equal(resolveAddress('2/10–14 Example St','Miranda',[{...at('12'),streetName:'Other Street'}]),null);
 assert.equal(resolveAddress('2/10–14 Example St','Miranda',[{...at('12'),parent:{type:'locality',name:'Sutherland'}}]),null);
});
test('bounded range retry queries first building number and saves range provenance; ambiguous results stop',async()=>{
 const property={id:'p',address:'Unit 24, 513–517 Kingsway, Miranda NSW 2228',suburb:'Miranda'};
 const calls=[];const candidate={...house,buildingNumber:'513',streetName:'Kingsway'};
 let multiple=false;
 const options={workspace:{properties:[property]},propertyId:'p',date:'20261221',apiKey:'fixture',checkedAt:new Date('2026-12-19T00:00:00Z')};
 const fetchImpl=async url=>{
  if(url.pathname.endsWith('/stop_finder')){
   const query=url.searchParams.get('name_sf');calls.push(query);
   const locations=query==='Central Station'?[{type:'stop',name:'Central Station',id:'123'}]:query==='513 Kingsway Miranda'?[candidate]:multiple?[candidate,{...candidate,buildingNumber:'515'}]:[];
   return Response.json({locations});
  }
  return Response.json({journeys:[{legs:[{origin:{departureTimePlanned:'2026-12-20T21:00:00Z'},destination:{arrivalTimePlanned:'2026-12-20T21:30:00Z'},transportation:{product:{class:1}}}]}]});
 };
 const result=await calculateJourney({...options,fetchImpl});
 assert.equal(result.status,'planned');assert.equal(result.addressMatch,'building-range-estimate');
 assert.deepEqual(calls,['513-517 Kingsway Miranda','513 Kingsway Miranda','Central Station']);
 assert.equal(property.address,'Unit 24, 513–517 Kingsway, Miranda NSW 2228');
 calls.length=0;multiple=true;
 assert.equal((await calculateJourney({...options,fetchImpl})).reason,'address-not-uniquely-matched');
 assert.deepEqual(calls,['513-517 Kingsway Miranda']);
});
