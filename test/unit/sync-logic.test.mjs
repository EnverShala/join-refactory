import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { composeAnnouncement, createAnnounceThrottle, createChangeBuffer, formatLastUpdated } from '../../src/app/sync-logic.js';

const change = (entity, id, op = 'upsert') => ({ entity, id, op });
const plural = (key, n) => `${key}:${n}`;
const t = (key) => key;

describe('createChangeBuffer', () => {
  test('späteres delete ersetzt upsert desselben Elements', () => {
    const buffer = createChangeBuffer();
    buffer.add({ changes: [change('tasks', 'A')] });
    buffer.add({ changes: [change('tasks', 'A', 'delete')] });
    const taken = buffer.take();
    assert.deepEqual(taken.byEntity.get('tasks'), { ids: [], deleted: ['A'] });
    assert.equal(taken.count, 1);
  });

  test('innerhalb einer Runde bleibt delete, in einer späteren Runde gewinnt upsert', () => {
    const buffer = createChangeBuffer();
    buffer.add({ changes: [change('tasks', 'A', 'delete'), change('tasks', 'A')] });
    assert.deepEqual(buffer.take().byEntity.get('tasks'), { ids: [], deleted: ['A'] });
    buffer.add({ changes: [change('tasks', 'A', 'delete')] });
    buffer.add({ changes: [change('tasks', 'A')] });
    assert.deepEqual(buffer.take().byEntity.get('tasks'), { ids: ['A'], deleted: [] });
  });

  test('gruppiert je Entität, zählt unterschiedliche Elemente und wird durch take() leer', () => {
    const buffer = createChangeBuffer();
    buffer.add({ changes: [change('tasks', 'A'), change('tasks', 'B'), change('columns', 'C')] });
    buffer.add({ changes: [change('tasks', 'A')] });
    assert.equal(buffer.size, 3);
    const taken = buffer.take();
    assert.deepEqual(taken.byEntity.get('tasks').ids, ['A', 'B']);
    assert.deepEqual(taken.byEntity.get('columns').ids, ['C']);
    assert.equal(taken.count, 3);
    assert.equal(taken.reset, false);
    assert.equal(buffer.size, 0);
    assert.equal(buffer.take().byEntity.size, 0);
  });

  test('reset bleibt bis take() gesetzt', () => {
    const buffer = createChangeBuffer();
    buffer.add({ changes: [], reset: true });
    buffer.add({ changes: [], reset: false });
    assert.equal(buffer.take().reset, true);
    assert.equal(buffer.take().reset, false);
  });
});

describe('createAnnounceThrottle', () => {
  test('erste Ansage sofort, danach mindestens 15 s Abstand', () => {
    let time = 0;
    const throttle = createAnnounceThrottle({ now: () => time });
    throttle.record(['tasks:A']);
    assert.equal(throttle.waitMs(), 0);
    assert.equal(throttle.flush(), 1);
    time = 5000;
    throttle.record(['tasks:B']);
    assert.equal(throttle.flush(), 0);
    assert.equal(throttle.waitMs(), 10000);
    time = 15000;
    assert.equal(throttle.flush(), 1);
  });

  test('doppelte Schlüssel zählen einmal, ohne Schlüssel keine Ansage und keine Sperre', () => {
    const throttle = createAnnounceThrottle({ now: () => 0 });
    assert.equal(throttle.flush(), 0);
    assert.equal(throttle.waitMs(), 0);
    throttle.record(['tasks:A', 'tasks:A']);
    throttle.record(['tasks:A', 'columns:C']);
    assert.equal(throttle.flush(), 2);
  });
});

describe('composeAnnouncement', () => {
  test('Fokusmeldung zuerst, dann die Summe, als ein Text', () => {
    assert.equal(composeAnnouncement({ focusMessage: 'X.', count: 3, scope: 'board', plural }), 'X. sync.announce.board:3');
    assert.equal(composeAnnouncement({ count: 1, scope: 'contacts', plural }), 'sync.announce.contacts:1');
    assert.equal(composeAnnouncement({ focusMessage: 'X.', count: 0, scope: 'dashboard', plural }), 'X.');
    assert.equal(composeAnnouncement({ count: 0, scope: 'board', plural }), '');
  });
});

describe('formatLastUpdated', () => {
  const at = (ago, locale) => formatLastUpdated(1000, 1000 + ago, { t, locale });

  test('unter 60 s "gerade eben"', () => {
    assert.equal(at(30_000, 'en'), 'sync.time.now');
    assert.equal(at(59_999, 'de'), 'sync.time.now');
  });

  test('Minuten und ab 60 Minuten Stunden', () => {
    assert.equal(at(5 * 60_000, 'en'), '5 minutes ago');
    assert.equal(at(5 * 60_000, 'de'), 'vor 5 Minuten');
    assert.equal(at(59 * 60_000, 'en'), '59 minutes ago');
    assert.equal(at(2 * 3_600_000, 'en'), '2 hours ago');
    assert.equal(at(2 * 3_600_000, 'de'), 'vor 2 Stunden');
  });
});
