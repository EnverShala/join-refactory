import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createRateLimiter, getClientIp } from '../../middleware/rate-limit.mjs';

const opts = { limit: 3, windowMs: 1000 };

describe('rate limiter', () => {
  test('limitiert nach N Treffern, frei nach Fensterablauf, reset leert', () => {
    let t = 0;
    const rl = createRateLimiter({ now: () => t });
    assert.equal(rl.hit('a', opts).limited, false);
    assert.equal(rl.hit('a', opts).limited, false);
    const r = rl.hit('a', opts);
    assert.equal(r.limited, true);
    assert.ok(r.retryAfter > 0);
    assert.equal(rl.check('a', opts).limited, true);
    t = 1500;
    assert.equal(rl.check('a', opts).limited, false);
    rl.hit('b', opts); rl.hit('b', opts); rl.hit('b', opts);
    rl.reset('b');
    assert.equal(rl.check('b', opts).limited, false);
  });
  test('check zählt nicht', () => {
    const rl = createRateLimiter();
    for (let i = 0; i < 10; i++) rl.check('a', opts);
    assert.equal(rl.check('a', opts).limited, false);
  });
  test('Map überschreitet maxKeys nie', () => {
    const rl = createRateLimiter({ maxKeys: 10 });
    for (let i = 0; i < 100; i++) { rl.hit(`k${i}`, opts); assert.ok(rl.size <= 10); }
  });
  test('getClientIp', () => {
    const c = (xff) => ({ req: { header: (n) => (n === 'x-forwarded-for' ? xff : undefined) }, env: {} });
    assert.equal(getClientIp(c(undefined)), 'unknown');
    assert.equal(getClientIp(c('1.1.1.1, 2.2.2.2'), { trustProxy: true }), '2.2.2.2');
    assert.equal(getClientIp(c('1.1.1.1, 2.2.2.2')), 'unknown');
  });
});

describe('rate limiter: reserve/release', () => {
  test('Grenzfall: limit Reservierungen erlaubt, limit+1 abgelehnt und nicht gezählt', () => {
    let t = 0;
    const rl = createRateLimiter({ now: () => t });
    for (let i = 0; i < 3; i++) { t = i * 100; assert.equal(rl.reserve('x', opts).limited, false); }
    t = 300;
    const r = rl.reserve('x', opts);
    assert.equal(r.limited, true);
    assert.ok(r.retryAfter >= 1);
    t = 1000; // nur der erste Treffer ist abgelaufen: genau ein Platz frei
    assert.equal(rl.reserve('x', opts).limited, false);
    assert.equal(rl.reserve('x', opts).limited, true);
  });
  test('release entfernt genau einen Zeitstempel und ist idempotent', () => {
    let t = 0;
    const rl = createRateLimiter({ now: () => t });
    rl.reserve('x', opts);
    t = 1;
    const second = rl.reserve('x', opts);
    t = 2;
    rl.reserve('x', opts);
    second.release();
    second.release();
    assert.equal(rl.reserve('x', opts).limited, false);
    assert.equal(rl.reserve('x', opts).limited, true);
  });
  test('release einer abgelehnten Reservierung ist wirkungslos', () => {
    const rl = createRateLimiter({ now: () => 0 });
    for (let i = 0; i < 3; i++) rl.reserve('x', opts);
    rl.reserve('x', opts).release();
    assert.equal(rl.check('x', opts).limited, true);
  });
  test('release nach reset entfernt keine neuen Treffer desselben Schlüssels', () => {
    const rl = createRateLimiter({ now: () => 0 });
    const old = rl.reserve('x', opts);
    rl.reset('x');
    for (let i = 0; i < 3; i++) rl.reserve('x', opts);
    old.release();
    assert.equal(rl.check('x', opts).limited, true);
  });
});

