import test from 'node:test';
import assert from 'node:assert/strict';
import { playWithWorkspace } from '../lib/playwith-workspace.mjs';

const user = { sub: 'e5e51501-52a0-42cb-b009-53497d6c8154' };
const saved = '73c00d18-b6a0-49af-8592-dfd1558b6ec4';
const data = { version: 1, step: [0, 0, 0, 0, 0, 0], skulls: [], wins: [], sessions: [] };
const respond = (payload, status = 200) => ({ payload, status });
const request = (method, body, send) => playWithWorkspace(method, body, send, respond, user);
const response = (value, status = 200) => new Response(JSON.stringify(value), { status });

test('loads a signed-in empty or current workspace through its owner-scoped REST path', async () => {
  const send = async (path) => {
    assert.equal(path, '/rest/v1/playwith_workspaces?select=revision,data&user_id=eq.' + user.sub);
    return response([{ revision: saved, data }]);
  };
  assert.deepEqual(await request('GET', null, send), {
    status: 200, payload: { mode: 'account', userId: user.sub, revision: saved, data },
  });
  assert.equal((await request('GET', null, async () => response({}, 401))).status, 401);
});

test('requires import confirmation, matching account, and a supported data envelope', async () => {
  const refused = () => assert.fail('Rejected input must not reach Supabase');
  const body = { action: 'write', userId: user.sub, revision: null, data };
  assert.equal((await request('POST', body, refused)).status, 400);
  assert.equal((await request('POST', { ...body, userId: 'different-account' }, refused)).status, 409);
  const confirmed = { ...body, confirmed: true };
  assert.equal((await request('POST', { ...confirmed, data: { ...data, journal: [] } }, refused)).status, 400);
  await request('POST', confirmed, async (path, options) => {
    const row = JSON.parse(options.body);
    assert.equal(path, '/rest/v1/playwith_workspaces?select=revision');
    assert.equal(options.method, 'POST');
    assert.equal(row.user_id, user.sub);
    return response([{ revision: row.revision }]);
  });
});

test('conditional writes and removal conflict when another device has replaced the revision', async () => {
  const body = { userId: user.sub, revision: saved, data };
  for (const [action, method] of [['write', 'PATCH'], ['delete', 'DELETE']]) {
    const result = await request('POST', { ...body, action, confirmed: true }, async (path, options) => {
      assert.ok(path.endsWith('&revision=eq.' + saved));
      assert.ok(path.includes('user_id=eq.' + user.sub));
      assert.equal(options.method, method);
      if (method === 'PATCH') assert.notEqual(JSON.parse(options.body).revision, saved);
      return response([]);
    });
    assert.equal(result.status, 409);
  }
});
