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
