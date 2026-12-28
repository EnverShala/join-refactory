import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { Hono } from 'hono';
import { createSessionCookie } from '../../auth/cookie.mjs';
import { loadConfig } from '../../config.mjs';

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

// UAT 10 Punkt 1: die Attribute, wie sie die echte Produktionskonfiguration erzeugt (Umgebung -> loadConfig).
describe('Produktionskonfiguration über loadConfig', () => {
  const prod = async (path, extra = {}) => {
    const config = loadConfig({ DATABASE_URL: 'postgres://u:pw@127.0.0.1:55432/join', REGISTRATION: 'open', COOKIE_SECURE: 'true', ...extra });
    const ck = createSessionCookie(config);
    const app = new Hono();
    app.get('/set', (c) => { ck.set(c, 'tok', { remember: false }); return c.text('ok'); });
    app.get('/rem', (c) => { ck.set(c, 'tok', { remember: true }); return c.text('ok'); });
    return sc(app, path);
  };
  const assertProdAttrs = (header) => {
    assert.match(header, /^__Host-join_session=tok;/);
    for (const attr of ['Secure', 'HttpOnly', 'SameSite=Lax', 'Path=/']) {
      assert.match(header, new RegExp(`; ${attr}(;|$)`), attr);
    }
    assert.doesNotMatch(header, /domain/i);
  };

  test('ohne Remember: alle Attribute, kein Max-Age', async () => {
    const h = await prod('/set', { SESSION_REMEMBER_DAYS: '14' });
    assertProdAttrs(h);
    assert.doesNotMatch(h, /Max-Age|Expires/i);
  });
  test('mit Remember: alle Attribute, Max-Age aus SESSION_REMEMBER_DAYS', async () => {
    const h = await prod('/rem', { SESSION_REMEMBER_DAYS: '14' });
    assertProdAttrs(h);
    assert.match(h, /Max-Age=1209600(;|$)/);
  });
  test('mit Remember ohne SESSION_REMEMBER_DAYS: 30 Tage', async () => {
    const h = await prod('/rem');
    assertProdAttrs(h);
    assert.match(h, /Max-Age=2592000(;|$)/);
  });
});
