import { createHash } from 'node:crypto';

const sources = new Map([
  ['play-with', { origin: 'https://playwith.jesicat.online', types: ['practice', 'learning-achievement'] }],
  ['hello-traveller', { origin: 'https://traveller.jesicat.online', types: ['reflection', 'quest-achievement'] }],
  ['lab84', { origin: 'https://lab84.jesicat.online', types: ['experiment', 'cure-check'] }],
]);

const selectable = new Set(['notes', 'sourceUrl']);
const recordFields = ['title', 'date', 'time', 'timezone', 'category', 'notes', 'sourceUrl'];
const validDate = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === value;
};

/**
 * Build a preview from a source record already checked for owner, app, consent and
 * record type by the caller. Only selected optional fields cross into Bullet.
 */
export function previewBulletStamp(sourceApp, activity, selected = []) {
  const source = sources.get(sourceApp);
  if (!source || !activity || !source.types.includes(activity.type)) {
    throw new Error('This app or activity type cannot send a Bullet stamp.');
  }
  if (activity.visibility !== 'private' ||
      typeof activity.sourceId !== 'string' || !activity.sourceId.trim() || activity.sourceId.length > 200 ||
      !Number.isSafeInteger(activity.revision) || activity.revision < 1 ||
      !['planned', 'completed'].includes(activity.status) ||
      typeof activity.title !== 'string' || !activity.title.trim() || activity.title.length > 300 ||
      !validDate(activity.date)) {
    throw new Error('Invalid private activity stamp.');
  }
  if (!Array.isArray(selected) || !selected.every((field) => selectable.has(field))) {
    throw new Error('Unknown optional Bullet field.');
  }

  const fields = {
    title: activity.title.trim(),
    date: activity.date,
    category: activity.status === 'planned' ? 'Planned activity' : 'Completed activity',
  };
  if (activity.time != null || activity.timezone != null) {
    if (typeof activity.time !== 'string' || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(activity.time) ||
        typeof activity.timezone !== 'string' || activity.timezone.length > 80) {
      throw new Error('Timed stamps require the original local time and time zone.');
    }
    const timezone = new Intl.DateTimeFormat('en-AU', { timeZone: activity.timezone }).resolvedOptions().timeZone;
    fields.time = activity.time;
    fields.timezone = timezone;
  }
  if (selected.includes('notes') && activity.notes != null) {
    if (typeof activity.notes !== 'string' || activity.notes.length > 5000) throw new Error('Invalid stamp notes.');
    fields.notes = activity.notes;
  }
  if (selected.includes('sourceUrl') && activity.sourceUrl != null) {
    if (typeof activity.sourceUrl !== 'string' || activity.sourceUrl.length > 2048) throw new Error('Invalid source link.');
    const url = new URL(activity.sourceUrl);
    if (url.origin !== source.origin || url.username || url.password || url.search || url.hash) {
      throw new Error('Choose a source-app link without account information.');
    }
    fields.sourceUrl = url.href;
  }

  const stableId = createHash('sha256').update(JSON.stringify([sourceApp, activity.sourceId])).digest('hex');
  return {
    id: 'stamp-' + stableId,
    kind: 'event',
    ...fields,
    repeat: 'Never',
    linkedSource: sourceApp,
    activityStamp: { version: 1, type: activity.type, revision: activity.revision, baseline: fields },
  };
}

/**
 * Apply a confirmed preview to one owner's revision-checked Bullet snapshot.
 * A detached record keeps its ID as a tombstone against retried delivery.
 */
export function mergeBulletStamp(records, preview) {
  const index = records.findIndex(({ id }) => id === preview.id);
  if (index === -1) return { status: 'created', records: [...records, preview] };

  const current = records[index];
  const previous = current.activityStamp;
  if (current.kind !== 'event' || current.linkedSource !== preview.linkedSource ||
      previous?.version !== 1 || previous.detached || current.archived ||
      previous.type !== preview.activityStamp.type || !previous.baseline ||
      !Number.isSafeInteger(previous.revision)) {
    return { status: 'held', records };
  }
  if (preview.activityStamp.revision <= previous.revision) return { status: 'unchanged', records };

  const baseline = preview.activityStamp.baseline;
  const manualFields = new Set(previous.manualFields ?? []);
  const next = { ...current };
  for (const field of recordFields) {
    if (current[field] !== previous.baseline[field]) manualFields.add(field);
    if (manualFields.has(field)) continue;
    if (Object.hasOwn(baseline, field)) next[field] = baseline[field];
    else delete next[field];
  }
  next.activityStamp = { ...preview.activityStamp, manualFields: [...manualFields] };
  return { status: 'updated', records: records.with(index, next) };
}
