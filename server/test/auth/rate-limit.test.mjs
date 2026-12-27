import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { AUTH_LIMITS, createRateLimiter, getClientIp, normalizeIp } from '../../middleware/rate-limit.mjs';

const opts = { limit: 3, windowMs: 1000 };

describe('rate limiter', () => {
  test('limitiert nach N Treffern, frei nach Fensterablauf, reset leert', () => {
    let t = 0;
    const rl = createRateLimiter({ now: () => t });
    for (let i = 0; i < 3; i++) assert.equal(rl.reserve('a', opts).limited, false);
    const r = rl.reserve('a', opts);
    assert.equal(r.limited, true);
    assert.ok(r.retryAfter > 0);
    assert.equal(rl.check('a', opts).limited, true);
    t = 1500;
    assert.equal(rl.check('a', opts).limited, false);
    rl.reserve('b', opts); rl.reserve('b', opts); rl.reserve('b', opts);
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
    for (let i = 0; i < 100; i++) { rl.reserve(`k${i}`, opts); assert.ok(rl.size <= 10); }
  });
  // IN-01 (Re-Review): Zählen nur noch atomar per reserve(), kein "check, dann hit"
  test('kein hit() mehr: gezählt wird nur per reserve()', () => {
    const rl = createRateLimiter();
    assert.equal('hit' in rl, false);
    assert.equal(typeof rl.reserve, 'function');
  });
  test('getClientIp', () => {
    const c = (xff) => ({ req: { header: (n) => (n === 'x-forwarded-for' ? xff : undefined) }, env: {} });
    assert.equal(getClientIp(c(undefined)), 'unknown');
    assert.equal(getClientIp(c('1.1.1.1, 2.2.2.2'), { trustProxy: true }), '2.2.2.2');
    assert.equal(getClientIp(c('1.1.1.1, 2.2.2.2')), 'unknown');
    assert.equal(getClientIp(c('1.1.1.1, 2001:db8:1:2::5'), { trustProxy: true }), '2001:db8:1:2::/64');
    const conn = (address) => ({ req: { header: () => undefined }, env: { incoming: { socket: { remoteAddress: address } } } });
    assert.equal(getClientIp(conn('::ffff:10.0.0.1')), '10.0.0.1');
    assert.equal(getClientIp(conn('2001:db8:1:2:3:4:5:6')), '2001:db8:1:2::/64');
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
    rl.reserve(victim, five); rl.reserve(victim, five);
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
  test('E-Mail-Bucket, alle Einträge am Limit: neuer Schlüssel wird abgelehnt und nicht angelegt', () => {
    let t = 0;
    const rl = createRateLimiter({ now: () => t, maxKeys: 3 });
    const keys = ['a', 'b', 'c'].map((k) => `login:email:${k}`);
    for (const key of keys) for (let i = 0; i < 5; i++) rl.reserve(key, five);
    t = 500;
    const r = rl.reserve('login:email:neu', five);
    assert.equal(r.limited, true);
    assert.equal(r.retryAfter, 1);
    assert.equal(rl.reserve('login:email:neu', five).limited, true);
    assert.equal(rl.size, 3);
    for (const key of keys) assert.equal(rl.check(key, five).limited, true);
  });
  // WR-02 (Re-Review): billige Fehlversuche (falscher Code) dürfen IP-Buckets nicht dauerhaft sperren
  for (const bucket of ['signup-code:ip', 'signup:ip', 'login:ip']) {
    test(`${bucket}, alle Einträge am Limit: neue IP verdrängt den schwächsten Eintrag`, () => {
      let t = 0;
      const rl = createRateLimiter({ now: () => t, maxKeys: 3 });
      for (const ip of ['1', '2', '3']) for (let i = 0; i < 5; i++) { t++; rl.reserve(`${bucket}:${ip}`, five); }
      t = 500;
      const r = rl.reserve(`${bucket}:neu`, five);
      assert.equal(r.limited, false);
      assert.equal(rl.size, 3);
      // Der Eintrag mit dem ältesten jüngsten Treffer ('1') ist gewichen, die anderen bleiben gesperrt
      assert.equal(rl.check(`${bucket}:1`, five).limited, false);
      for (const ip of ['2', '3']) assert.equal(rl.check(`${bucket}:${ip}`, five).limited, true);
    });
  }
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

describe('rate limiter: acquire', () => {
  test('höchstens max gleichzeitige Plätze, release gibt genau einen frei', () => {
    const rl = createRateLimiter();
    const slots = [1, 2, 3, 4].map(() => rl.acquire('ip:a', 4));
    assert.ok(slots.every((s) => s.ok));
    const denied = rl.acquire('ip:a', 4);
    assert.equal(denied.ok, false);
    denied.release();
    assert.equal(rl.acquire('ip:a', 4).ok, false);
    slots[0].release();
    slots[0].release();
    assert.equal(rl.acquire('ip:a', 4).ok, true);
    assert.equal(rl.acquire('ip:a', 4).ok, false);
  });
  test('Schlüssel sind unabhängig und verschwinden nach der Freigabe', () => {
    const rl = createRateLimiter();
    const a = rl.acquire('ip:a', 1);
    assert.equal(rl.acquire('ip:a', 1).ok, false);
    const b = rl.acquire('ip:b', 1);
    assert.equal(b.ok, true);
    assert.equal(rl.inflightSize, 2);
    a.release();
    b.release();
    assert.equal(rl.inflightSize, 0);
  });
  test('AUTH_LIMITS.inflightIp ist 4', () => {
    assert.equal(AUTH_LIMITS.inflightIp, 4);
  });
});

describe('normalizeIp', () => {
  test('IPv4 und IPv4-mapped', () => {
    assert.equal(normalizeIp('203.0.113.7'), '203.0.113.7');
    assert.equal(normalizeIp('::ffff:10.0.0.1'), '10.0.0.1');
    assert.equal(normalizeIp('::FFFF:10.0.0.1'), '10.0.0.1');
  });
  test('IPv6 wird auf /64 reduziert', () => {
    assert.equal(normalizeIp('2001:db8:1:2:3:4:5:6'), '2001:db8:1:2::/64');
    assert.equal(normalizeIp('2001:DB8:1:2::9'), '2001:db8:1:2::/64');
    assert.equal(normalizeIp('2001:0db8:0001:0002::9'), '2001:db8:1:2::/64');
    assert.equal(normalizeIp('2001:db8::1'), '2001:db8:0:0::/64');
    assert.equal(normalizeIp('fe80::1%eth0'), 'fe80:0:0:0::/64');
    assert.equal(normalizeIp('::1'), '0:0:0:0::/64');
  });
  test('Unparsbares bleibt unverändert', () => {
    for (const v of ['unknown', '', '1::2::3', '1:2:3:4:5:6:7:8:9', '1:2:3', 'g::1', '12345::', ':1:2:3:4:5:6:7']) {
      assert.equal(normalizeIp(v), v);
    }
  });
});
