import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { Hono } from 'hono';
import { createSessionCookie } from '../../auth/cookie.mjs';

const mk = (cookieSecure) => {
  const ck = createSessionCookie({ cookieSecure });
  const app = new Hono();
  app.get('/set', (c) => { ck.set(c, 'tok', { remember: false }); return c.text('ok'); });
  app.get('/rem', (c) => { ck.set(c, 'tok', { remember: true }); return c.text('ok'); });
  app.get('/clear', (c) => { ck.clear(c); return c.text('ok'); });
  app.get('/read', (c) => c.text(ck.read(c) ?? 'none'));
  return app;
};
const sc = async (app, p) => (await app.request(p)).headers.get('set-cookie');

describe('session cookie', () => {
  test('Produktion: __Host-, Secure, HttpOnly, Lax, Path=/, ohne Domain', async () => {
    const h = await sc(mk(true), '/set');
    assert.match(h, /^__Host-join_session=tok/);
    for (const p of ['Secure', 'HttpOnly', 'SameSite=Lax', 'Path=/']) assert.ok(h.includes(p), p);
    assert.ok(!/Domain/i.test(h));
    assert.ok(!/Max-Age/i.test(h));
  });
  test('Entwicklung: ohne Präfix und Secure', async () => {
    const h = await sc(mk(false), '/set');
    assert.match(h, /^join_session=tok/);
    assert.ok(!h.includes('Secure'));
  });
  test('remember setzt Max-Age', async () => {
    assert.ok((await sc(mk(true), '/rem')).includes('Max-Age=2592000'));
  });
  for (const [days, maxAge] of [[90, 7776000], [1, 86400]]) {
    test(`remember folgt sessionRememberDays=${days}`, async () => {
      const ck = createSessionCookie({ cookieSecure: true, sessionRememberDays: days });
      const app = new Hono();
      app.get('/rem', (c) => { ck.set(c, 'tok', { remember: true }); return c.text('ok'); });
      assert.match(await sc(app, '/rem'), new RegExp(`Max-Age=${maxAge}(;|$)`));
    });
  }
  test('clear mit identischen Optionen', async () => {
    const h = await sc(mk(true), '/clear');
    assert.ok(h.includes('Max-Age=0'));
    for (const p of ['__Host-join_session=', 'Secure', 'Path=/']) assert.ok(h.includes(p), p);
  });
  test('read liest das Cookie', async () => {
    const r = await mk(true).request('/read', { headers: { cookie: '__Host-join_session=abc' } });
    assert.equal(await r.text(), 'abc');
  });
});
