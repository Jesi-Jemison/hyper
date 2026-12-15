// Only the Elsewhere origin may call this authenticated workspace adapter.
const table = '/rest/v1/elsewhere_workspaces';
const maxBytes = 3_000_000;

export async function elsewhereWorkspace(method, body, request, respond, user) {
  const owner = `user_id=eq.${user.sub}`;
  if (method === 'GET') {
    const result = await request(`${table}?select=revision,data&${owner}`);
    if (result.status === 401 || result.status === 403) return respond({ mode: 'sign-in' }, 401);
    if (!result.ok) throw new Error('Elsewhere workspace read failed');
    const [row] = await result.json();
    return respond({ mode: 'account', userId: user.sub, revision: row?.revision ?? null, data: row?.data ?? null });
  }
  if (!body || body.userId !== user.sub) {
    return respond({ error: 'The active Jesicat account changed. Refresh before saving.' }, 409);
  }

  const { revision, data } = body;
  if ((revision !== null && (!Number.isInteger(revision) || revision < 1 || revision >= 2147483647)) ||
      !data || data.version !== 1 || !['items', 'lists', 'cats', 'smart', 'audit'].every(k => Array.isArray(data[k]))) {
    return respond({ error: 'This atlas or its saved revision is invalid.' }, 400);
  }
  const encoded = JSON.stringify(data);
  if (Buffer.byteLength(encoded) > maxBytes) {
    return respond({ error: 'The atlas is too large to sync. Export a backup or remove large photos.' }, 413);
  }

  const initial = revision === null;
  const result = await request(initial ? `${table}?select=revision`
    : `${table}?select=revision&${owner}&revision=eq.${revision}`, {
    method: initial ? 'POST' : 'PATCH',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify(initial ? { data } : { data, revision: revision + 1 })
  });
  if (result.status === 401 || result.status === 403) return respond({ error: 'Sign in to Jesicat again.' }, 401);
  const conflict = () => respond({ error: 'Your atlas changed on another device. Refresh before saving.' }, 409);
  if (result.status === 409) return conflict();
  if (!result.ok) throw new Error('Elsewhere workspace write failed');
  const [saved] = await result.json();
  return saved ? respond({ revision: saved.revision }) : conflict();
}
