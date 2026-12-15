'use client';

import Image from 'next/image';
import { useEffect, useState, type ChangeEvent } from 'react';
import type { Project } from '@/lib/models';

type Asset = { id: string; project_id: string; kind: 'icon' | 'file'; filename: string; mime: string; updated_at: string };
type IconVersion = Pick<Asset, 'project_id' | 'updated_at'>;

function endpoint(action: string, values: Record<string, string> = {}) {
  return '/api/workspace?' + new URLSearchParams({ assets: action, ...values });
}

async function request<T>(action: string, values?: Record<string, string>, options?: RequestInit): Promise<T> {
  const response = await fetch(endpoint(action, values), { ...options, cache: 'no-store' });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Project files are unavailable.');
  return data;
}

export async function readProjectIcons() {
  const icons = await request<IconVersion[]>('icons');
  return Object.fromEntries(icons.map(icon => [icon.project_id, icon.updated_at]));
}

export function ProjectMark({ project, version, small = false }: { project: Project; version?: string; small?: boolean }) {
  const source = version ? endpoint('download', { project: project.id, id: project.id, version }) : '';
  const [failed, setFailed] = useState('');
  return <span className={`project-monogram${small ? ' sm' : ''}`}>
    {source && failed !== source ? <Image src={source} alt="" width={44} height={44} unoptimized
      onError={() => setFailed(source)} /> : project.name.slice(0, 2).toUpperCase()}
  </span>;
}

async function cropSquare(file: File) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) throw new Error('Choose a PNG, JPEG or WebP image.');
  if (file.size > 12000000) throw new Error('Choose an image up to 12 MB.');
  const image = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 384;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Image resizing is unavailable.');
    const size = Math.min(image.width, image.height);
    context.drawImage(image, (image.width - size) / 2, (image.height - size) / 2, size, size, 0, 0, 384, 384);
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => {
      if (blob) resolve(blob);
      else reject(new Error('Could not resize this image.'));
    }, 'image/webp', 0.87));
  } finally {
    image.close();
  }
}

export function ProjectFiles({ project, signedIn, onIconChange }: {
  project: Project;
  signedIn: boolean;
  onIconChange: () => Promise<void>;
}) {
  const [assets, setAssets] = useState<Asset[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const projectId = project.id;

  useEffect(() => {
    if (!signedIn) return;
    let active = true;
    request<Asset[]>('list', { project: projectId }).then(rows => {
      if (active) setAssets(rows);
    }).catch(error => {
      if (active) setError(error instanceof Error ? error.message : 'Could not load project files.');
    });
    return () => { active = false; };
  }, [projectId, signedIn]);

  async function update(action: () => Promise<unknown>, icon: boolean) {
    setBusy(true);
    setError('');
    try {
      await action();
      setAssets(await request<Asset[]>('list', { project: projectId }));
      if (icon) await onIconChange();
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not update project files.');
    } finally {
      setBusy(false);
    }
  }

  function upload(event: ChangeEvent<HTMLInputElement>, icon: boolean) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    void update(async () => {
      if (!icon && file.size > 4000000) throw new Error('Choose a file up to 4 MB.');
      const body = icon ? await cropSquare(file) : file;
      await request('upload', { project: projectId, kind: icon ? 'icon' : 'file', filename: file.name },
        { method: 'POST', body, headers: { 'Content-Type': body.type || 'application/octet-stream' } });
    }, icon);
  }

  function remove(asset: Asset) {
    if (!window.confirm(`Remove ${asset.kind === 'icon' ? 'the project icon' : asset.filename} from this project?`)) return;
    void update(() => request('remove', { project: projectId, id: asset.id }, { method: 'POST' }), asset.kind === 'icon');
  }

  const icon = assets?.find(asset => asset.kind === 'icon');
  const attachments = assets?.filter(asset => asset.kind === 'file');
  return <section className="panel">
    <div className="panel-heading"><h2>Project files</h2></div>
    {!signedIn ? <p>Sign in from Settings to upload files and sync them across devices.</p> : <>
      {error && <p className="notice error" role="alert">{error}</p>}
      <div className="data-row">
        <div className="actions"><ProjectMark project={project} version={icon?.updated_at}/><strong>Project icon</strong></div>
        <div className="actions">
          <label className="button secondary small file-button">{icon ? 'Replace icon' : 'Upload icon'}
            <input type="file" aria-label={icon ? 'Replace project icon' : 'Upload project icon'} disabled={busy}
              accept="image/png,image/jpeg,image/webp" onChange={event => upload(event, true)}/>
          </label>
          {icon && <button type="button" className="button ghost small" disabled={busy} onClick={() => remove(icon)}>Remove icon</button>}
        </div>
      </div>
      <p className="muted small-text">Images are centre-cropped to a square. The project initials appear when no icon is available.</p>
      <div className="panel-heading top-gap">
        <h3>Attachments</h3>
        <label className="button secondary small file-button">Upload file
          <input type="file" aria-label="Upload project attachment" disabled={busy} accept=".md,.markdown,.pdf,.css,.txt"
            onChange={event => upload(event, false)}/>
        </label>
      </div>
      <p className="muted small-text">Markdown, PDF, CSS or plain text, up to 4 MB per file.</p>
      {busy && <p role="status">Updating project files…</p>}
      {attachments?.map(file => <div className="data-row" key={file.id}>
        <strong className="data-primary">{file.filename}</strong>
        <a className="button secondary small" href={endpoint('download', { project: projectId, id: file.id })}>Download</a>
        <button type="button" className="button ghost small" disabled={busy} onClick={() => remove(file)}
          aria-label={`Remove ${file.filename}`}>Remove</button>
      </div>)}
      {attachments?.length === 0 && <p className="muted">No attachments yet.</p>}
      {!assets && !error && <p className="muted" role="status">Loading files…</p>}
    </>}
  </section>;
}
