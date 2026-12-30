import test from 'node:test'
import assert from 'node:assert/strict'
import {reportDelta} from '../lib/habitat-search.mjs'
test('first report accepts a null baseline and unchanged homes do not repeat',()=>{
 const rows=[{id:'home',inspections:[]}]
 const first=reportDelta(rows,null)
 assert.equal(first.changes.length,1)
 assert.equal(reportDelta(rows,first.snapshot).changes.length,0)
})
