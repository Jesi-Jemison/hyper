import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createEmptyWorkspace,validateWorkspace,upsertSnapshot,deleteSnapshot,makeBackup,parseBackup} from '../lib/local-core.mjs';
const seed=JSON.parse(readFileSync(new URL('../lib/integration-candidates.json',import.meta.url),'utf8'));
test('older workspaces gain empty integration collection',()=>assert.deepEqual(validateWorkspace({}).integrations,[]));
test('all catalogue rows validate and backup restores records',()=>{let state=createEmptyWorkspace();for(const row of seed)state=upsertSnapshot(state,'integrations',row);assert.equal(state.integrations.length,seed.length);assert.deepEqual(parseBackup(makeBackup(state)).integrations,state.integrations);assert.equal(deleteSnapshot(state,'integrations',state.integrations[0].id).integrations.length,seed.length-1);});
test('reject secret fields, URL credentials and environment values',()=>{const row={name:'test',category:'API',status:'research'};for(const extra of [{password:'x'},{docs:'https://user:secret@example.com/'},{endpoint:'https://example.com/?key=x'},{env_names:'KEY=secret'}])assert.throws(()=>upsertSnapshot(createEmptyWorkspace(),'integrations',{...row,...extra}));});
