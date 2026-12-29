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

test('computeNoticeShift: ein sticky Hinweis darf das Feld nicht verdecken (Sichtbarkeit vor Positionstreue)', () => {
  const got = computeNoticeShift({ before: 100, after: 240, scrollTop: 50, maxScroll: 500, noticeBottom: 180 });
  assert.deepEqual(got, { scrollTop: 110, shift: 0 });
  // Feld-Oberrand nach dem Scrollen: 240 - (110 - 50) = 180 = Unterkante des Hinweises.
  assert.equal(240 - (got.scrollTop - 50), 180);
});
