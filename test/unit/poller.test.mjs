import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { backoffDelay, classifyError, createPoller, parseRetryAfter } from '../../src/data/poller.js';

/** Lässt alle anstehenden Promise-Fortsetzungen laufen. */
const flush = () => new Promise((r) => setImmediate(r));

/** Fake-Uhr mit Timer-Liste. */
function clock() {
  let time = 0;
  let nextId = 0;
  const timers = new Map();
  return {
    now: () => time,
    setTimer: (fn, ms) => {
      timers.set(++nextId, { at: time + ms, fn });
      return nextId;
    },
    clearTimer: (id) => timers.delete(id),
    get size() {
      return timers.size;
    },
    /** Verzögerung des nächsten geplanten Takts. */
    next: () => Math.min(...[...timers.values()].map((t) => t.at - time)),
    async tick(ms) {
      const end = time + ms;
      for (;;) {
        const due = [...timers].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!due) break;
        timers.delete(due[0]);
        time = due[1].at;
        due[1].fn();
        await flush();
      }
      time = end;
      await flush();
    },
  };
}

/** Fake-fetchChanges: jeder Aufruf bleibt offen, bis der Test ihn beantwortet. */
function feed() {
  const calls = [];
  const fetchChanges = (since, { signal }) => new Promise((resolve, reject) => {
    calls.push({ since, signal, resolve, reject });
  });
  const ok = async (cursor, changes = [], extra = {}) => {
    calls.at(-1).resolve({ cursor, changes, ...extra });
    await flush();
  };
  const fail = async (props = {}) => {
    calls.at(-1).reject(Object.assign(new Error('Fehler'), props));
    await flush();
  };
  return { calls, fetchChanges, ok, fail };
}

function setup(options = {}) {
  const c = clock();
  const f = feed();
  const log = { changes: [], errors: [], successes: [] };
  const poller = createPoller({
    fetchChanges: f.fetchChanges,
    onChanges: (e) => log.changes.push(e),
    onError: (e) => log.errors.push(e),
    onSuccess: (e) => log.successes.push(e),
    setTimer: c.setTimer,
    clearTimer: c.clearTimer,
    now: c.now,
    random: () => 0.5,
    ...options,
  });
  return { c, f, log, poller };
}

/** Geprimter und gestarteter Poller mit Cursor 1; nächster Takt in 5000 ms. */
async function started(options) {
  const s = setup(options);
  const primed = s.poller.prime();
  await s.f.ok(1);
  assert.equal(await primed, true);
  s.poller.start();
  return s;
}

const change = { entity: 'tasks', id: 'a', op: 'upsert' };

describe('Poller: Takt und Anwendung', () => {
  for (const [random, delay] of [[0, 4000], [0.5, 5000], [1, 6000]]) {
    test(`erster Abruf nach prime/start bei random=${random} nach ${delay} ms`, async () => {
      const { c, f } = await started({ random: () => random });
      await c.tick(delay - 1);
      assert.equal(f.calls.length, 1);
      await c.tick(1);
      assert.equal(f.calls.length, 2);
      assert.equal(f.calls[1].since, 1);
    });
  }

  test('nächster Takt erst nach Abschluss des vorigen', async () => {
    const { c, f } = await started();
    await c.tick(5000);
    await c.tick(60000);
    assert.equal(f.calls.length, 2);
    assert.equal(c.size, 0);
    await f.ok(1);
    assert.equal(c.next(), 5000);
  });

  test('changes → onChanges, leere Antwort nur onSuccess, neuer Cursor wird since', async () => {
    const { c, f, log, poller } = await started();
    assert.equal(f.calls[0].since, undefined);
    await c.tick(5000);
    await f.ok(4, [change]);
    assert.deepEqual(log.changes, [{ changes: [change], reset: false, cursor: 4 }]);
    await c.tick(5000);
    assert.equal(f.calls[2].since, 4);
    await f.ok(4);
    assert.equal(log.changes.length, 1);
    assert.deepEqual(log.successes.at(-1), { cursor: 4, at: 10000 });
    assert.equal(poller.cursor, 4);
  });

  test('reset der Antwort wird auch ohne Änderungen gemeldet', async () => {
    const { c, f, log } = await started();
    await c.tick(5000);
    await f.ok(9, [], { reset: true });
    assert.deepEqual(log.changes, [{ changes: [], reset: true, cursor: 9 }]);
  });

  test('gescheitertes prime: false, der erste spätere Erfolg gilt als reset', async () => {
    const { c, f, log, poller } = setup();
    const primed = poller.prime();
    await f.fail();
    assert.equal(await primed, false);
    assert.equal(poller.cursor, null);
    assert.equal(log.errors.length, 0);
    poller.start();
    await c.tick(5000);
    assert.equal(f.calls[1].since, undefined);
    await f.ok(7);
    assert.deepEqual(log.changes, [{ changes: [], reset: true, cursor: 7 }]);
  });

  test('unbrauchbare Antwort zählt als Serverfehler', async () => {
    const { c, f, log, poller } = await started();
    await c.tick(5000);
    f.calls.at(-1).resolve({ nichts: true });
    await flush();
    assert.equal(log.errors[0].kind, 'server');
    assert.equal(poller.cursor, 1);
  });
});

