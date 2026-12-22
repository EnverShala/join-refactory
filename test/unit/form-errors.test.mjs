import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validate } from '../../src/ui/form-errors.js';

test('email-Regel', () => {
  assert.deepEqual(validate({ email: 'a@b' }, { email: ['required', 'email'] }), [{ field: 'email', code: 'email' }]);
  assert.deepEqual(validate({ email: 'a@b.de' }, { email: ['required', 'email'] }), []);
});
test('required auch bei Leerzeichen', () => {
  assert.deepEqual(validate({ name: '   ' }, { name: ['required'] }), [{ field: 'name', code: 'required' }]);
});
test('minLength zählt Zeichen', () => {
  assert.equal(validate({ p: '1234567' }, { p: [['minLength', 8]] })[0].code, 'minLength');
  assert.deepEqual(validate({ p: '12345678' }, { p: [['minLength', 8]] }), []);
  assert.equal(validate({ p: 'x'.repeat(129) }, { p: [['maxLength', 128]] })[0].code, 'maxLength');
});
test('checked und Reihenfolge', () => {
  const r = validate({ a: '', b: false }, { a: ['required'], b: ['checked'] });
  assert.deepEqual(r.map((e) => e.field), ['a', 'b']);
  assert.equal(r[1].code, 'checked');
});

test('WR-04: fromValidationError übernimmt den tatsächlichen Code', async () => {
  const { fromValidationError } = await import('../../src/ui/form-errors.js');
  const { ValidationError } = await import('../../src/data/errors.js');
  assert.deepEqual(fromValidationError(new ValidationError([{ field: 'phone', code: 'invalid' }])), [{ field: 'phone', code: 'invalid' }]);
  assert.deepEqual(fromValidationError({ fields: { name: { code: 'required' } } }), [{ field: 'name', code: 'required' }]);
});

test('WR-04: Telefonregel ist dieselbe wie im Repository', async () => {
  const { PHONE_RE } = await import('../../src/data/schema.js');
  assert.ok(PHONE_RE.test('+49 (30) 123-456/7'));
  assert.ok(!PHONE_RE.test('030.12345'));
});
