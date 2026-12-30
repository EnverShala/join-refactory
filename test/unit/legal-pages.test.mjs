import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CSP_META } from '../../tools/csp.mjs';

// 07-04 und 07-05 erweitern die Liste.
const STATIC_PAGES = ['imprint', 'privacy', 'accessibility'];
const ALL = ['imprint', 'privacy', 'accessibility', 'help'];
const NOTICE = 'https://enver-shala.de/legalnotice';
const ALLOWED_URLS = [NOTICE, 'https://www.baden-wuerttemberg.datenschutz.de'];
// Stand-Datum je Seite (imprint unverändert)
const STAND = { imprint: '2026-12-29', privacy: '2026-12-30', accessibility: '2026-12-30' };
const read = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const text = (s) => s.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, ' ');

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
    test(`${f}: keine Platzhalter`, () => {
      assert.doesNotMatch(s, /<mark class="placeholder">/);
      assert.doesNotMatch(s, /<!-- PLATZHALTER/);
      assert.doesNotMatch(s, /class="legal-note"/);
      assert.doesNotMatch(text(s), /\[[A-ZÄÖÜ]/);
      assert.match(s.match(/<p class="legal-date">[^<]*<\/p>/)[0], new RegExp(STAND[name]));
    });
    test(`${f}: nur erlaubte externe Links, keine Telefonnummer`, () => {
      // Nur die Verweis- und Behördenadressen; die Meta-/Footer-Links sind intern.
      for (const [url] of s.matchAll(/https?:\/\/[^"'<>\s]*/g)) assert.ok(ALLOWED_URLS.some((a) => url.startsWith(a)), url);
      if (name !== 'accessibility') assert.doesNotMatch(text(s), /\+\d|\bTel/);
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
  }
});

test('accessibility: Feedback, Audit, ehrlicher Status', () => {
  for (const [lang, word] of [['de', 'teilweise'], ['en', 'partially']]) {
    const s = read(`accessibility.${lang}.html`);
    for (const id of ['feedback', 'pruefung']) assert.ok(s.includes(`id="${id}"`), `${lang}: ${id}`);
    assert.ok(s.includes(`href="${NOTICE}"`), `${lang}: Feedback-Link`);
    assert.ok(s.includes(word), `${lang}: ${word}`);
  }
});

test('accessibility: kein Schlichtungsverfahren, freiwilliger Hinweis (D-27)', () => {
  for (const [lang, word] of [['de', 'freiwillig'], ['en', 'voluntary']]) {
    const s = read(`accessibility.${lang}.html`);
    assert.ok(!s.includes('id="schlichtung"'), `${lang}: id="schlichtung"`);
    assert.ok(!s.includes('href="#schlichtung"'), `${lang}: Verzeichniseintrag`);
    assert.ok(!s.includes('schlichtungsstelle'), `${lang}: schlichtungsstelle`);
    const part = s.slice(s.indexOf('id="erstellung"'), s.indexOf('<h2 id="feedback"'));
    assert.ok(part.includes(word) && part.includes('href="#feedback"'), `${lang}: Hinweis`);
    assert.ok(part.includes('2026-12-29'), `${lang}: Erstellungsdatum`);
  }
});

test('privacy: Änderungsprotokoll nennt die 7-Tage-Frist (D-16)', () => {
  for (const [lang, neu, alt] of [
    ['de', 'nach 7 Tagen automatisch gelöscht', 'derzeit nicht automatisch gelöscht'],
    ['en', 'deleted automatically after 7 days', 'currently not deleted automatically'],
  ]) {
    const s = read(`privacy.${lang}.html`);
    assert.ok(s.includes(neu), `${lang}: ${neu}`);
    assert.ok(!s.includes(alt), `${lang}: ${alt}`);
  }
});

test('imprint: verweist auf das Impressum des Anbieters', () => {
  for (const lang of ['de', 'en']) assert.ok(read(`imprint.${lang}.html`).includes(`href="${NOTICE}"`), lang);
});

test('privacy: Pflichtangaben', () => {
  for (const [lang, tdddg, litf] of [['de', '§ 25 Abs. 2', 'Art. 6 Abs. 1 lit. f'], ['en', 'Section 25(2)', 'Art. 6(1)(f)']]) {
    const s = read(`privacy.${lang}.html`);
    for (const k of ['ALL-INKL.COM', 'Art. 77', tdddg, litf]) assert.ok(s.includes(k), `${lang}: ${k}`);
  }
});

test('help: dreizehn Themen mit identischen Ids in DE und EN', () => {
  const ids = ['aufgaben', 'verschieben', 'spalten-labels', 'filtern', 'kuerzel', 'kontakte', 'team-konto', 'datensicherung', 'daten-uebernehmen', 'exportieren', 'konto-loeschen', 'barrierefreiheit', 'datenschutz'];
  for (const lang of ['de', 'en']) {
    const s = read(`help.${lang}.html`);
    const found = [...s.matchAll(/<details name="help"[^>]*\sid="([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(found, ids, lang);
    assert.ok((s.match(/<kbd>/g) || []).length >= 6);
    assert.doesNotMatch(s, /<mark class="placeholder">/);
  }
});
