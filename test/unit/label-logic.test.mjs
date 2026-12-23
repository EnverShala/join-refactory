import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isDuplicateLabel, isDuplicateColumn } from '../../src/board/label-logic.js';

test('Duplikat ist case-insensitiv', () => {
  assert.equal(isDuplicateLabel('bug', [{ id: 'a', name: 'Bug' }]), true);
});
test('Duplikat ist diakritik-normalisiert', () => {
  assert.equal(isDuplicateLabel('Über', [{ id: 'a', name: 'uber' }]), true);
});
test('eigener Datensatz wird ausgenommen', () => {
  assert.equal(isDuplicateLabel('Bug', [{ id: 'a', name: 'Bug' }], 'a'), false);
});
test('leerer Name ist kein Duplikat', () => {
  assert.equal(isDuplicateLabel('  ', [{ id: 'a', name: '' }]), false);
});
test('anderer Name ist kein Duplikat', () => {
  assert.equal(isDuplicateLabel('Neu', [{ id: 'a', name: 'Bug' }]), false);
});

test('isDuplicateColumn: normalisiert, eigene ID ausgenommen, leer zählt nicht', () => {
  const cols = [{ id: 'a', title: 'In Arbeit' }, { id: 'b', title: 'Erledigt' }];
  assert.equal(isDuplicateColumn('in arbeit', cols), true);
  assert.equal(isDuplicateColumn('IN ARBEIT', cols, 'a'), false);
  assert.equal(isDuplicateColumn('Review', cols), false);
  assert.equal(isDuplicateColumn('  ', cols), false);
});
