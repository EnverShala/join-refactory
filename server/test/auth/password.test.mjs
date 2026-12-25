import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createPasswordHasher, hashPassword, verifyPassword, needsRehash } from '../../auth/password.mjs';
import { normEmail } from '../../auth/email.mjs';

describe('password', () => {
  test('crypto.argon2 ist verfügbar', () => {
    assert.equal(typeof crypto.argon2, 'function');
  });

  test('Argon2id-Format und Verifikation', async () => {
    const h = await hashPassword('Passwort123');
    assert.match(h, /^\$argon2id\$v=19\$m=19456,t=2,p=1\$[A-Za-z0-9+/]{22}\$[A-Za-z0-9+/]{43}$/);
    assert.equal(await verifyPassword('Passwort123', h), true);
    assert.equal(await verifyPassword('Passwort124', h), false);
    assert.equal(needsRehash(h), false);
  });

  test('NFKC-Varianten verifizieren gleich', async () => {
    const h = await hashPassword('Ａbcdefgh1');
    assert.equal(await verifyPassword('Abcdefgh1', h), true);
  });

  test('scrypt-Fallback und Argon2-Hasher verifiziert scrypt-String', async () => {
    const fb = createPasswordHasher({ argon2: undefined });
    const h = await fb.hashPassword('Passwort123');
    assert.match(h, /^\$scrypt\$ln=17,r=8,p=1\$/);
    assert.equal(await fb.verifyPassword('Passwort123', h), true);
    assert.equal(await fb.verifyPassword('falsch1234', h), false);
    assert.equal(needsRehash(h), true);
    assert.equal(await verifyPassword('Passwort123', h), true);
  });

  test('needsRehash bei abweichenden Parametern und Müll', () => {
    assert.equal(needsRehash('$argon2id$v=19$m=4096,t=1,p=1$AAAAAAAAAAAAAAAAAAAAAA$AAAA'), true);
    assert.equal(needsRehash('müll'), true);
  });

  test('unbekanntes Format und zu langes Passwort', async () => {
    assert.equal(await verifyPassword('Passwort123', 'plain'), false);
    const h = await hashPassword('Passwort123');
    assert.equal(await verifyPassword('x'.repeat(129), h), false);
    await assert.rejects(hashPassword('x'.repeat(129)), { code: 'INVALID_INPUT' });
  });

  test('verifyDummy: genau eine Ableitung, false', async () => {
    let n = 0;
    const argon2 = (alg, p, cb) => { n++; cb(null, Buffer.alloc(p.tagLength)); };
    const hs = createPasswordHasher({ argon2 });
    assert.equal(await hs.verifyDummy('Passwort123'), false);
    assert.equal(n, 1);
  });

  test('Semaphore: Überlauf wirft BUSY', async () => {
    const pending = [];
    const argon2 = (alg, p, cb) => { pending.push(() => cb(null, Buffer.alloc(p.tagLength))); };
    const hs = createPasswordHasher({ argon2, maxConcurrent: 2, maxQueue: 1 });
    const a = hs.verifyDummy('Passwort123');
    const b = hs.verifyDummy('Passwort123');
    const c = hs.verifyDummy('Passwort123'); // wartet in der Queue
    await assert.rejects(hs.verifyDummy('Passwort123'), { code: 'BUSY' });
    assert.equal(pending.length, 2);
    pending.shift()();
    await new Promise((r) => setImmediate(r));
    pending.shift()();
    pending.shift()?.();
    await new Promise((r) => setImmediate(r));
    while (pending.length) pending.shift()();
    assert.deepEqual(await Promise.all([a, b, c]), [false, false, false]);
  });

  test('normEmail', () => {
    assert.equal(normEmail('  Max@Example.COM '), 'max@example.com');
  });
});
