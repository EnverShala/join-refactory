import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initialOf, groupContacts } from '../../src/app/contacts/group.js';

test('initialOf', () => {
  assert.equal(initialOf('Ärger'), 'A');
  assert.equal(initialOf('Özil'), 'O');
  assert.equal(initialOf('ßeta'), '#'); // dokumentiert: ß wird zu 'SS' (2 Zeichen), faellt daher unter #
  assert.equal(initialOf('42 Agentur'), '#');
  assert.equal(initialOf('😀 Smile'), '#');
  assert.equal(initialOf('Øystein'), 'Ø'); // Randfall: NFD zerlegt Ø nicht, eigene Gruppe
  assert.equal(initialOf(''), '#');
});

test('groupContacts sortiert, gruppiert, # zuletzt', () => {
  const list = [{ name: '42 Agentur' }, { name: 'Axel' }, { name: 'Ärger' }, { name: 'Anna' }, { name: 'Bernd' }];
  const g = groupContacts(list);
  assert.deepEqual(g.map((x) => x.letter), ['A', 'B', '#']);
  assert.deepEqual(g[0].items.map((c) => c.name), ['Anna', 'Ärger', 'Axel']);
});
