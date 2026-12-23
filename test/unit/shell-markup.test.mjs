import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const root = new URL('../../', import.meta.url);
const read = (f) => readFileSync(new URL(f, root), 'utf8').replace(/\r\n/g, '\n');
const SHELL = ['dashboard', 'board', 'contacts', 'help', 'settings'];
const ALL = [...SHELL, 'login', 'signup', 'privacy', 'imprint'];
const route = { dashboard: '/dashboard', board: '/board', contacts: '/contacts', help: '/help' };
const norm = (s) => s.replace(/\saria-current="page"/g, '');

function shellBlocks(s) {
  const a = s.indexOf('<nav class="sidebar"');
  const b = s.indexOf('</header>', a);
  const c = s.indexOf('<nav class="bottom-nav"');
  const d = s.indexOf('</nav>', c);
  assert.ok(a > 0 && b > a && c > b && d > c, 'Shell-Blöcke nicht gefunden');
  return [s.slice(a, b), s.slice(c, d)];
}

test('Shell-Kopien sind bis auf aria-current identisch', () => {
  const ref = shellBlocks(norm(read('dashboard.html')));
  for (const p of SHELL) {
    const cur = shellBlocks(norm(read(`${p}.html`)));
    assert.equal(cur[0], ref[0], `${p}: Sidebar/Header weicht ab`);
    assert.equal(cur[1], ref[1], `${p}: Bottom-Nav weicht ab`);
  }
});

test('aria-current=page sitzt auf dem Link zur eigenen Route (settings: Ausnahme, kein Nav-Ziel)', () => {
  for (const p of SHELL) {
    const s = read(`${p}.html`);
    const [side, bottom] = shellBlocks(s);
    const hits = (side.match(/aria-current="page"/g) || []).length;
    const hitsB = (bottom.match(/aria-current="page"/g) || []).length;
    if (p === 'settings') {
      assert.equal(hits + hitsB, 0, 'settings: kein aktiver Nav-Eintrag');
      continue;
    }
    assert.equal(hits, 1, `${p}: Sidebar`);
    assert.match(side, new RegExp(`href="${route[p]}" aria-current="page"`), p);
    // Hilfe liegt mobil nur im Benutzermenü, daher dort kein Eintrag
    assert.equal(hitsB, p === 'help' ? 0 : 1, `${p}: Bottom-Nav`);
  }
});

test('Aufgabe hinzufügen trägt nie aria-current', () => {
  for (const p of SHELL) assert.doesNotMatch(read(`${p}.html`), /href="\/board\?new=1"[^>]*aria-current/, p);
});

test('Seitentitel sind paarweise verschieden', () => {
  const titles = ALL.map((p) => read(`${p}.html`).match(/<title[^>]*>([^<]+)<\/title>/)[1]);
  assert.equal(new Set(titles).size, titles.length, titles.join(' | '));
  for (const t of titles) assert.match(t, / · Join$/);
});

test('Skip-Link direkt nach <body> (NAV-03) und guard.js eingebunden', () => {
  for (const p of ALL) {
    const s = read(`${p}.html`);
    assert.match(s, /<body>\s*<a class="skip" href="#main"/, p);
    assert.match(s, /boot\/guard\.js/, p);
  }
});

test('ein data-pref="theme"-Satz pro Seite (settings: Menue plus Seite)', () => {
  for (const p of ALL) assert.equal((read(`${p}.html`).match(/data-pref="theme"/g) || []).length, p === 'settings' ? 2 : 1, p);
});
