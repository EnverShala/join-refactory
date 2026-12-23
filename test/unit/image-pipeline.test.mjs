import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sniffImageType, checkLimits, fitWithin, sanitizeFileName, hasExif, ImageError, readImageSize } from '../../src/task/image-pipeline.js';
import { ObjectUrlScope } from '../../src/task/object-url-scope.js';
import { makeJpegWithExif } from '../fixtures/make-jpeg-exif.mjs';

const b = (...x) => new Uint8Array(x);
const ascii = (s) => new Uint8Array([...s].map((c) => c.charCodeAt(0)));

test('sniffImageType erkennt Magic Bytes', () => {
  assert.equal(sniffImageType(b(0xff, 0xd8, 0xff, 0xe0)), 'jpeg');
  assert.equal(sniffImageType(b(0x89, 0x50, 0x4e, 0x47, 13, 10)), 'png');
  assert.equal(sniffImageType(new Uint8Array([...ascii('RIFF'), 0, 0, 0, 0, ...ascii('WEBP')])), 'webp');
  assert.equal(sniffImageType(ascii('GIF89a')), 'gif');
  assert.equal(sniffImageType(ascii('<svg xmlns="x"></svg>')), null);
  assert.equal(sniffImageType(ascii('%PDF-1.7')), null);
  assert.equal(sniffImageType(b()), null);
});

test('checkLimits', () => {
  assert.equal(checkLimits({ size: 5 * 1024 * 1024 + 1, existingCount: 0, pendingCount: 0 }), 'too_large');
  assert.equal(checkLimits({ size: 10, existingCount: 7, pendingCount: 3 }), 'limit');
  assert.equal(checkLimits({ size: 10, existingCount: 5, pendingCount: 4 }), null);
});

test('fitWithin', () => {
  assert.deepEqual(fitWithin(4000, 3000, 2000), { w: 2000, h: 1500 });
  assert.deepEqual(fitWithin(800, 600, 2000), { w: 800, h: 600 });
  assert.deepEqual(fitWithin(20000, 1, 2000), { w: 2000, h: 1 });
});

test('sanitizeFileName', () => {
  assert.equal(sanitizeFileName('foto.png', 'image/webp'), 'foto.webp');
  assert.equal(sanitizeFileName('a\u202Eb\u0001c.jpeg', 'image/jpeg'), 'abc.jpg');
  assert.ok(sanitizeFileName('x'.repeat(500) + '.png', 'image/webp').length <= 200);
  assert.equal(sanitizeFileName('', 'image/jpeg'), 'image.jpg');
});

test('Exif-Fixture und hasExif', () => {
  const bytes = makeJpegWithExif();
  assert.equal(sniffImageType(bytes), 'jpeg');
  assert.equal(hasExif(bytes), true);
  assert.equal(hasExif(b(0xff, 0xd8, 0xff, 0xd9)), false);
});

test('ImageError trägt code', () => {
  assert.equal(new ImageError('type').code, 'type');
});

test('ObjectUrlScope: erzeugt == widerrufen', () => {
  let n = 0;
  const live = new Set();
  const api = { createObjectURL: () => { const u = `blob:${n++}`; live.add(u); return u; }, revokeObjectURL: (u) => live.delete(u) };
  const scope = new ObjectUrlScope(api);
  const a = scope.create({});
  scope.create({});
  scope.create({});
  assert.equal(scope.size, 3);
  scope.revoke(a);
  assert.equal(scope.size, 2);
  scope.revokeAll();
  assert.equal(scope.size, 0);
  assert.equal(live.size, 0);
  assert.equal(scope.created, scope.revoked);
});

test('readImageSize liest Dimensionen aus dem Header (WR-02)', () => {
  const png = new Uint8Array(24); png.set([0x89, 0x50, 0x4e, 0x47], 0);
  png.set([0, 0, 0x75, 0x30, 0, 0, 0x75, 0x30], 16);
  assert.deepEqual(readImageSize(png, 'png'), { w: 30000, h: 30000 });
  const gif = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x10, 0x00, 0x20, 0x00]);
  assert.deepEqual(readImageSize(gif, 'gif'), { w: 16, h: 32 });
  const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 17, 8, 0x01, 0x00, 0x02, 0x00, 3, 0, 0]);
  assert.deepEqual(readImageSize(jpg, 'jpeg'), { w: 512, h: 256 });
  const vp8x = new Uint8Array(30); vp8x.set([0x56, 0x50, 0x38, 0x58], 12);
  vp8x.set([0x2f, 0x75, 0x00, 0x2f, 0x75, 0x00], 24);
  assert.deepEqual(readImageSize(vp8x, 'webp'), { w: 30000, h: 30000 });
  assert.equal(readImageSize(new Uint8Array(4), 'png'), null);
});
