import { randomUUID } from 'node:crypto';
import { type NextRequest, type NextResponse } from 'next/server';

const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const attachmentTypes: Record<string,string> = {
  pdf: 'application/pdf', md: 'text/markdown', markdown: 'text/markdown',
  css: 'text/css', txt: 'text/plain',
};
const imageTypes = new Set(['image/png', 'image/jpeg', 'image/webp']);
const metadata = 'project_id,id,kind,filename,mime,updated_at';

export async function projectFiles(
  request: NextRequest,
  owner: string,
  send: (path: string, options?: RequestInit) => Promise<Response>,
  respond: (payload: unknown, status?: number) => NextResponse,
) {
  const query = request.nextUrl.searchParams;
  const action = query.get('assets');
  const base = '/rest/v1/hyper_project_files';
  const owned = `${base}?user_id=eq.${owner}`;
  if (request.method === 'GET' && action === 'icons') {
    const icons = await send(`${owned}&kind=eq.icon&select=project_id,updated_at`);
    return icons.ok ? respond(await icons.json()) : respond({ error: 'Could not load project icons.' }, 502);
  }
  const project = query.get('project')?.toLowerCase() ?? '';
  const id = query.get('id')?.toLowerCase() ?? '';
  if (!uuid.test(project) || (id && !uuid.test(id))) return respond({ error: 'Invalid file reference.' }, 400);

  const projectPath = `${owned}&project_id=eq.${project}`;
  if (request.method === 'GET' && action === 'list') {
    const files = await send(`${projectPath}&select=${metadata}&order=updated_at.desc`);
    return files.ok ? respond(await files.json()) : respond({ error: 'Could not load project files.' }, 502);
  }
  if (request.method === 'GET' && action === 'download' && id) {
    const result = await send(`${projectPath}&id=eq.${id}&select=filename,mime,kind,content`);
    if (!result.ok) return respond({ error: 'Could not load this file.' }, 502);
    const [file] = await result.json();
    if (!file) return respond({ error: 'File unavailable.' }, 404);
    const bytes = Buffer.from(String(file.content).slice(2), 'hex');
    const filename = encodeURIComponent(String(file.filename)).replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16));
    const inline = file.kind === 'icon' && imageTypes.has(file.mime);
    const payload = respond(null);
    const headers = new Headers(payload.headers);
    headers.set('Content-Type', inline ? file.mime : 'application/octet-stream');
    headers.set('Content-Disposition', (inline ? 'inline' : 'attachment') + "; filename*=UTF-8''" + filename);
    headers.set('X-Content-Type-Options', 'nosniff');
    return new Response(new Uint8Array(bytes), { headers });
  }
  if (request.method === 'POST' && action === 'remove' && id) {
    const result = await send(`${projectPath}&id=eq.${id}`, { method: 'DELETE' });
    return result.ok ? respond({ ok: true }) : respond({ error: 'Could not remove this file.' }, 502);
  }
  if (request.method !== 'POST' || action !== 'upload') return respond({ error: 'Unknown file action.' }, 400);
  const length = Number(request.headers.get('content-length') ?? 0);
  if (length > 4000000) return respond({ error: 'Files can be up to 4 MB.' }, 413);
  const icon = query.get('kind') === 'icon';
  const filename = query.get('filename')?.trim() ?? '';
  if (!filename || filename.length > 180 || /[\u0000-\u001f]/.test(filename)) {
    return respond({ error: 'Choose a file with a valid name.' }, 400);
  }
  const extension = filename.includes('.') ? filename.split('.').at(-1)?.toLowerCase() ?? '' : '';
  const mime = icon ? request.headers.get('content-type') ?? '' : Object.hasOwn(attachmentTypes, extension) ? attachmentTypes[extension] : '';
  if (!mime || (icon && !imageTypes.has(mime))) return respond({ error: icon ? 'Use a PNG, JPEG or WebP image.' : 'Use a Markdown, PDF, CSS or plain text file.' }, 400);
  const bytes = Buffer.from(await request.arrayBuffer());
  if (!bytes.length || bytes.length > (icon ? 512000 : 4000000)) return respond({ error: icon ? 'Choose an icon up to 500 KB.' : 'Choose a file up to 4 MB.' }, 413);
  const timestamp = new Date().toISOString();
  const result = await send(`${base}?on_conflict=user_id,project_id,id`, {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ user_id: owner, project_id: project, id: icon ? project : randomUUID(),
      filename, kind: icon ? 'icon' : 'file', mime, updated_at: timestamp, content: '\\x' + bytes.toString('hex') }),
  });
  return result.ok ? respond({ ok: true }) : respond({ error: 'Could not save this file.' }, 502);
}
