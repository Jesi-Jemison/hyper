/** Pure domain logic: no network, auth, or UI dependencies. */
export function todayInZone(date = new Date(), zone = 'Australia/Sydney') {
  const parts = new Intl.DateTimeFormat('en-GB',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date);
  const get = type => parts.find(part => part.type===type)?.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}
export function isOverdue(date, today) {return !!date && date < today;}
export function priorityScore(item, today) {
  let score = {critical:80,high:50,medium:25,low:0}[item.priority] ?? 0;
  if(item.due_date && item.due_date < today) score += 100;
  else if(item.due_date===today) score += 70;
  if(item.status==='in_progress') score += 35;
  if(item.status==='ready') score += 20;
  return score;
}
export function nextUp(tasks, today, limit=8) {
  return [...tasks].filter(t => !['done','cancelled','blocked','waiting'].includes(t.status))
    .sort((a,b) => priorityScore(b,today)-priorityScore(a,today) || (a.due_date || '9999').localeCompare(b.due_date || '9999')).slice(0,limit);
}
/** Partition existing tasks once; blocked/waiting take precedence over date. */
export function dailyPriorities(tasks, today) {
  const groups = { overdue: [], due: [], blocked: [], waiting: [], next: [] };
  for (const task of tasks) {
    if (['done', 'cancelled'].includes(task.status)) continue;
    const key = task.status === 'blocked' ? 'blocked' : task.status === 'waiting' ? 'waiting'
      : isOverdue(task.due_date, today) ? 'overdue' : task.due_date === today ? 'due' : 'next';
    groups[key].push(task);
  }
  for (const items of Object.values(groups)) items.sort((a,b) =>
    priorityScore(b,today)-priorityScore(a,today) || (a.due_date || '9999').localeCompare(b.due_date || '9999') || a.id.localeCompare(b.id));
  return groups;
}
/** Guard for display-only client preview; the IndexedDB write applies the same check. */
export function wouldCreateCycle(edges, taskId, dependsOn) {
  if(taskId===dependsOn) return true;
  const next = new Map();
  for(const e of edges) {const list=next.get(e.task_id)||[];list.push(e.depends_on_task_id);next.set(e.task_id,list);}
  const stack=[dependsOn], visited=new Set();
  while(stack.length) {const id=stack.pop();if(id===taskId)return true;if(visited.has(id))continue;visited.add(id);stack.push(...(next.get(id)||[]));}
  return false;
}
export function makeResumePack(project, records) {
  const filter = type => (records[type]||[]).filter(v => v.project_id===project.id);
  const tasks = filter('tasks').filter(t=>!['done','cancelled'].includes(t.status));
  const features = filter('features');
  const blockers=filter('blockers').filter(x=>x.status!=='resolved');
  const waiting=filter('waiting').filter(x=>x.status==='waiting'||x.status==='followed_up');
  const decisions=filter('decisions');
  const sessions=filter('sessions').sort((a,b)=>b.created_at.localeCompare(a.created_at));
  const notes=filter('notes').sort((a,b)=>b.created_at.localeCompare(a.created_at));
  const lines = [`# Resume: ${project.name}`, '',`Generated: ${new Date().toISOString()}`,`Project ID: ${project.id}`,`Status: ${project.lifecycle} (${project.verification_state})`, `Purpose: ${project.purpose||'Not recorded'}`,`Next action: ${project.next_action||'Not recorded'}`,`Risk: ${project.risk_summary||'Not recorded'}`, '', '## Recorded links (verify independently)', `Repository: ${project.repository_url||'Not recorded'}`,`Website: ${project.site_url||'Not recorded'}`, '', '## Active tasks', ...(tasks.length?tasks.map(t=>`- [${t.status}] ${t.title} (${t.priority}; due ${t.due_date||'unscheduled'})`):['- None recorded']), '', '## Features (not inferred from task completion)',...(features.length?features.map(f=>`- [${f.status}] ${f.title}${f.phase?' · '+f.phase:''}`):['- None recorded']), '', '## Open blockers',...(blockers.length?blockers.map(b=>`- ${b.title} (${b.severity})`):['- None recorded']), '', '## Waiting on',...(waiting.length?waiting.map(w=>`- ${w.title}: ${w.waiting_on||'unspecified'}; follow-up ${w.follow_up_date||'unscheduled'}${w.is_blocking?' (blocking)':''}`):['- None recorded']), '', '## Recorded decisions',...(decisions.length?decisions.map(d=>`- ${d.title}: ${d.rationale||'No rationale recorded'}`):['- None recorded']), '', '## Latest build checkpoint'];
  const done=filter('tasks').filter(task=>task.status==='done');
  const checkpoint=lines.pop();
  lines.push('## Recorded completions',...(done.length?done.map(task=>`- ${task.title}`):['- None recorded']),'','## Additional links',...[
    ['Conversation',project.chat_url],['Documentation',project.docs_url],['Assets',project.assets_url],
  ].filter(([,url])=>url).map(([label,url])=>`- ${label}: ${url}`),'',checkpoint);
  if(sessions[0]) {const s=sessions[0];lines.push(`- Checkpoint ID: ${s.id||'Not recorded'}`,`- ${s.created_at}: ${s.summary}`,`- Working: ${s.works||'Not recorded'}`,`- Broken: ${s.broken||'Not recorded'}`,`- Next: ${s.next_actions||'Not recorded'}`,`- Blocked: ${s.blockers||'Not recorded'}`,`- Commit: ${s.commit_sha||'Not recorded'}`,`- Deployment: ${s.deployment_url||'Not recorded'}`,`- Tests: ${s.tests_evidence||'Not recorded — verification pending'}`);} else lines.push('- No build sessions recorded');
  lines.push('', '## Recent note', notes[0]?`- ${notes[0].title}: ${notes[0].content}`:'- None recorded','', 'Important: unverified information is not proof of completion. Confirm changes against actual sources before acting.');
  return lines.join('\n');
}
/** Compare known names and aliases while leaving similar project names alone. */
export function projectNameKeys(project) {
  const names = [project.canonical_name || project.name, ...String(project.known_aliases || '').split(';')];
  return [...new Set(names.map(name => String(name || '').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g, '')).filter(Boolean))];
}
export function previewCandidates(candidates, existing) {
  const known = new Set(existing.flatMap(projectNameKeys));
  return candidates.map(candidate => {
    const name = String(candidate.canonical_name || candidate.name || '').trim();
    const keys = projectNameKeys(candidate);
    const duplicate = keys.some(key => known.has(key));
    if (name && !duplicate) keys.forEach(key => known.add(key));
    return {...candidate, canonical_name:name, preview_status:!name?'invalid':duplicate?'duplicate':'unverified_candidate'};
  });
}

