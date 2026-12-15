'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronDown, ChevronUp, Plus } from 'lucide-react';
import { changeChecklist } from '@/lib/local-store';
import type { ChecklistItem, Project } from '@/lib/models';
import type { ChecklistChange } from '@/lib/local-core.mjs';

export function Checklist({ list, items, projects, onError }: {
  list: 'quick' | 'mistress';
  items: ChecklistItem[];
  projects: Project[];
  onError: (message: string) => void;
}) {
  const [title, setTitle] = useState('');
  const [saving, setSaving] = useState(false);
  const [moving, setMoving] = useState('');
  const [destination, setDestination] = useState('');
  const choices = projects.filter(project => project.lifecycle !== 'archived').sort((a, b) => a.name.localeCompare(b.name));
  const rows = items.filter(item => item.list === list);

  async function save(change: ChecklistChange) {
    setSaving(true);
    onError('');
    try {
      await changeChecklist(change);
      if (change.type === 'add') setTitle('');
      if (change.type === 'project' || change.type === 'mistress') setMoving('');
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Could not save the checklist.');
    } finally {
      setSaving(false);
    }
  }

  return <section className="panel top-gap">
    <div className="panel-heading">
      <h2>{list === 'quick' ? 'Quick checklist' : 'Master to-do list'}</h2>
      {list === 'quick' && <Link href="/mistress" className="inline-link">Open Mistress</Link>}
    </div>
    <form className="checklist-add" onSubmit={event => { event.preventDefault(); if (title.trim()) void save({ type: 'add', title, list }); }}>
      <input value={title} onChange={event => setTitle(event.target.value)} aria-label="New to-do"
        placeholder="Add a to-do" maxLength={240} required />
      <button className="button primary small" type="submit" disabled={saving || !title.trim()}><Plus size={16}/> Add</button>
    </form>
    <ul className="checklist-rows">
      {rows.map((item, index) => <li key={item.id}>
        <div className="checklist-row">
          <label className={item.done ? 'is-complete' : ''}>
            <input type="checkbox" checked={item.done} disabled={saving} onChange={() => void save({ type: 'toggle', id: item.id })}/>
            <span>{item.title}</span>
          </label>
          <div className="actions">
            <button className="icon-button" type="button" aria-label={`Move up: ${item.title}`} disabled={saving || index === 0}
              onClick={() => void save({ type: 'reorder', id: item.id, direction: -1 })}><ChevronUp size={17}/></button>
            <button className="icon-button" type="button" aria-label={`Move down: ${item.title}`} disabled={saving || index === rows.length - 1}
              onClick={() => void save({ type: 'reorder', id: item.id, direction: 1 })}><ChevronDown size={17}/></button>
            {list === 'quick' && <button className="button secondary small" type="button" disabled={saving}
              aria-expanded={moving === item.id} onClick={() => { setDestination(''); setMoving(moving === item.id ? '' : item.id); }}>Move to…</button>}
          </div>
        </div>
        {moving === item.id && <form className="checklist-add" onSubmit={event => {
          event.preventDefault();
          if (destination === 'mistress') void save({ type: 'mistress', id: item.id });
          else if (destination) void save({ type: 'project', id: item.id, projectId: destination });
        }}>
          <select aria-label="Move destination" value={destination} onChange={event => setDestination(event.target.value)} required>
            <option value="">Choose a destination</option><option value="mistress">Mistress</option>
            {choices.length > 0 && <optgroup label="Move to project">{choices.map(project => <option value={project.id} key={project.id}>{project.name}</option>)}</optgroup>}
          </select>
          <button className="button primary small" type="submit" disabled={saving || !destination}>Move</button>
        </form>}
      </li>)}
    </ul>
    {rows.length === 0 && <p className="muted">No to-dos yet.</p>}
  </section>;
}
