# Phase 7: Pattern Map

Dateien, die entstehen oder sich ändern, mit dem nächstliegenden bestehenden Vorbild.

## Neu

| Datei | Zweck | Nächstes Analogon |
|-------|-------|-------------------|
| `imprint.{de,en}.html`, `privacy.{de,en}.html`, `accessibility.{de,en}.html` | statische Rechtsseiten, `lang` fest, Meta-CSP, kein App-JS | `imprint.html`/`privacy.html` (Kopf, Footer, CSP-Meta); `login.html` (`auth-foot`) |
| `help.{de,en}.html` | öffentliche statische Hilfe mit `<details name="help">` | `help.html` (Inhalt), Rechtsseiten-Template |
| `styles/legal.css` | Lesefläche, Platzhalter-`mark`, Hinweisbox, Footer, Druck-CSS | `styles/components/auth.css`, `error-summary.css` |
| `src/data/export.js` | `buildExport`, `parseExport`, `migrate`, `exportFileName`, `validateGraph`, `blobToDataUrl`, `dataUrlToBlob` (DOM-frei bis auf FileReader-Helfer) | `src/data/schema.js` (`validateRecord`), `src/task/archive-logic.js` (DOM-freie Logik) |
| `src/app/data-settings.js` | Bindung Export/Import/Löschen in `/settings` (dynamischer `import()` bei Klick) | `src/pages/settings.js`, `src/task/archive.js` (Dialog + Repo), `src/task/object-url-scope.js` |
| `src/app/legal-links.js` | `[data-legal]`-Links nach Locale (`/<name>.<locale>`) | `src/app/prefs.js` (`localechange`) |
| `tools/lighthouse-audit.mjs` | Playwright-Persistent-Context plus `lighthouse`-API, Median aus 3, Exit-Code | `tools/contrast.mjs` (Tool mit Exit-Code), Spike in 07-RESEARCH |
| `tools/check-placeholders.mjs` | listet verbliebene Platzhalter (`--release` = Exit 1) | `tools/check-deps.mjs` |
| `tools/build.mjs` (bedingt) | esbuild-Release nach `dist/` | `scripts/build-icons.mjs` |
| `docs/hosting-headers.md` | CSP-/Header-Vorlage (nginx/Caddy), D-09 | `tools/csp.mjs` (Single Source) |
| `test/fixtures/make-export.mjs` | Generator für Export-Dokumente (200 Tasks, Anhänge) | `test/fixtures/make-jpeg-exif.mjs` |
| `test/unit/{export,replace-all,legal-pages,budget}.test.mjs` | Unit | `test/unit/repository-memory.test.mjs`, `html-rules.test.mjs` |
| `test/e2e/{legal,data,perf-inp}.spec.js` | E2E, Perf (Projekt `perf`) | `test/e2e/settings.spec.js`, `archive.spec.js`, `perf-filter.spec.js` |

## Geändert

| Datei | Änderung | Vorbild/Hinweis |
|-------|----------|-----------------|
| `src/data/repository.js` | `exportSnapshot()` (ein Lese-Tx), `replaceAll(parsed)`, `clearAll()`; Event/Channel `{entity:'*', op:'restore', id:'*'}` oder Reload-Pfad | `seedColumns` (Multi-Store-Tx), `restoreDeleted` |
| `src/data/idb-engine.js`, `memory-engine.js` | `clear()` im StoreApi | bestehende `delete`-Methode, MemoryEngine-Rollback per Klon |
| `src/app/auth/local-gateway.js` | `deleteAccount()` (DB -> Registry -> Session), `deleteDb` wartet auf `onsuccess` statt bei `onblocked` abzulehnen | `signUp`-Kompensation, `createAuthGateway` |
| `src/app/auth/registry.js` | `remove(id)` existiert, wiederverwenden | — |
| `settings.html`, `src/pages/settings.js`, `styles/components/settings.css` | Gruppe „Daten“ (Sichern, Wiederherstellen, Löschen), Dialoge | bestehende Gruppen, `dialog.css` |
| `dashboard.html`, `src/pages/dashboard.js` | optionale Export-Erinnerung (30 Tage, wegklickbar) | `stats`-Kacheln, Hinweis in `shell.js` |
| `*.html` (App-Seiten, `login`, `signup`) | Footer `<nav aria-label="Rechtliches">` mit vier Links (`data-legal`) | `login.html` `auth-foot`; Paritätstest `shell-markup.test.mjs` |
| `src/boot/theme-init.js` | `lang` nur setzen, wenn kein `data-lang-fixed` | `theme-init.test.mjs` |
| `scripts/serve.mjs` | `ALLOW` für `<name>.<lang>.html`, `pickLang`, `Vary`, Clean-URLs mit Sprachsuffix | `serve.test.mjs` |
| `src/i18n/de.js`, `en.js` | Schlüssel Daten/Import/Löschen/Footer/Erinnerung; Entfernen `placeholder.legal`, `placeholder.help` | Paritätstest `i18n.test.mjs` |
| `public/icons/icons.svg` | `upload`, `shield-check`, `file-text` | Sprite-Sicherheitstest `svg-safety.test.mjs` |
| `tools/contrast-pairs.mjs` | Paare Platzhalter, Footer, Hinweisbox, Fehlerbox, Fließtext-Link | vorhandene Paare |
| `tools/check-deps.mjs`, `package.json` | `lighthouse` (und ggf. `esbuild`) in `DEV_ALLOW`; Skripte `lighthouse`, `test:perf`, `check:placeholders` | `check-deps.test.mjs` |
| `playwright.config.js` | Projekt `perf` (seriell, Chromium), `retries: 1`, `failOnFlakyTests`, `workers: '50%'`, `testIgnore` für perf in den Hauptprojekten | vorhandene `projects`-Logik |
| `test/e2e/a11y.spec.js` | Seitenlisten (Rechtsseiten, Hilfe, Dialoge Import/Löschen) | `PUBLIC_PAGES`/`APP_PAGES` |
| `test/unit/html-rules.test.mjs` | `lang` je Dateisuffix, `announcer` nicht für statische Seiten | bestehende `each`-Regeln |
| `src/app/storage-notice.js` | Quota-Text um „Daten exportieren“ ergänzen (TODO im Dateikopf) | Kopfkommentar Phase 7 |
| `test/e2e/perf-filter.spec.js` | migrieren nach `perf-inp.spec.js` (Bulk-Seeding, `interactionId`, hart) | bestehende Probe |
| `.planning/MORNING-CHECKS.md` | Platzhalter, Rechtsprüfung, NVDA/VoiceOver, Safari-Round-Trip, Cross-Browser | bestehende Abschnitte |

## Entfernt

`imprint.html`, `privacy.html`, `help.html` (ersetzt durch die Sprachfassungen); Schlüssel `placeholder.legal`, `placeholder.help`, `page.imprint.title`, `page.privacy.title`, `page.help.title` (statische Titel).
