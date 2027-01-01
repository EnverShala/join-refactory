// QLT-01-Regressionswaechter: gzip-Bytes von JS und CSS je Seite (statischer Ressourcengraph).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import { gzipSync } from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const KB = 1024;
const STATIC_RE = /^(imprint|privacy|accessibility|help)\.(de|en)\.html$/;
// Budgets in Bytes gzip. App- und Auth-Seiten: Messwert plus 10 %, auf ganze KB aufgerundet (gemessen am 2026-12-23); board, dashboard und settings nachkalibriert am 2026-12-26 (Phase 10 Gap-Closure); login am 2026-12-28 um 1 KB angehoben (Review-Fix WR-03/WR-04: Probe-Klassifikation, gesperrtes Formular mit Erneut-versuchen-Knopf); signup am 2026-12-28 um 1 KB angehoben (Login-Fehlerzustände 429-Sperre); board, contacts, dashboard, login, settings und signup am 2026-12-29 angehoben (Phase 11-03: notify.js und 16 Meldungstexte; Messwerte B gzip: 110351, 60419, 54295, 55474, 55592, 58233; jeweils auf ganze KB aufgerundet plus 1 KB). board am 2026-12-29 auf 115 KB angehoben (Phase 11-05: Fehlerzweige im Servermodus, Messwert 115958 B gzip). board, contacts, dashboard, login, settings und signup am 2026-12-29 angehoben (Phase 11-10: session-expiry.js im gemeinsamen Boot; Messwerte B gzip mit LF: 117670, 63030, 56065, 57244, 57365, 59963; jeweils auf ganze KB aufgerundet plus 1 KB). board, contacts und dashboard am 2026-12-29 auf Messwert plus 10 % angehoben (Phase 11: Moduswahl, notify, Fehlerpfade; Messwerte B gzip mit LF: 118719, 64078, 57196; mit CRLF-Checkout 119576, 64592, 57646). CSS aller App-Seiten am 2026-12-29 angehoben (Phase 12-04: sync.css, Dialog-Hinweis, Toast-Region; Messwerte B gzip: 23607, settings 24284; jeweils auf ganze KB aufgerundet plus 1 KB). board, contacts, index, login, settings und signup am 2026-12-29 angehoben (Phase 12 Welle 2/3: Konflikt-UX, atomares Neurendern, primeSync; Messwerte B gzip mit CRLF-Checkout: 136117, 74361, 15536, 62158, 59685, 64598; jeweils auf ganze KB aufgerundet plus 1 KB; dashboard 62138 passt, sync.js und poller.js zählen als dynamischer Import nicht). Am 2026-12-29 nachgemessen (Phase 12-11: prefs.js, Sync-Markup, Einstellungsschalter; Messwerte B gzip mit CRLF-Checkout: board 136490, contacts 74722, dashboard 62510, index 15838, login 62460, settings 60172, signup 64900): alle im Budget, keine Anhebung; sync-status.js zählt als dynamischer Import nicht. Phase 12 Abnahme am 2026-12-29 (12-13) nachgemessen (Messwerte B gzip mit CRLF-Checkout: board 136490, contacts 74722, dashboard 62510, index 15838, login 62460, settings 60172, signup 64900; CSS 23664, settings 24341): alle im Budget, keine Anhebung. board am 2026-12-29 auf 136 KB angehoben (Phase 12 Review-Fix Iteration 2: Sitzungsbindung aller asynchronen Task-Dialogpfade; Messwert B gzip mit CRLF-Checkout: 138177; auf ganze KB aufgerundet plus 1 KB; contacts 74946 passt). Phase 13 (13-03): board, contacts, dashboard und login angehoben (Hinweis ohne Layout-Sprung in notify.js, Lazy-Import von dialog-metrics.js in boot-page.js; gemessen 2026-12-29, B gzip mit CRLF-Checkout: board 139912, contacts 75992, dashboard 63710, login 63660; jeweils auf ganze KB aufgerundet plus 1 KB; settings 61372, signup 66100 und index 16956 passen). Phase 13 Abnahme (13-16) am 2026-12-29 nachgemessen (B gzip mit CRLF-Checkout: board 140373, contacts 77525, dashboard 63739, index 16956, login 63718, settings 61299, signup 66158; CSS 24549, settings 25340): alle im Budget, keine Anhebung.
const STATIC_BUDGET = { js: 2 * KB, css: 20 * KB };
// 2026-12-30, Quick 261230-wa5 (Hover-Audit): Hover-, Active- und Cursor-Regeln samt Kalender-Icon und Datei-Knopf. CSS-Messwert 26344 B gzip (CRLF-Checkout)
// für board, dashboard, index, login und signup; auf ganze KB aufgerundet plus 1 KB.
// Abnahme Quick 261230-wa5 (mit Reflow-Regeln): 26513 B (contacts unter 26 KB), settings 27516 B (unter 27 KB); keine weitere Anhebung.
// 2027-01-01, Quick 270101-rt8 Plan 00 (Aurora sichtbar): CSS-Messwert vorher/nachher 29679/29700 B gzip (CRLF), verschlankt:
// drei Kommentare in stats.css und die doppelten min-block-size-Blöcke der Export-Erinnerung (136 B); Fehlbetrag 4 B plus
// 124 B Puffer, daher CSS der App-Seiten (ohne settings) 29 KB + 128 B. settings.html passt (30703 von 30720 B).
// 2027-01-01, Quick 270101-rt8 Plan 01 (Paket Glanz: Border Beam, Shimmer, Theme-Welle): CSS-Messwert vorher/nachher
// 29701/29740 B gzip (CRLF), verschlankt: zwölf reine Kommentarzeilen in button.css, auth.css und shell.css; keine Anhebung.
// 2027-01-01, Quick 270101-rt8 Plan 02 (Ticker, Spotlight, Blur Fade lazy): tabular-nums und der Lichtkegel der Kachel in
// stats.css; CSS-Messwert vorher/nachher 29740/29832 B gzip (CRLF), Fehlbetrag 8 B plus 120 B Puffer. settings passt (30835 von 30848 B).
// 2027-01-01, Debug CI-Run 53205544515 (Menü-Position vor dem Öffnen, overlay nur beim Schließen): CSS-Messwert vorher/nachher
// 29826/29753 B gzip (CRLF), verschlankt: drei reine Verweis-Kommentare in task-dialog.css und shell.css; keine Anhebung.
// JS (menu.js beforetoggle, ein gemeinsames import() der Theme-Welle in prefs.js, Kommentare gekürzt): settings 61289/61438 B
// (Reserve 2 B), contacts 78852/79001, dashboard 67645/67794; keine Anhebung.
const APP_CSS = 29 * KB + 256;
const APP_BUDGET_BY_PAGE = {
  // 2026-12-31, Quick 261231-l5w (Design-Paket Mobil, Board): Sprungleiste (column-jump.js), Fälligkeits-Badge auf Karten, Erfolgsmoment und kompakte Ansicht.
  // Messwerte B gzip (CRLF) vorher/nachher: board JS 141217/143557, CSS der App-Seiten 27473/28092; auf ganze KB aufgerundet plus 1 KB (contacts und settings passen).
  'board.html': { js: 142 * KB, css: APP_CSS },
  // Phase 14 Abnahme, 2026-12-30, gemessen 77372 B gzip JS und 24976 B gzip CSS (CRLF), Grund: Fixes 14-12 bis 14-15 (später Erfolg, CONTACT_LINKED, Boot-Fehlerblock, Dialog-Abstände);
  // das Nachladen von save-conflict.js (D-11) reichte nicht für 1 KB Reserve, deshalb nach D-12 auf ganze KB aufgerundet plus 1 KB.
  // 2026-12-31, Quick 261231-d7c (Mobil-Feinschliff): Bottom-Nav, Fußzeile, Toolbar und Schließen-Knopf der Palette; CSS-Messwert 26842 B gzip (CRLF), auf ganze KB aufgerundet plus 1 KB.
  // 2027-01-01, Quick 270101-kiq Plan 02 (lebendigere Karten: Prioritätskante, Avatar-Stapel, Fortschrittsring, Drag-Anheben,
  // Zielspalten-Overlay): CSS-Messwert 28793 B gzip (CRLF), vorher 28481; nach Verschlanken (doppelte Karten-Transition und
  // Avatar-Größe, Kommentare) weiter über 28 KB, daher auf ganze KB aufgerundet (29 KB, Reserve 903 B). settings.html analog.
  // 2027-01-01, Quick 270101-rt8 Plan 01 (Paket Glanz: Border Beam, Shimmer, Theme-Welle): fxOk() in dom.js und der
  // Theme-Umschalter in prefs.js (theme-wave.js zählt als dynamischer Import nicht). JS-Messwert vorher/nachher B gzip (CRLF):
  // contacts 78748/79037, dashboard 65521/65810; Fehlbetrag 189 bzw. 274 B plus 99 bzw. 110 B Puffer. Die übrigen Seiten passen.
  'contacts.html': { js: 77 * KB + 288, css: APP_CSS },
  // 2027-01-01, Quick 270101-rt8 Plan 02 (Ticker, Spotlight, Blur Fade lazy): nur fxOk-Import, import() und Einmal-Aufruf in
  // dashboard.js; dashboard-fx.js und seine Module zählen als dynamischer Import nicht. JS-Messwert vorher/nachher 65810/65950 B
  // gzip (CRLF), Fehlbetrag 30 B plus 98 B Puffer.
  // 2027-01-01, Gap-Fix 270101-rt8 (E-45): Der Satz oben stimmt nur für den Ausführungspfad. dashboard.html lud die fünf
  // Effekt-Module per modulepreload eager (3013 B gzip), measure() zählte modulepreload nicht. Jetzt zählt es mit: vorher
  // 68954 B gzip (CRLF). Verschlankt: die fünf Module in dashboard-fx.js zusammengelegt (1862 statt 3013 B), ein Preload mit
  // fxOk-Media (Chromium, Firefox, WebKit beachten media bei modulepreload; gezählt wird trotzdem der Worst Case). Nachher
  // 67782 B, Fehlbetrag 1734 B plus 58 B Puffer.
  'dashboard.html': { js: 66 * KB + 256, css: APP_CSS },
  // Phase 14 (14-11): Dialog-Ansagen, FIFO und ARIA-Sperre (D-06, IN-06, IN-13); Messwert 17581 B gzip (CRLF), auf ganze KB aufgerundet plus 1 KB.
  'index.html': { js: 19 * KB, css: APP_CSS },
  'login.html': { js: 64 * KB, css: APP_CSS },
  // Phase 14 Welle 2 (Merge 14-10 + 14-15): Dialog-Abstände und Boot-Fehlerblock; CSS-Messwert 25652 B gzip (CRLF), auf ganze KB aufgerundet plus 1 KB.
  // 2026-12-31, Quick 261231-d7c (Mobil-Feinschliff): wie contacts.html; CSS-Messwert 27845 B gzip (CRLF), auf ganze KB aufgerundet plus 1 KB.
  // 2027-01-01, Quick 270101-kiq Plan 02: wie contacts.html; CSS-Messwert 29796 B gzip (CRLF), vorher 29484; 30 KB (Reserve 924 B).
  // 2027-01-01, Quick 270101-rt8 Plan 01: CSS-Messwert vorher/nachher 30704/30743 B gzip (CRLF), verschlankt: zwölf reine
  // Kommentarzeilen in button.css, auth.css und shell.css (597 B); Fehlbetrag 23 B plus 105 B Puffer.
  // 2027-01-01, Quick 270101-rt8 Plan 03 (Ripple, Konfetti): nur der import() von ripple.js in boot-page.js (alle App-Seiten);
  // ripple.js und confetti.js laden dynamisch und zählen nicht. Kommentar in boot-page.js gekürzt, keine Anhebung. JS-Messwert
  // vorher/nachher B gzip (CRLF): settings 61428/61419 (Reserve 21 B), board 144773/145167, dashboard 65950/65941.
  'settings.html': { js: 60 * KB, css: 30 * KB + 128 },
  'signup.html': { js: 65 * KB, css: APP_CSS },
};
const APP_BUDGET = { js: 0, css: 0 };