describe('rate limiter: Buckets und volle Map', () => {
  const five = { limit: 5, windowMs: 1000 };
  /** Anzahl weiterer erlaubter Reservierungen. */
  const free = (rl, key, o) => {
    let n = 0;
    while (!rl.reserve(key, o).limited) n++;
    return n;
  };

  test('Flut einer Limit-Art verdrängt keine Zähler einer anderen', () => {
    const rl = createRateLimiter({ now: () => 0, maxKeys: 10 });
    const victim = 'login:email:opfer@x';
    rl.hit(victim, five); rl.hit(victim, five);
    for (let i = 0; i < 100; i++) rl.reserve(`signup-code:ip:${i}`, five);
    assert.equal(rl.size, 11);
    assert.equal(free(rl, victim, five), 3);
  });
  test('Doppelpunkte hinter dem zweiten ändern den Bucket nicht', () => {
    const rl = createRateLimiter({ now: () => 0, maxKeys: 2 });
    rl.reserve('login:ip:2001:db8:1:2::/64', five);
    rl.reserve('login:ip:2001:db8:1:3::/64', five);
    rl.reserve('login:ip:203.0.113.7', five);
    assert.equal(rl.size, 2);
  });
  test('voller Bucket: schwächster Eintrag weicht, Opfer mit 4 Treffern bleibt', () => {
    let t = 0;
    const rl = createRateLimiter({ now: () => t, maxKeys: 10 });
    const victim = 'login:email:opfer@x';
    for (let i = 0; i < 4; i++) rl.reserve(victim, five);
    for (let i = 0; i < 9; i++) { t++; rl.reserve(`login:email:f${i}`, five); }
    for (let i = 9; i < 59; i++) {
      t++;
      assert.equal(rl.reserve(`login:email:f${i}`, five).limited, false);
      assert.ok(rl.size <= 10);
    }
    assert.equal(free(rl, victim, five), 1);
  });
  test('Gleichstand: der Eintrag mit dem ältesten jüngsten Treffer weicht', () => {
    let t = 0;
    const rl = createRateLimiter({ now: () => t, maxKeys: 3 });
    const three = { limit: 3, windowMs: 1000 };
    const two = { limit: 2, windowMs: 1000 };
    for (const [at, key] of [[0, 'a'], [1, 'b'], [2, 'b'], [3, 'c'], [4, 'c'], [5, 'a']]) {
      t = at;
      rl.reserve(key, three);
    }
    t = 6;
    assert.equal(rl.reserve('d', three).limited, false);
    assert.equal(rl.check('a', two).limited, true);
    assert.equal(rl.check('b', two).limited, false);
    assert.equal(rl.check('c', two).limited, true);
  });
  test('alle Einträge am Limit: neuer Schlüssel wird abgelehnt und nicht angelegt', () => {
    let t = 0;
    const rl = createRateLimiter({ now: () => t, maxKeys: 3 });
    for (const key of ['a', 'b', 'c']) for (let i = 0; i < 5; i++) rl.reserve(key, five);
    t = 500;
    const r = rl.reserve('neu', five);
    assert.equal(r.limited, true);
    assert.equal(r.retryAfter, 1);
    assert.equal(rl.hit('neu', five).limited, true);
    assert.equal(rl.size, 3);
    for (const key of ['a', 'b', 'c']) assert.equal(rl.check(key, five).limited, true);
  });
  test('abgelaufene Einträge werden vor einer Verdrängung abgeräumt', () => {
    let t = 0;
    const rl = createRateLimiter({ now: () => t, maxKeys: 3 });
    for (let i = 0; i < 5; i++) rl.reserve('alt1', five);
    for (let i = 0; i < 5; i++) rl.reserve('alt2', five);
    t = 900;
    rl.reserve('lebt', five);
    t = 1100;
    assert.equal(rl.reserve('neu', five).limited, false);
    assert.equal(rl.size, 2);
    assert.equal(free(rl, 'lebt', five), 4);
  });
});
