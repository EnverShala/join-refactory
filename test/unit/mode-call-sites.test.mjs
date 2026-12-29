// SYNC-09 / T-11-39: Seiten-Code wählt die Datenquelle nur über openPageRepository (src/app/page-repo.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const root = new URL('../../', import.meta.url);
const read = (file) => readFileSync(new URL(file, root), 'utf8');
const pageFiles = readdirSync(new URL('src/pages/', root), { recursive: true })
  .map((f) => `src/pages/${String(f).replaceAll('\\', '/')}`)
  .filter((f) => f.endsWith('.js'));
const DIRECT_IMPORT = /import\s*\{[^}]*\bopenRepository\b[^}]*\}\s*from\s*['"][^'"]*data\/index\.js['"]|import\(\s*['"][^'"]*data\/index\.js['"]\s*\)/;

test('keine Seite und nicht die Befehlspalette öffnet IndexedDB direkt', () => {
  assert.ok(pageFiles.length >= 4);
  for (const file of [...pageFiles, 'src/app/palette.js']) {
    const source = read(file);
    assert.ok(!source.includes('openRepository(account.id)'), `${file}: openRepository(account.id)`);
    assert.doesNotMatch(source, DIRECT_IMPORT, `${file}: Import aus data/index.js`);
  }
});

test('alle Seiten mit Daten und die Befehlspalette nutzen openPageRepository(account)', () => {
  for (const file of ['src/pages/board.js', 'src/pages/contacts.js', 'src/pages/dashboard.js', 'src/pages/settings.js', 'src/app/palette.js']) {
    assert.ok(read(file).includes('openPageRepository(account)'), file);
  }
});
