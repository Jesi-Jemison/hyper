import test from 'node:test';
import assert from 'node:assert/strict';
import { validateBackup } from '../lib/bullet-model.mjs';
import { mergeBulletStamp, previewBulletStamp } from '../lib/bullet-activity-stamp.mjs';

const fixture = {
  sourceId: 'practice-345', revision: 1, type: 'practice', status: 'completed',
  title: 'Chord practice', date: '2026-12-14', visibility: 'private',
  notes: 'Optional practice journal', sourceUrl: 'https://playwith.jesicat.online/practice',
};
const preview = (changes = {}, fields) => previewBulletStamp('play-with', { ...fixture, ...changes }, fields);

test('a private preview fits the existing Bullet backup and keeps optional data out by default', () => {
  const record = preview();
  assert.equal(record.notes, undefined);
  assert.equal(record.sourceUrl, undefined);
  assert.equal(record.timezone, undefined);
  assert.deepEqual(validateBackup({ format: 'bujo-v1', records: [record] }), [record]);
  assert.equal(preview({}, ['notes']).notes, fixture.notes);
  assert.equal(preview({}, ['sourceUrl']).sourceUrl, fixture.sourceUrl);
});

test('restricts source types, visibility, calendar dates, timed activities, and source links', () => {
  assert.throws(() => preview({ visibility: 'public' }));
  assert.throws(() => preview({ type: 'questionnaire' }));
  assert.throws(() => preview({ date: '2026-02-29' }));
  assert.throws(() => preview({ time: '24:00', timezone: 'Australia/Sydney' }));
  assert.throws(() => preview({ sourceUrl: 'https://playwith.jesicat.online/?token=test' }, ['sourceUrl']));
  assert.equal(preview({ time: '22:00', timezone: 'Australia/Sydney' }).timezone, 'Australia/Sydney');
});

test('stable source IDs make retries idempotent and keep Bullet edits through updates', () => {
  const initial = preview({}, ['notes']);
  const first = mergeBulletStamp([], initial);
  assert.equal(first.status, 'created');
  assert.equal(mergeBulletStamp(first.records, initial).status, 'unchanged');

  const edited = [{ ...initial, title: 'My title', venue: 'At home' }];
  const amended = preview({ title: 'Source title', revision: 2, date: '2026-12-15' });
  const result = mergeBulletStamp(edited, amended);
  assert.equal(result.status, 'updated');
  assert.equal(result.records[0].title, 'My title');
  assert.equal(result.records[0].venue, 'At home');
  assert.equal(result.records[0].notes, undefined);
  assert.equal(result.records[0].date, '2026-12-15');
  assert.equal(mergeBulletStamp(result.records, initial).status, 'unchanged');

  const sameTitle = mergeBulletStamp(result.records, preview({ revision: 3, title: 'My title' }));
  const later = mergeBulletStamp(sameTitle.records, preview({ revision: 4, title: 'Later source title' }));
  assert.equal(later.records[0].title, 'My title');
});

test('updating a detached or unrelated record with the same ID cannot replace it', () => {
  const initial = preview();
  const amended = preview({ revision: 2 });
  for (const current of [
    { ...initial, activityStamp: { ...initial.activityStamp, detached: true } },
    { ...initial, archived: true },
    { ...initial, linkedSource: 'elsewhere' },
  ]) {
    const records = [current];
    assert.deepEqual(mergeBulletStamp(records, amended), { status: 'held', records });
  }
});
