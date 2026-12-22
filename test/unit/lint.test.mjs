import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { ESLint } from 'eslint';

const FIXTURE = 'test/fixtures/bad-innerhtml.js';
const RULES = ['no-restricted-properties', 'no-restricted-syntax'];

test('Fixture: jede Sink-Zeile wird gemeldet', async () => {
  const eslint = new ESLint({ ignore: false });
  const [res] = await eslint.lintFiles([FIXTURE]);
  const lines = (await readFile(FIXTURE, 'utf8')).split('\n');
  const expected = lines.flatMap((l, i) => (l.includes('// expect-error') ? [i + 1] : []));
  assert.equal(expected.length, 10);
  for (const n of expected) {
    const hit = res.messages.some((m) => m.line === n && RULES.includes(m.ruleId));
    assert.ok(hit, `Zeile ${n} nicht gemeldet: ${lines[n - 1]}`);
  }
});

test('gueltiger Code ist fehlerfrei', async () => {
  const eslint = new ESLint();
  const [res] = await eslint.lintText(
    "el.textContent = x; el.append(document.createElement('p'));",
    { filePath: 'src/ok.js' },
  );
  const real = res.messages.filter((m) => RULES.includes(m.ruleId));
  assert.equal(real.length, 0);
});

test('Repo ist lint-sauber', async () => {
  const results = await new ESLint().lintFiles(['.']);
  assert.equal(results.reduce((s, r) => s + r.errorCount, 0), 0);
});
