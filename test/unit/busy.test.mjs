import { test } from 'node:test';
import assert from 'node:assert/strict';
import { guard, isBusy } from '../../src/ui/busy.js';

function fakeButton() {
  const attrs = new Map();
  return {
    attrs,
    setAttribute: (k, v) => attrs.set(k, v),
    removeAttribute: (k) => attrs.delete(k),
    getAttribute: (k) => attrs.get(k) ?? null,
  };
}

test('guard: busy während fn läuft, zweite Aktivierung wird ignoriert', async () => {
  const btn = fakeButton();
  let release = () => {};
  let calls = 0;
  const fn = () => { calls += 1; return new Promise((resolve) => { release = () => resolve('ok'); }); };
  const first = guard(btn, fn);
  assert.equal(btn.getAttribute('aria-busy'), 'true');
  assert.equal(btn.getAttribute('aria-disabled'), 'true');
  assert.equal(isBusy(btn), true);
  assert.equal(guard(btn, fn), undefined);
  assert.equal(calls, 1);
  release();
  assert.equal(await first, 'ok');
  assert.equal(btn.attrs.size, 0);
  assert.equal(isBusy(btn), false);
  assert.equal('disabled' in btn, false);
});

test('guard: Fehler wird weitergeworfen, Attribute sind danach entfernt', async () => {
  const btn = fakeButton();
  await assert.rejects(guard(btn, async () => { throw new Error('kaputt'); }), /kaputt/);
  assert.equal(btn.attrs.size, 0);
  await assert.rejects(guard(btn, () => { throw new Error('synchron'); }), /synchron/);
  assert.equal(isBusy(btn), false);
});

test('guard: mehrere Buttons werden gemeinsam gesperrt', async () => {
  const a = fakeButton();
  const b = fakeButton();
  const run = guard([a, b], async () => {});
  assert.equal(isBusy(a) && isBusy(b), true);
  assert.equal(guard(b, async () => {}), undefined);
  await run;
  assert.equal(isBusy(a) || isBusy(b), false);
});

test('guard: Textfeld als Sperrobjekt bekommt kein aria-busy/aria-disabled (WR-03)', async () => {
  const input = Object.assign(fakeButton(), { localName: 'input', type: 'text' });
  let release = () => {};
  const run = guard(input, () => new Promise((resolve) => { release = resolve; }));
  assert.equal(isBusy(input), true);
  assert.equal(input.attrs.size, 0);
  assert.equal(guard(input, async () => {}), undefined);
  release();
  await run;
  assert.equal(isBusy(input), false);
  const submit = Object.assign(fakeButton(), { localName: 'input', type: 'submit' });
  const done = guard(submit, async () => {});
  assert.equal(submit.getAttribute('aria-disabled'), 'true');
  await done;
});
