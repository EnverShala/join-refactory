import { test } from 'node:test';
import assert from 'node:assert/strict';
import de from '../../src/i18n/de.js';
import en from '../../src/i18n/en.js';
import {
  interpolate, translate, pluralKey, formatDate, formatNumber, LOCALES,
} from '../../src/app/i18n.js';

const keys = (o) => Object.keys(o).sort();
const placeholders = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');

test('de und en haben identische Schluesselmengen', () => {
  assert.deepEqual(keys(de), keys(en));
});

test('kein HTML in Woerterbuechern', () => {
  for (const d of [de, en]) for (const v of Object.values(d)) assert.ok(!/[<>]/.test(v), v);
});

test('Platzhalter je Schluessel gleich', () => {
  for (const k of Object.keys(de)) assert.equal(placeholders(de[k]), placeholders(en[k]), k);
});

// In beiden Sprachen gleichlautende Wörter und Eigennamen. Neue Einträge nur, wenn der EN-Text wirklich so lautet.
const SAME_IN_BOTH = new Set([
  'app.name',
  'theme.system',
  'column.default.todo',
  'nav.board',
  'board.title',
  'page.board.title',
  'field.name',
  'contacts.optional',
  'task.field.labels',
  'label.default.feature',
  'label.default.bug',
  'label.default.design',
  'label.color.cyan',
  'label.color.orange',
  'move.positionGroup',
  'dashboard.column',
  'filter.label',
  'filter.activeCount',
  'palette.group.navigation',
  'data.server.preview.labels',
]);
// lang.*: Sprachen heißen immer in ihrer eigenen Sprache. sg.*: Beispieltexte des Styleguides (Entwicklerseite).
const SAME_PREFIXES = ['lang.', 'sg.'];

test('EN traegt keinen unveraenderten DE-Text (Ausnahmeliste)', () => {
  const exempt = (k) => SAME_IN_BOTH.has(k) || SAME_PREFIXES.some((p) => k.startsWith(p));
  const untranslated = Object.keys(de).filter((k) => de[k] === en[k] && !exempt(k));
  assert.deepEqual(untranslated, [], `nicht uebersetzt: ${untranslated.join(', ')}`);
  const stale = [...SAME_IN_BOTH].filter((k) => !(k in de) || de[k] !== en[k]);
  assert.deepEqual(stale, [], `tote Ausnahmen: ${stale.join(', ')}`);
});

test('.one und .other kommen paarweise', () => {
  for (const d of [de, en]) {
    for (const k of Object.keys(d)) {
      if (k.endsWith('.one')) assert.ok(d[k.slice(0, -4) + '.other'], k);
      if (k.endsWith('.other')) assert.ok(d[k.slice(0, -6) + '.one'], k);
    }
  }
});

test('Pflicht-Schluessel vorhanden', () => {
  for (const k of ['skip.toContent', 'theme.system', 'announce.lang', 'error.email', 'count.tasks.one', 'priority.urgent', 'storage.quota.message', 'column.default.done']) {
    assert.ok(k in de && k in en, k);
  }
});

test('storage-notice importierbar, unbehandelte Fehler liefern false', async () => {
  const { reportStorageError } = await import('../../src/app/storage-notice.js');
  assert.equal(reportStorageError({ code: 'VALIDATION' }), false);
  assert.equal(reportStorageError(null), false);
});

test('interpolate', () => {
  assert.equal(interpolate('Sprache: {name}', { name: 'English' }), 'Sprache: English');
  assert.equal(interpolate('A{x}B', {}), 'AB');
});

test('translate mit sichtbarem Fallback', () => {
  const warn = console.warn;
  console.warn = () => {};
  try {
    assert.equal(translate(de, 'fehlt.key'), 'fehlt.key');
  } finally {
    console.warn = warn;
  }
  assert.equal(translate(de, 'announce.lang', { name: 'English' }), 'Sprache: English');
});

test('pluralKey', () => {
  assert.equal(pluralKey('de', 'count.tasks', 1), 'count.tasks.one');
  assert.equal(pluralKey('de', 'count.tasks', 3), 'count.tasks.other');
});

test('formatDate', () => {
  const d = new Date(2026, 11, 22);
  assert.equal(formatDate('de', d), '22.12.2026');
  assert.equal(formatDate('en', d), '12/22/2026');
});

test('formatNumber', () => {
  assert.equal(formatNumber('de', 1234.5), '1.234,5');
  assert.equal(formatNumber('en', 1234.5), '1,234.5');
});

test('i18n.js importierbar in Node, LOCALES', () => {
  assert.deepEqual(LOCALES, ['de', 'en']);
});

test('prefs.js importierbar in Node, THEMES', async () => {
  const prefs = await import('../../src/app/prefs.js');
  assert.deepEqual(prefs.THEMES, ['dark', 'light', 'system']);
});
