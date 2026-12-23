import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fuzzyScore, fuzzyFilter } from '../../src/app/fuzzy.js';

test('Scores', () => {
  assert.equal(fuzzyScore('bo', 'Board'), 3);
  assert.equal(fuzzyScore('kon', 'Zu den Kontakten'), 2);
  assert.equal(fuzzyScore('brd', 'Board'), 1);
  assert.equal(fuzzyScore('xyz', 'Board'), 0);
});

test('Umlaute und Groß/Klein normalisiert', () => {
  assert.equal(fuzzyScore('uber', 'Übersicht'), 3);
});

test('Reihenfolge der Teilsequenz zählt', () => {
  assert.equal(fuzzyScore('dr', 'Board'), 0);
});

test('Filter sortiert nach Score, dann Länge', () => {
  const items = ['Zu den Kontakten', 'Kontakte', 'Kalender onto'];
  const r = fuzzyFilter(items, 'kon', (s) => s);
  assert.deepEqual(r, ['Kontakte', 'Zu den Kontakten', 'Kalender onto']);
});

test('Filter stabil bei Gleichstand', () => {
  const items = ['ab1', 'ab2', 'ab3'];
  assert.deepEqual(fuzzyFilter(items, 'ab', (s) => s), items);
});

test('leere Abfrage liefert alle in Reihenfolge', () => {
  const items = ['b', 'a'];
  assert.deepEqual(fuzzyFilter(items, '  ', (s) => s), ['b', 'a']);
});

test('Filter schließt Nicht-Treffer aus', () => {
  assert.deepEqual(fuzzyFilter(['Board', 'Hilfe'], 'xyz', (s) => s), []);
});