describe('Poller: ein Request, Pause, Wake, Stop', () => {
  test('trigger() während laufendem Request: kein paralleler Abruf, genau ein Folgeabruf', async () => {
    const { c, f, poller } = await started();
    await c.tick(5000);
    poller.trigger();
    poller.trigger();
    assert.equal(f.calls.length, 2);
    await f.ok(2);
    assert.equal(f.calls.length, 3);
    await f.ok(2);
    assert.equal(f.calls.length, 3);
  });

  test('pause() plant nichts mehr, die laufende Antwort wird noch angewandt', async () => {
    const { c, f, log, poller } = await started();
    await c.tick(5000);
    poller.pause();
    assert.equal(f.calls[1].signal.aborted, false);
    await f.ok(2, [change]);
    assert.equal(log.changes.length, 1);
    await c.tick(60000);
    assert.equal(f.calls.length, 2);
  });

  test('wake() bricht den hängenden Request ab; die verspätete Antwort wird verworfen', async () => {
    const { c, f, log, poller } = await started();
    await c.tick(5000);
    poller.pause();
    poller.wake();
    assert.equal(f.calls[1].signal.aborted, true);
    assert.equal(f.calls.length, 3);
    f.calls[1].resolve({ cursor: 99, changes: [change] });
    await flush();
    assert.equal(log.changes.length, 0);
    assert.equal(poller.cursor, 1);
    await f.ok(2);
    assert.equal(c.next(), 5000);
  });

  test('im Zustand paused ruft trigger() nicht ab, wake() ruft sofort ab', async () => {
    const { f, poller } = await started();
    poller.pause();
    poller.trigger();
    assert.equal(f.calls.length, 1);
    poller.wake();
    assert.equal(f.calls.length, 2);
  });

  test('stop() löscht Timer und bricht ab; der Abbruchfehler löst kein onError aus', async () => {
    const { c, f, log, poller } = await started();
    await c.tick(5000);
    poller.stop();
    assert.equal(f.calls[1].signal.aborted, true);
    await f.fail();
    assert.equal(log.errors.length, 0);
    assert.equal(c.size, 0);
    assert.equal(poller.running, false);
  });

  test('nach stop(): trigger(), wake() und pause() sind wirkungslos', async () => {
    const { c, f, poller } = await started();
    poller.stop();
    poller.trigger();
    poller.wake();
    poller.pause();
    poller.wake();
    assert.equal(f.calls.length, 1);
    assert.equal(c.size, 0);
    assert.equal(poller.running, false);
  });

  test('nach stop(): pollNow() ruft genau einmal ab, ohne den Poller zu starten', async () => {
    const { c, f, poller } = await started();
    poller.stop();
    const result = poller.pollNow();
    assert.equal(f.calls.length, 2);
    await f.ok(3);
    assert.equal(await result, true);
    assert.equal(poller.running, false);
    assert.equal(c.size, 0);
  });

  test('pollNow() liefert false bei einem Fehler', async () => {
    const { f, log, poller } = await started();
    const result = poller.pollNow();
    await f.fail();
    assert.equal(await result, false);
    assert.equal(log.errors.length, 1);
  });
});

