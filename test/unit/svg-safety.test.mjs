import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const ROOT = new URL('../../', import.meta.url);
const dirs = ['public/icons/', 'assets/'];
const files = dirs.flatMap((d) =>
  readdirSync(new URL(d, ROOT))
    .filter((f) => f.endsWith('.svg'))
    .map((f) => d + f),
);

const ALLOWED = new Set([
  'svg', 'defs', 'symbol', 'title', 'linearGradient', 'stop',
  'path', 'circle', 'rect', 'line', 'polyline',
]);
const NAMES = [
  'plus', 'x', 'ellipsis', 'check', 'chevrons-up', 'equal', 'chevrons-down',
  'sun', 'moon', 'monitor', 'info', 'triangle-alert', 'trash-2', 'logo',
  'layout-dashboard', 'kanban', 'users', 'circle-help', 'log-out', 'eye', 'eye-off',
  'pencil', 'chevron-left', 'settings', 'user', 'mail', 'phone',
  'clock', 'calendar', 'archive', 'archive-restore', 'list-checks', 'image-plus', 'download', 'upload', 'chevron-right',
  'grip-vertical', 'arrow-up', 'arrow-down', 'move-right',
  'search', 'command', 'tag', 'gauge', 'arrow-left', 'arrow-right', 'keyboard',
  'illu-tasks', 'illu-search', 'illu-contacts', 'illu-calendar',
];

test('SVG-Dateien gefunden', () => {
  assert.ok(files.length >= 4, files.join());
});

for (const f of files) {
  test(`${f} enthält nur erlaubte Elemente und Attribute`, () => {
    const s = readFileSync(new URL(f, ROOT), 'utf8');
    for (const m of s.matchAll(/<\/?\s*([A-Za-z][\w:-]*)/g)) {
      assert.ok(ALLOWED.has(m[1]), `Element <${m[1]}> nicht erlaubt`);
    }
    assert.doesNotMatch(s, /<\s*(script|style|foreignObject|image|use)\b/i);
    assert.doesNotMatch(s, /\son\w+\s*=/i, 'on*-Attribut');
    assert.doesNotMatch(s, /\b(xlink:)?href\s*=/i, 'href');
    assert.doesNotMatch(s, /javascript:/i);
    assert.doesNotMatch(s, /data:/i);
    for (const m of s.matchAll(/url\(\s*([^)]*)\)/g)) {
      assert.ok(m[1].startsWith('#'), `url( nicht lokal: ${m[1]}`);
    }
    const stripped = s.replace('xmlns="http://www.w3.org/2000/svg"', '');
    assert.doesNotMatch(stripped, /http/i, 'externe Referenz');
  });
}

test('icons.svg enthält genau 51 Symbole mit den erwarteten IDs', () => {
  const s = readFileSync(new URL('public/icons/icons.svg', ROOT), 'utf8');
  const ids = [...s.matchAll(/<symbol id="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(ids.length, 51);
  assert.deepEqual([...ids].sort(), [...NAMES].sort());
  const logo = s.match(/<symbol id="logo"[\s\S]*?<\/symbol>/)[0];
  assert.match(logo, /stroke="currentColor"/);
  assert.doesNotMatch(logo, /#e8f1fb/i);
});
