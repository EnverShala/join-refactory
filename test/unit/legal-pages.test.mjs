import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CSP_META } from '../../tools/csp.mjs';

// 07-04 und 07-05 erweitern die Liste.
const STATIC_PAGES = ['imprint', 'privacy', 'accessibility'];
const ALL = ['imprint', 'privacy', 'accessibility', 'help'];
const read = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const text = (s) => s.replace(/<!--[\s\S]*?-->/g, '').replace(/<mark class="placeholder">[^<]*<\/mark>/g, '').replace(/<[^>]+>/g, ' ');

for (const name of STATIC_PAGES) {
  for (const lang of ['de', 'en']) {
    const other = lang === 'de' ? 'en' : 'de';
    const f = `${name}.${lang}.html`;
    const s = read(f);
    test(`${f}: Struktur`, () => {
      assert.match(s, new RegExp(`<html lang="${lang}" data-lang-fixed>`));
      assert.equal((s.match(/<h1[\s>]/g) || []).length, 1);
      assert.equal(s.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1], CSP_META);
      const scripts = [...s.matchAll(/<script\b[^>]*>/g)].map((m) => m[0]);
      assert.equal(scripts.length, 1);
      assert.match(scripts[0], /src="\/src\/boot\/theme-init\.js"/);
      assert.doesNotMatch(s, /data-i18n|guard\.js|public\.js/);
      assert.match(s, new RegExp(`<link rel="alternate" hreflang="${other}" href="/${name}\\.${other}">`));
      assert.match(s, new RegExp(`<title>[^<]+ · Join</title>`));
    });
    test(`${f}: Footer`, () => {
      const nav = s.match(/<footer[\s\S]*?<\/footer>/)[0];
      assert.match(nav, /<nav aria-label="(Rechtliches|Legal)">/);
      const links = [...nav.matchAll(/<a href="([^"]+)"/g)].map((m) => m[1]);
      assert.deepEqual(links, ALL.map((n) => `/${n}.${lang}`));
      assert.equal((nav.match(/aria-current="page"/g) || []).length, 1);
      assert.match(nav, new RegExp(`<a href="/${name}\\.${lang}" aria-current="page"`));
    });
    test(`${f}: Platzhalter nur als mark`, () => {
      assert.match(s, /<mark class="placeholder">/);
      assert.match(s, /<!-- PLATZHALTER/);
      assert.doesNotMatch(text(s), /\[[^\]]+\]/, 'Platzhalter ausserhalb von mark.placeholder');
    });
  }
  test(`${name}: DE und EN haben gleiche Gliederung`, () => {
    const a = read(`${name}.de.html`);
    const b = read(`${name}.en.html`);
    assert.equal((a.match(/<h2[\s>]/g) || []).length, (b.match(/<h2[\s>]/g) || []).length);
    const ids = (s) => [...s.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(ids(a), ids(b));
  });
}

test('privacy: reale Verarbeitung beschrieben', () => {
  for (const lang of ['de', 'en']) {
    const s = read(`privacy.${lang}.html`);
    for (const k of ['IndexedDB', 'localStorage', 'sessionStorage', 'href="/settings#daten"']) assert.ok(s.includes(k), `${lang}: ${k}`);
    assert.doesNotMatch(s, /https?:\/\//);
  }
});

test('accessibility: Feedback, Schlichtung, Audit, ehrlicher Status', () => {
  for (const [lang, word] of [['de', 'teilweise'], ['en', 'partially']]) {
    const s = read(`accessibility.${lang}.html`);
    for (const id of ['feedback', 'schlichtung', 'pruefung']) assert.ok(s.includes(`id="${id}"`), `${lang}: ${id}`);
    assert.match(s, /href="mailto:/);
    assert.ok(s.includes(word), `${lang}: ${word}`);
    assert.doesNotMatch(s, /https?:\/\//);
  }
});

test('help: neun Themen mit identischen Ids in DE und EN', () => {
  const ids = ['aufgaben', 'verschieben', 'spalten-labels', 'filtern', 'kuerzel', 'kontakte', 'datensicherung', 'barrierefreiheit', 'datenschutz'];
  for (const lang of ['de', 'en']) {
    const s = read(`help.${lang}.html`);
    const found = [...s.matchAll(/<details name="help"[^>]*\sid="([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(found, ids, lang);
    assert.ok((s.match(/<kbd>/g) || []).length >= 6);
    assert.doesNotMatch(s, /<mark class="placeholder">/);
  }
});
