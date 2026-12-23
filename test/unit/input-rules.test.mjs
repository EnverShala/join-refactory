import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filterText, isAllowedText } from '../../src/app/input-rules.js';
import { PHONE_RE } from '../../src/data/schema.js';

test('phone: erlaubte Eingaben bleiben unverändert', () => {
  assert.deepEqual(filterText('030 1234', 'phone'), { value: '030 1234', rejected: false });
  assert.deepEqual(filterText('+49 (30) 123-456/7', 'phone'), { value: '+49 (30) 123-456/7', rejected: false });
});

test('phone: Buchstaben und Sonderzeichen werden entfernt', () => {
  assert.deepEqual(filterText('abc', 'phone'), { value: '', rejected: true });
  assert.deepEqual(filterText('+49 30 abc 12', 'phone'), { value: '+49 30  12', rejected: true });
  assert.deepEqual(filterText('030.12345', 'phone'), { value: '03012345', rejected: true });
});

test('phone: Ausgabe erfüllt immer PHONE_RE', () => {
  for (const s of ['a1b2', '😀12😀', '1\t2\n3', 'ä+ö', '٣٤', '12\u0000', '(+)x/-']) {
    assert.ok(PHONE_RE.test(filterText(s, 'phone').value), s);
  }
});

test('digits: nur ASCII-Ziffern', () => {
  assert.deepEqual(filterText('12', 'digits'), { value: '12', rejected: false });
  for (const [s, v] of [['1e2', '12'], ['+5', '5'], ['-3', '3'], ['2.5', '25'], ['٣', '']]) {
    assert.deepEqual(filterText(s, 'digits'), { value: v, rejected: true }, s);
  }
});

test('isAllowedText und unbekannte Regel', () => {
  assert.equal(isAllowedText('', 'phone'), true);
  assert.equal(isAllowedText('a', 'digits'), false);
  assert.throws(() => filterText('1', 'nope'), TypeError);
});