const SRC_RE = /<script\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/gi;
const LINK_RE = /<link\b[^>]*>/gi;
const STATIC_IMPORT_RE = /(?:^|[\s;}])(?:import|export)\s+(?:[^'"()]*?\sfrom\s+)?(['"])([^'"]+)\1/g;
const CSS_IMPORT_RE = /@import\s+(?:url\(\s*)?["']?([^"')\s]+)["']?\s*\)?/g;

const resolveRef = (ref, from) => {
  const clean = ref.split(/[?#]/)[0];
  return clean.startsWith('/') ? path.join(ROOT, clean) : path.resolve(path.dirname(from), clean);
};

function collect(file, seen) {
  if (seen.has(file) || !existsSync(file)) return;
  seen.add(file);
  const text = readFileSync(file, 'utf8');
  if (file.endsWith('.js')) {
    for (const m of text.matchAll(STATIC_IMPORT_RE)) if (/^(\.|\/)/.test(m[2])) collect(resolveRef(m[2], file), seen);
  } else if (file.endsWith('.css')) {
    for (const m of text.matchAll(CSS_IMPORT_RE)) collect(resolveRef(m[1], file), seen);
  }
}

// Alles, was die Seite beim Laden sofort holt: <script src>, Stylesheets und modulepreload (Gap-Fix 270101-rt8 E-45;
// ein modulepreload holt das Modul eager, auch wenn der import() nie läuft). Das media-Attribut wird bewusst
// ignoriert, das Budget zählt den Worst Case. Nur import() ohne Preload zählt weiterhin nicht.
export function pageRefs(html) {
  const refs = [...html.matchAll(SRC_RE)].map((m) => m[1]);
  for (const tag of html.matchAll(LINK_RE)) {
    if (!/\brel\s*=\s*["'][^"']*\b(?:stylesheet|modulepreload)\b/i.test(tag[0])) continue;
    const href = /href\s*=\s*["']([^"']+)["']/i.exec(tag[0]);
    if (href) refs.push(href[1]);
  }
  return refs;
}

function graph(htmlFile) {
  const seen = new Set();
  for (const ref of pageRefs(readFileSync(htmlFile, 'utf8'))) collect(resolveRef(ref, htmlFile), seen);
  return seen;
}

function measure(htmlName) {
  const seen = graph(path.join(ROOT, htmlName));
  const sum = { js: 0, css: 0 };
  for (const f of seen) {
    const kind = f.endsWith('.js') ? 'js' : f.endsWith('.css') ? 'css' : null;
    if (kind) sum[kind] += gzipSync(readFileSync(f)).length;
  }
  return sum;
}

const pages = readdirSync(ROOT).filter((f) => f.endsWith('.html') && f !== 'styleguide.html');

for (const page of pages) {
  test(`Budget ${page}`, () => {
    const got = measure(page);
    if (process.env.BUDGET_DUMP) console.log(page, JSON.stringify(got));
    if (STATIC_RE.test(page)) {
      assert.ok(got.js <= STATIC_BUDGET.js, `${page}: JS ${got.js} B gzip > Budget ${STATIC_BUDGET.js} B`);
      assert.ok(got.css <= STATIC_BUDGET.css, `${page}: CSS ${got.css} B gzip > Budget ${STATIC_BUDGET.css} B`);
    } else {
      const b = APP_BUDGET_BY_PAGE[page] ?? APP_BUDGET;
      assert.ok(got.js <= b.js, `${page}: JS ${got.js} B gzip > Budget ${b.js} B`);
      assert.ok(got.css <= b.css, `${page}: CSS ${got.css} B gzip > Budget ${b.css} B`);
    }
  });
}

test('modulepreload zählt samt statischer Importe, preload und icon nicht', () => {
  const html = '<script type="module" src="/a.js"></script><link rel="modulepreload" href="/fx.js" media="(prefers-reduced-motion: no-preference)">'
    + '<link rel="stylesheet" href="/s.css"><link rel="preload" href="/f.woff2" as="font"><link rel="icon" href="/i.svg">';
  assert.deepEqual(pageRefs(html), ['/a.js', '/fx.js', '/s.css']);
  const dir = mkdtempSync(path.join(os.tmpdir(), 'budget-'));
  try {
    writeFileSync(path.join(dir, 'p.html'), '<link rel="modulepreload" href="./fx.js">');
    writeFileSync(path.join(dir, 'fx.js'), "import { x } from './dep.js';\nexport const y = x;\n");
    writeFileSync(path.join(dir, 'dep.js'), 'export const x = 1;\n');
    assert.deepEqual([...graph(path.join(dir, 'p.html'))].map((f) => path.basename(f)), ['fx.js', 'dep.js']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('dashboard.html: vorgeladene Effekt-Module stehen im gemessenen Graphen', () => {
  assert.ok(graph(path.join(ROOT, 'dashboard.html')).has(path.join(ROOT, 'src/pages/dashboard-fx.js')));
});