describe('Poller: Backoff und Retry-After', () => {
  test('Verzögerungen 5, 10, 20, 40, 60, 60 s; Erfolg setzt failures zurück', async () => {
    const { c, f, log, poller } = await started();
    await c.tick(5000);
    for (const delay of [5000, 10000, 20000, 40000, 60000, 60000]) {
      await f.fail();
      assert.equal(c.next(), delay);
      await c.tick(delay);
    }
    assert.equal(poller.failures, 6);
    assert.equal(log.errors.at(-1).kind, 'offline');
    assert.equal(log.errors.at(-1).retryAfterMs, null);
    await f.ok(2);
    assert.equal(poller.failures, 0);
    assert.equal(c.next(), 5000);
  });

  for (const [random, factor] of [[0, 0.8], [0.5, 1], [1, 1.2]]) {
    test(`Backoff mit Jitter bei random=${random}: Nennwert mal ${factor}, auch an der Obergrenze`, async () => {
      const { c, f } = await started({ random: () => random });
      await c.tick(c.next());
      for (const nominal of [5000, 10000, 20000, 40000, 60000]) {
        await f.fail();
        assert.equal(c.next(), nominal * factor);
        await c.tick(c.next());
      }
    });
  }

  test('Jitter unterschreitet Retry-After nicht', async () => {
    const { c, f } = await started({ random: () => 0 });
    await c.tick(4000);
    await f.fail({ status: 429, retryAfter: '30' });
    assert.equal(c.next(), 30000);
  });

  test('nach Netzfehler ruft wake() sofort ab', async () => {
    const { c, f, poller } = await started();
    await c.tick(5000);
    await f.fail();
    await c.tick(100);
    poller.wake();
    assert.equal(f.calls.length, 3);
    assert.equal(poller.failures, 1);
  });

  test('trigger() übergeht den laufenden Backoff', async () => {
    const { c, f, poller } = await started();
    await c.tick(5000);
    await f.fail();
    poller.trigger();
    assert.equal(f.calls.length, 3);
    assert.equal(c.size, 0);
  });

  for (const status of [429, 503]) {
    test(`Retry-After wird von trigger/wake eingehalten (${status})`, async () => {
      const { c, f, log, poller } = await started();
      await c.tick(5000);
      await f.fail({ status, retryAfter: '30' });
      assert.equal(log.errors[0].kind, status === 429 ? 'rate' : 'server');
      assert.equal(log.errors[0].retryAfterMs, 30000);
      await c.tick(1000);
      poller.trigger();
      poller.wake();
      poller.pause();
      poller.start();
      assert.equal(f.calls.length, 2);
      await c.tick(28999);
      assert.equal(f.calls.length, 2);
      await c.tick(1);
      assert.equal(f.calls.length, 3);
    });
  }

  test('pollNow() übergeht Retry-After; die Wartezeit bleibt nach einem Netzfehler bestehen', async () => {
    const { c, f, poller } = await started();
    await c.tick(5000);
    await f.fail({ status: 429, retryAfter: '30' });
    await c.tick(1000);
    poller.pollNow();
    assert.equal(f.calls.length, 3);
    await f.fail();
    assert.equal(c.next(), 29000);
  });

  test('Retry-After ist auf 10 Minuten gedeckelt', async () => {
    const { c, f, log } = await started();
    await c.tick(5000);
    await f.fail({ status: 429, retryAfter: '999999' });
    assert.equal(log.errors[0].retryAfterMs, 600000);
    assert.equal(c.next(), 600000);
  });

  test('401 stoppt den Poller ohne onError', async () => {
    const { c, f, log, poller } = await started();
    await c.tick(5000);
    await f.fail({ status: 401 });
    assert.equal(log.errors.length, 0);
    assert.equal(poller.running, false);
    assert.equal(c.size, 0);
  });
});

describe('Poller: Hilfsfunktionen', () => {
  test('classifyError', () => {
    assert.equal(classifyError(new Error('x')), 'offline');
    assert.equal(classifyError({ status: 429 }), 'rate');
    assert.equal(classifyError({ status: 503 }), 'server');
    assert.equal(classifyError({ status: 500 }), 'server');
    assert.equal(classifyError({ status: 200 }), 'server');
    assert.equal(classifyError({ status: 401 }), 'auth');
  });

  test('backoffDelay', () => {
    const limits = { intervalMs: 5000, maxBackoffMs: 60000 };
    assert.deepEqual([1, 2, 3, 4, 5, 6].map((n) => backoffDelay(n, limits)), [5000, 10000, 20000, 40000, 60000, 60000]);
    assert.equal(backoffDelay(0), 5000);
  });

  test('parseRetryAfter: Sekunden, HTTP-Datum, sonst null', () => {
    assert.equal(parseRetryAfter('30', 0), 30000);
    const now = Date.UTC(2026, 0, 1);
    assert.equal(parseRetryAfter(new Date(now + 10000).toUTCString(), now), 10000);
    assert.equal(parseRetryAfter(new Date(now - 10000).toUTCString(), now), 0);
    for (const junk of ['bald', '-5', '1.5', '', null, undefined]) assert.equal(parseRetryAfter(junk, now), null);
  });
});