/** Produce spreadsheet-friendly CSV without executing imported formula-like text. */
export function exportProjectsCsv(projects) {
  const columns = ['name','category','lifecycle','priority','verification_state','next_action','repository_url','site_url'];
  const cell = value => {
    const text = String(value ?? '');
    const safe = /^[\s]*[=+@-]/.test(text) || /^[\t\n\r]/.test(text) ? "'" + text : text;
    return '"' + safe.replaceAll('"','""') + '"';
  };
  return '\ufeff' + [columns.join(','), ...projects.map(project => columns.map(column => cell(project[column])).join(','))].join('\r\n') + '\r\n';
}

/** RFC4180-style CSV parse: handles quoted commas, quotes, and embedded newlines. */
export function parseCsv(input) {
 const text = String(input).replace(/^\ufeff/,'');
 const rows=[];let row=[],cell='',quoted=false;
 for(let i=0;i<text.length;i++) {
  const ch=text[i];
  if(quoted) {if(ch==='"'&&text[i+1]==='"'){cell+='"';i++;}else if(ch==='"'){quoted=false;}else cell+=ch;}
  else if(ch==='"'){quoted=true;}
  else if(ch===','){row.push(cell);cell='';}
  else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&text[i+1]==='\n')i++;row.push(cell);cell='';if(row.some(x=>x!==''))rows.push(row);row=[];}
  else cell+=ch;
 }
 if(quoted)throw new Error('CSV has an unterminated quoted field');
 if(cell!==''||row.length){row.push(cell);rows.push(row);}
 if(!rows.length)return [];
 const headers=rows[0].map(s=>s.trim());
 if(new Set(headers).size!==headers.length)throw new Error('CSV contains duplicate headers');
 return rows.slice(1).map(cells=>Object.fromEntries(headers.map((key,i)=>[key,cells[i]||''])));
}

export function shiftCalendarDate(date, days) {
  if (!date) return null;
  return new Date(Date.parse(date + 'T00:00:00Z') + days * 86400000).toISOString().slice(0,10);
}
