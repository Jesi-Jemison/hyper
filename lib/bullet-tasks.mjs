import { validateWorkspace } from './local-core.mjs';

// Only the two lists explicitly granted by the owner may leave Hyper.
export const sharedChecklist = (items,grant) => items.filter(item=>
  (item.list==='quick'&&grant.bullet_quick===true)||(item.list==='mistress'&&grant.bullet_mistress===true))
  .map(({id,title,done,list})=>({id,title,done,list}));

export function bulletTaskChange(input, command) {
  const data = validateWorkspace(input);
  const grant = data.user_preferences.find(row => row.bullet_connection === true);
  if (!grant) throw new Error('Reconnect Bullet before updating tasks.');
  if (command.action === 'bullet-complete') {
    if (grant.bullet_write !== true) throw new Error('Enable task completion in the connection settings.');
    if (typeof command.done !== 'boolean') throw new Error('Invalid completion state.');
    const selected = new Set(grant.bullet_projects ?? []);
    const item = command.source === 'task'
      ? data.tasks.find(row => row.id === command.id && selected.has(row.project_id))
      : data.checklist.find(row => row.id === command.id &&
        ((row.list === 'quick' && grant.bullet_quick === true) || (row.list === 'mistress' && grant.bullet_mistress === true)));
    if (!item) throw new Error('This item is no longer shared.');
    const previous = command.source === 'task' ? item.status === 'done' : item.done;
    if (previous !== command.expectedDone) throw new Error('This task changed. Refresh before trying again.');
    if (command.source === 'task') item.status = command.done ? 'done' : 'backlog';
    else { item.done = command.done; if(command.done)item.completedAt=new Date().toISOString();else delete item.completedAt; }
    item.updated_at = new Date().toISOString();
  } else {
    if (grant.bullet_receive !== true) throw new Error('Enable sharing Bullet tasks in connection settings.');
    if (!Array.isArray(command.tasks) || command.tasks.length > 500) throw new Error('Share up to 500 tasks.');
    const previous = new Map((grant.bullet_tasks ?? []).map(row => [row.id,row]));
    const ids = new Set();
    grant.bullet_tasks = command.tasks.map(row => {
      if (typeof row.id !== 'string' || row.id.length > 100 || ids.has(row.id) ||
        typeof row.title !== 'string' || !row.title.trim() || row.title.length > 500 ||
        typeof row.updated !== 'string' || !Number.isFinite(Date.parse(row.updated)) ||
        !['Open','Complete','Deferred','Cancelled'].includes(row.status) ||
        !/^\d{4}-\d{2}-\d{2}$/.test(row.date)) throw new Error('Invalid shared Bullet task.');
      ids.add(row.id);
      const old = previous.get(row.id);
      return {id:row.id,title:row.title,date:row.date,status:old?.updated === row.updated ? old.status : row.status,updated:row.updated};
    });
  }
  return validateWorkspace(data);
}
