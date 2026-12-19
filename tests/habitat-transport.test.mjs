import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveAddress,centralStop,stopFinderURL,calculateJourney,validReferenceDate} from '../lib/habitat-transport.mjs';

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
 assert.equal(result.minutes,30);assert.equal(result.status,'planned');assert.equal(result.referenceTime,'08:30');assert.equal(calls.length,3);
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
