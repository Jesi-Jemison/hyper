import { randomUUID } from 'node:crypto';

const table = '/rest/v1/playwith_workspaces';
const maxBytes = 3_000_000;
const revisionPattern = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const allowedFields = new Set([
  'version', 'step', 'quiz', 'skulls', 'wins', 'mastery', 'sessions', 'arcadeCleared', 'lastLesson',
]);

export async function playWithWorkspace(method, body, send, respond, user) {
  const owner = 'user_id=eq.' + user.sub;
  if (method === 'GET') {
    const response = await send(`${table}?select=revision,data&${owner}`);
    if (response.status === 401 || response.status === 403) return respond({ mode: 'sign-in' }, 401);
    if (!response.ok) throw new Error('Play With workspace read failed');
    const [row] = await response.json();
    return respond({ mode: 'account', userId: user.sub, revision: row?.revision ?? null, data: row?.data ?? null });
  }
  const conflict = () => respond({ error: 'Your Play With workspace changed. Refresh before continuing.' }, 409);
  if (!body || body.userId !== user.sub) return conflict();

  const { revision, data, action } = body;
  if (revision !== null && (typeof revision !== 'string' || !revisionPattern.test(revision))) {
    return respond({ error: 'Invalid workspace revision.' }, 400);
  }
  if (action === 'delete') {
    if (!revision || body.confirmed !== true) return respond({ error: 'Confirm removal of the saved workspace.' }, 400);
    const result = await send(`${table}?select=revision&${owner}&revision=eq.${revision}`, {
      method: 'DELETE', headers: { Prefer: 'return=representation' },
    });
    if (result.status === 401 || result.status === 403) return respond({ mode: 'sign-in' }, 401);
    if (!result.ok) throw new Error('Play With workspace deletion failed');
    return (await result.json()).length ? respond({ removed: true }) : conflict();
  }
  if (action !== 'write' || (revision === null && body.confirmed !== true)) {
    return respond({ error: 'Confirm the first backup before enabling Play With sync.' }, 400);
  }
  if (!data || data.version !== 1 || Object.keys(data).some(field => !allowedFields.has(field)) ||
      !['step', 'skulls', 'wins', 'sessions'].every(field => Array.isArray(data[field]))) {
    return respond({ error: 'Choose supported Play With progress data.' }, 400);
  }
  if (Buffer.byteLength(JSON.stringify(data)) > maxBytes) {
    return respond({ error: 'This workspace is too large to sync. Export your Play With backup.' }, 413);
  }

  const initial = revision === null;
  const row = { revision: randomUUID(), data, updated_at: new Date().toISOString() };
  const result = await send(initial ? `${table}?select=revision` :
    `${table}?select=revision&${owner}&revision=eq.${revision}`, {
    method: initial ? 'POST' : 'PATCH',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify(initial ? { ...row, user_id: user.sub } : row),
  });
  if (result.status === 401 || result.status === 403) return respond({ mode: 'sign-in' }, 401);
  if (result.status === 409) return conflict();
  if (!result.ok) throw new Error('Play With workspace write failed');
  const [saved] = await result.json();
  return saved ? respond({ revision: saved.revision }) : conflict();
}
