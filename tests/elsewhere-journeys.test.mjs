import assert from 'node:assert/strict';
import test from 'node:test';
import { elsewhereJourneys } from '../lib/elsewhere-journeys.mjs';

const user = {sub:'00000000-0000-4000-8000-000000000001'};
const visit = {action:'bullet-visit',userId:user.sub,item:{id:'place:visit-1',
  title:'Harbour',area:'Sydney',zone:'Australia/Sydney',date:'2026-12-01',kind:'visit',notes:'Shared on purpose'}};
const respond = (body,status=200) => ({body,status});
const okay = (value) => ({ok:true,status:200,json:async()=>value});

test('Elsewhere handoff preserves an existing Bullet entry and respects journal opt-in',async()=>{
  const unset=await elsewhereJourneys(visit,async()=>okay([]),respond,user);
  assert.equal(unset.status,403);
  const existing=await elsewhereJourneys(visit,async(path,options)=>{
    assert.equal(options,undefined);
    if(path.includes('hyper_workspaces')) return okay([{data:{user_preferences:[{bullet_journal:true}]}}]);
    return okay([{revision:2,records:[{id:'elsewhere-place:visit-1',notes:'Edited in Bullet'}]}]);
  },respond,user);
  assert.deepEqual(existing.body,{existing:true});
});

test('Elsewhere sends only the selected note and rejects a changed account',async()=>{
  const send=async(path,options)=>{
    if(path.includes('hyper_workspaces')) return okay([{data:{user_preferences:[{bullet_journal:true}]}}]);
    if(!options) return okay([{revision:2,records:[]}]);
    assert.match(path,/revision=eq.2/);
    const {records,revision}=JSON.parse(options.body);
    assert.equal(revision,3);
    assert.equal(records[0].notes,'Shared on purpose');
    return okay([{revision:3}]);
  };
  assert.equal((await elsewhereJourneys(visit,send,respond,user)).body.revision,3);
  assert.equal((await elsewhereJourneys({...visit,userId:'other'},send,respond,user)).status,409);
});

test('weather uses a matching cached day and bounded distance',async()=>{
  const result=await elsewhereJourneys({ action:'weather-history',userId:user.sub,date:'2026-12-01',
    latitude:-33.87,longitude:151.21 },async(path)=>{
      assert.match(path,/weather_date=eq.2026-12-01/);
      return okay([
        {latitude:-34.16,longitude:151.21,city:'Far',temperature_2m_mean:20},
        {latitude:-33.87,longitude:151.21,city:'Sydney',temperature_2m_mean:21,precipitation_sum:0,source:'Archive'}
      ]);
    },respond,user);
  assert.match(result.body.weather,/Sydney.*21 °C mean.*0 mm rain/);
  assert.doesNotMatch(result.body.weather,/Far/);
});
