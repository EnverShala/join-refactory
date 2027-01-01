import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import de from '../../src/i18n/de.js';
import { stripAllowedLinks } from '../../tools/check-deps.mjs';

const root = new URL('../../', import.meta.url);
const pages = readdirSync(root).filter((f) => f.endsWith('.html'));
const html = Object.fromEntries(pages.map((f) => [f, readFileSync(new URL(f, root), 'utf8')]));
const sprite = readFileSync(new URL('public/icons/icons.svg', root), 'utf8');
const spriteIds = new Set([...sprite.matchAll(/<symbol[^>]*\sid="([^"]+)"/g)].map((m) => m[1]));

const each = (name, fn) => test(name, () => { for (const [f, s] of Object.entries(html)) fn(f, s); });

test('mindestens index.html und styleguide.html existieren', () => {
  assert.ok(pages.includes('index.html'));
  assert.ok(pages.includes('styleguide.html'));
});

each('keine Inline-Ressourcen, Event-Handler oder Fremd-URLs', (f, s) => {
  assert.doesNotMatch(s, /\son[a-z]+\s*=/i, `${f}: on*-Attribut`);
  assert.doesNotMatch(s, /\sstyle\s*=/i, `${f}: style=`);
  assert.doesNotMatch(s, /<style/i, `${f}: <style>`);
  assert.doesNotMatch(s, /<script(?![^>]*\ssrc=)[^>]*>/i, `${f}: Inline-Script`);
  assert.doesNotMatch(stripAllowedLinks(s), /\s(?:src|href)\s*=\s*["'](?:https?:|\/\/)/i, `${f}: Fremd-URL`);
});

each('theme-init.js ist erstes Script, blockierend, vor dem Stylesheet', (f, s) => {
  const first = s.match(/<script\b[^>]*>/i)[0];
  assert.match(first, /src="\/src\/boot\/theme-init\.js"/, f);
  assert.doesNotMatch(first, /defer|async|type="module"/, f);
  assert.ok(s.indexOf(first) < s.indexOf('<link rel="stylesheet"'), f);
});

// Chromium prüft das Opt-in der Cross-document View Transition beim Einfügen von <body>: guard.js steht hinter
// index.css, damit der Parser auf die @import-Kette wartet (sonst Abbruch „opt-in disabled“). index.html leitet immer um.
each('guard.js blockiert hinter index.css (View-Transition-Opt-in vor <body>)', (f, s) => {
  if (f === 'index.html' || !s.includes('/src/boot/guard.js')) return;
  const css = s.indexOf('<link rel="stylesheet" href="/styles/index.css">');
  const guard = s.search(/<script src="\/src\/boot\/guard\.js"><\/script>/);
  assert.ok(css >= 0 && guard > css && guard < s.indexOf('<body>'), f);
});

each('Dokumentstruktur', (f, s) => {
  const fixed = /<html [^>]*data-lang-fixed/.test(s);
  assert.match(s, new RegExp(`<html lang="${f.endsWith('.en.html') ? 'en' : 'de'}"`), f);
  assert.equal((s.match(/<h1[\s>]/g) || []).length, 1, `${f}: genau ein h1`);
  assert.match(s, /<meta name="app" content="join">/, f);
  assert.match(s, /<meta name="color-scheme" content="dark light">/, f);
  assert.match(s, /<body>\s*<a class="(?:legal-)?skip" href="#main"/, f);
  assert.match(s, /id="main"/, f);
  if (!fixed) assert.match(s, /id="announcer"[^>]*role="status"/, f);
});

each('data-i18n-Schlüssel existieren im deutschen Wörterbuch', (f, s) => {
  for (const m of s.matchAll(/data-i18n="([^"]+)"/g)) assert.ok(m[1] in de, `${f}: ${m[1]}`);
  for (const m of s.matchAll(/data-i18n-attr="([^"]+)"/g)) {
    for (const pair of m[1].split(';')) {
      const key = pair.split(':')[1]?.trim();
      assert.ok(key in de, `${f}: ${pair}`);
    }
  }
});

each('Icon-Verweise zeigen auf vorhandene Sprite-Symbole', (f, s) => {
  for (const m of s.matchAll(/href="\/public\/icons\/icons\.svg#([^"]+)"/g)) assert.ok(spriteIds.has(m[1]), `${f}: ${m[1]}`);
});

each('Buttons ohne sichtbaren Text haben aria-label', (f, s) => {
  for (const m of s.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)) {
    const text = m[2].replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, '').trim();
    if (!text) assert.match(m[1], /aria-label=/, `${f}: ${m[0].slice(0, 80)}`);
  }
});

each('noindex nur im Styleguide, interne Links ohne .html', (f, s) => {
  assert.equal(/<meta name="robots" content="noindex">/.test(s), f === 'styleguide.html', f);
  assert.doesNotMatch(s, /href="\/?[\w-]+\.html"/, `${f}: Link mit .html`);
});

test('Styleguide: genau ein Primärbutton im Ruhezustand (außerhalb des Dialogs)', () => {
  const s = html['styleguide.html'].replace(/<dialog[\s\S]*?<\/dialog>/, '');
  const prim = [...s.matchAll(/<button[^>]*data-variant="primary"[^>]*>/g)].filter((m) => !/data-demo|disabled/.test(m[0]));
  assert.equal(prim.length, 1);
});

test('index.html verlinkt den Styleguide per sauberem Pfad', () => {
  assert.match(html['index.html'], /href="\/styleguide"/);
});

each('WR-05: keine Template-Reste (<built-in …>, {platzhalter}) im statischen Markup', (f, s) => {
  assert.ok(!/<built-in\b/i.test(s), `${f}: <built-in …>-Artefakt`);
  const text = s.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '');
  const m = /\{[a-zA-Z_][\w.]*\}/.exec(text);
  assert.ok(!m, `${f}: Platzhalter-Rest ${m?.[0]}`);
});

// IN-02 (Re-Review): "Konto löschen" startet verborgen; settings.js blendet die Zeile erst ein,
// wenn die Aktion verdrahtet ist und das Konto lokal ist (nie kurz sichtbar oder tot im Servermodus).
test('settings.html liefert die Zeile "Konto löschen" mit hidden aus', () => {
  assert.match(html['settings.html'], /<div\b[^>]*\bid="account-delete-row"[^>]*\bhidden\b[^>]*>/);
});
