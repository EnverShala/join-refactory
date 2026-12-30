import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createSync } from '../../src/app/sync.js';
import { changeAction } from '../../src/board/controller.js';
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

/** Sync mit Fake-Seite; zählt jeden Ladevorgang: reloadAll plus die Reaktionen des Board-Listeners. */
async function boardSync(t) {
  // Ansagen suchen seit 14-11 einen offenen modalen Dialog (querySelectorAll).
  globalThis.document ??= { getElementById: () => null, querySelectorAll: () => [] };
  const calls = [];
  const repo = Object.assign(new EventTarget(), {
    // Wie fetch: Ein Abbruch lässt den Abruf scheitern.
    changes: (since, { signal }) => new Promise((resolve, reject) => {
      calls.push({ since, resolve, reject });
      signal.addEventListener('abort', () => reject(new Error('abgebrochen')));
    }),
  });
  const doc = Object.assign(new EventTarget(), { visibilityState: 'visible', activeElement: null, querySelector: () => null, querySelectorAll: () => [] });
  const win = Object.assign(new EventTarget(), { navigator: { onLine: true } });
  const loads = [];
  repo.addEventListener('change', (e) => { if (changeAction(e.detail) !== 'none') loads.push(e.detail.entity); });
  const sync = createSync({ repo, scope: 'board', doc, win });
  // Auch nach einem gescheiterten Test darf kein Takt weiterlaufen.
  t.after(() => sync.stop());
  const states = [];
  sync.addEventListener('status', () => states.push(sync.status));
  const wait = () => new Promise((r) => setTimeout(r, 10));
  const answer = async (cursor, changes = [], extra = {}) => { calls.at(-1).resolve({ cursor, changes, ...extra }); await wait(); };
  const reject = async (props) => { calls.at(-1).reject(Object.assign(new Error('Fehler'), props)); await wait(); };
  const primed = sync.prime();
  await answer(1);
  await primed;
  sync.attach({ reloadAll: async () => { loads.push('reloadAll'); } });
  /** Fremder Takt, ohne auf den Timer zu warten. */
  const poll = () => win.dispatchEvent(new Event('focus'));
  return { sync, win, calls, loads, states, answer, reject, poll };
}

describe('createSync: genau ein Ladevorgang (12-IN-01, 12-IN-02, 12-IN-03)', () => {
  test('Feed-Reset lädt genau einmal', async (ctx) => {
    const s = await boardSync(ctx);
    s.poll();
    await s.answer(9, [], { reset: true });
    assert.deepEqual(s.loads, ['reloadAll']);
  });

  test('fremder Änderungsschub lädt genau einmal', async (ctx) => {
    const s = await boardSync(ctx);
    s.poll();
    await s.answer(2, [change('labels', 'L1'), change('labels', 'L2')]);
    assert.deepEqual(s.loads, ['labels']);
  });

  test('"Jetzt aktualisieren" lädt genau einmal und liefert true', async (ctx) => {
    const s = await boardSync(ctx);
    const result = s.sync.refresh();
    await s.answer(2, [change('tasks', 'A')]);
    assert.equal(await result, true);
    assert.deepEqual(s.loads, ['reloadAll']);
  });

  test('ein von wake() abgelöster Abruf endet nicht still: erneuter Abruf, dann Neuladen', async (ctx) => {
    const s = await boardSync(ctx);
    const result = s.sync.refresh();
    s.win.dispatchEvent(new Event('online'));
    await s.answer(1);
    await s.answer(1);
    assert.equal(await result, true);
    assert.deepEqual(s.loads, ['reloadAll']);
  });

  test('Fehler beim Aktualisieren: false, Zustand gesetzt, kein Ladevorgang', async (ctx) => {
    const s = await boardSync(ctx);
    const result = s.sync.refresh();
    await s.reject({ status: 500 });
    assert.equal(await result, false);
    assert.equal(s.sync.status.state, 'server');
    assert.deepEqual(s.loads, []);
  });

  test('neue Retry-After-Zeit ersetzt die alte und erreicht den Statusabonnenten', async (ctx) => {
    const s = await boardSync(ctx);
    for (const retryAfter of ['30', '60']) {
      const result = s.sync.refresh();
      await s.reject({ status: 429, retryAfter });
      assert.equal(await result, false);
    }
    assert.deepEqual(s.states.map((x) => [x.state, x.retryAfterMs]), [['rate', 30000], ['rate', 60000]]);
  });
});
