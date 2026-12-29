import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickChannel, computeNoticeShift } from '../../src/ui/notify.js';
import { orderModal } from '../../src/ui/modal.js';

test('pickChannel: ohne modalen Dialog als Toast', () => {
  assert.deepEqual(pickChannel([]), { kind: 'toast' });
});

test('pickChannel: oberster (letzter) modaler Dialog gewinnt', () => {
  const d1 = { id: 'd1' };
  const d2 = { id: 'd2' };
  const channel = pickChannel([d1, d2]);
  assert.equal(channel.kind, 'dialog');
  assert.equal(channel.dialog, d2);
});

test('orderModal: der Dialog mit Fokus rückt ans Ende', () => {
  const a = { id: 'a' };
  const b = { id: 'b' };
  assert.deepEqual(orderModal([a, b], a), [b, a]);
  assert.deepEqual(orderModal([a, b], null), [a, b]);
  assert.deepEqual(orderModal([a, b], { id: 'fremd' }), [a, b]);
});

const shiftCase = { before: 300, after: 440, scrollTop: 0, maxScroll: 500, noticeBottom: 0 };

test('computeNoticeShift: gleicht die Verschiebung vollständig über scrollTop aus', () => {
  assert.deepEqual(computeNoticeShift(shiftCase), { scrollTop: 140, shift: 0 });
});

test('computeNoticeShift: reicht der Scrollweg nicht, bleibt der Rest als Versatz', () => {
  assert.deepEqual(computeNoticeShift({ ...shiftCase, maxScroll: 60 }), { scrollTop: 60, shift: -80 });
});

test('computeNoticeShift: ohne Differenz bleibt alles unverändert', () => {
  assert.deepEqual(computeNoticeShift({ ...shiftCase, after: 300, scrollTop: 25 }), { scrollTop: 25, shift: 0 });
});

test('computeNoticeShift: beim Entfernen ohne Scrollweg zurück gleicht der Versatz nach unten aus', () => {
  assert.deepEqual(computeNoticeShift({ ...shiftCase, before: 440, after: 300, scrollTop: 40 }), { scrollTop: 0, shift: 100 });
});

test('computeNoticeShift: der Versatz schiebt den Dialog nie über den Viewport-Rand', () => {
  // Viewport 800: Nach oben bleibt der Dialog mindestens 8 px unter dem Rand, steht er schon dort, kein Versatz.
  const grown = { before: 300, after: 360, scrollTop: 0, maxScroll: 0, noticeBottom: 0, viewport: 800 };
  assert.deepEqual(computeNoticeShift({ ...grown, top: 0, bottom: 770 }), { scrollTop: 0, shift: 0 });
  assert.deepEqual(computeNoticeShift({ ...grown, top: 30, bottom: 770 }), { scrollTop: 0, shift: -22 });
  assert.deepEqual(computeNoticeShift({ ...grown, top: 200, bottom: 600 }), { scrollTop: 0, shift: -60 });
  // Nach unten: Unterkante höchstens 8 px vor dem Rand.
  const removed = { before: 440, after: 300, scrollTop: 0, maxScroll: 0, noticeBottom: 0, viewport: 800, top: 100 };
  assert.deepEqual(computeNoticeShift({ ...removed, bottom: 750 }), { scrollTop: 0, shift: 42 });
});

test('computeNoticeShift: ein sticky Hinweis darf das Feld nicht verdecken (Sichtbarkeit vor Positionstreue)', () => {
  const got = computeNoticeShift({ before: 100, after: 240, scrollTop: 50, maxScroll: 500, noticeBottom: 180 });
  assert.deepEqual(got, { scrollTop: 110, shift: 0 });
  // Feld-Oberrand nach dem Scrollen: 240 - (110 - 50) = 180 = Unterkante des Hinweises.
  assert.equal(240 - (got.scrollTop - 50), 180);
});
