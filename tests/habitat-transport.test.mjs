import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveAddress,centralStop,stopFinderURL} from '../lib/habitat-transport.mjs';

const house={type:'singlehouse',buildingNumber:'10',streetName:'Example Street',parent:{type:'locality',name:'Miranda'},coord:[-34.03,151.1]};
test('address matching requires a unique building, street and suburb in NSW',()=>{
 assert.deepEqual(resolveAddress('3/10 Example St, Miranda, NSW 2228','Miranda',[house]),{latitude:-34.03,longitude:151.1,match:'exact-address'});
 assert.equal(resolveAddress('3/10 Example St, Miranda','Miranda',[house,house]),null);
 assert.equal(resolveAddress('3/10 Example St, Miranda','Miranda',[{...house,parent:{name:'Sutherland'}}]),null);
 assert.equal(resolveAddress('3/10 Example St, Miranda','Miranda',[{...house,type:'locality'}]),null);
 assert.equal(resolveAddress('3/10 Example St, Miranda','Miranda',[{...house,coord:[151.1,-34.03]}]),null);
});
test('Central stop resolution rejects ambiguity and request URL has no key',()=>{
 assert.equal(centralStop([{type:'stop',id:'123',name:'Central Station'}]),'123');
 assert.equal(centralStop([{type:'stop',id:'123',name:'Central Station'},{type:'stop',id:'456',name:'Central Station'}]),null);
 assert.equal(centralStop([{type:'platform',id:'123',name:'Central Station'}]),null);
 assert.equal(stopFinderURL('Central Station').searchParams.get('type_sf'),'any');
 assert.throws(()=>stopFinderURL(''));
});
