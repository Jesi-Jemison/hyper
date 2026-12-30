import test from 'node:test'
import assert from 'node:assert/strict'
import {reportDelta} from '../lib/habitat-search.mjs'
test('first report accepts a null baseline and unchanged homes do not repeat',()=>{
 const rows=[{id:'home',inspections:[]}]
 const first=reportDelta(rows,null)
 assert.equal(first.changes.length,1)
 assert.equal(reportDelta(rows,first.snapshot).changes.length,0)
})

test('personal buffer, zero override, reset, missing origin and stale routes',async()=>{
 const {journey,clock}=await import('../lib/habitat-search.mjs')
 const homes=[{id:'a',address:'Main',inspections:[{id:'i',date:'2030-01-02',start:'13:00',end:'13:15',intention:'Going',availability:'Scheduled'}]}]
 const prefs={places:[{address:'Home',mode:'driving'}],arrivalBuffer:10,visitBuffers:{},legs:{}}
 const leg=()=>journey(homes,'2030-01-02',{duration:10,buffer:20},prefs)[0]
 prefs.legs[leg().key]=16
 assert.equal(clock(leg().depart),'12:34')
 prefs.visitBuffers['a/i']=0
 assert.equal(clock(leg().depart),'12:44')
 delete prefs.visitBuffers['a/i']
 assert.equal(clock(leg().depart),'12:34')
 prefs.places[0].address='Elsewhere'
 assert.equal(leg().depart,null)
 prefs.places[0].address=''
 prefs.legs[leg().key]=10
 assert.equal(leg().depart,null)
})
