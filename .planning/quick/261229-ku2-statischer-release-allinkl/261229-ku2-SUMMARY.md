---
phase: quick-261229-ku2
plan: 01
subsystem: release, legal
tags: [apache, htaccess, csp, dsgvo, release]
requires: [tools/csp.mjs, tools/check-placeholders.mjs, scripts/serve.mjs]
provides: [npm run release, release/.htaccess, docs/deploy-allinkl.md]
key-files:
  created: [scripts/build-release.mjs, scripts/htaccess.template, test/unit/release.test.mjs, docs/deploy-allinkl.md]
  modified: [imprint.de.html, imprint.en.html, privacy.de.html, privacy.en.html, accessibility.de.html, accessibility.en.html, scripts/serve.mjs, tools/check-deps.mjs, package.json, .gitignore, eslint.config.js, docs/hosting-headers.md, .planning/MORNING-CHECKS.md, test/unit/legal-pages.test.mjs, test/unit/html-rules.test.mjs, test/unit/check-deps.test.mjs]
requirements-completed: [QUICK-261229-KU2]
completed: 2026-12-29
---

# Quick 261229-ku2: Statischer Release für All-Inkl

`npm run release` baut aus den ungebündelten Quellen den Ordner `release/` samt `.htaccess` (CSP aus `tools/csp.mjs`, Sicherheits-Header, Clean-URLs, sofortige 404 für `/api/`). Die Rechtstexte DE/EN sind ausgefüllt.

## Commits

| Hash | Inhalt |
|---|---|
| 83be9e3 | Rechtstexte, Legal-Test |
| f06ae88 | TDD RED: Release-Test |
| 8eb021b | Release-Skript und `.htaccess` |
| 9281451 | Anker-Link-Ausnahme in check-deps und html-rules |
| e6a450a | Deploy-Doku, Morgen-Checks |

## Release

163 Dateien, 933,7 kB (unkomprimiert, CRLF-Checkout).

## Tests

- `npm run test:fast`: Lint ok, Kontrast 734 Prüfungen AA, check-deps ok, Unit 718/718, Server 406/406.
- Statische E2E (Edge): alle 593 Tests gelaufen, in Teilstücken mit 1 Worker. `a11y` 225/225, `legal` + `network` 23/23, übrige Specs 344 beim ersten Versuch grün, 1 flaky (`dnd.spec.js:168` Touch Long-Press, beim Retry grün). Die Datei lief danach einzeln 10/10 grün. DnD-Code wurde nicht geändert.
- Der erste E2E-Gesamtlauf (2 Worker, Hintergrund) wurde nach 68 grünen Tests von Claude Code wegen knappen Arbeitsspeichers abgebrochen.
- `perf`-Projekt nicht ausgeführt (nicht Teil der Vorgabe).
- Zusätzlich: `release/` in einem Apache-2.4.72-Container (Docker, selbstsigniertes Zertifikat) geprüft. HTTPS-Redirect, Header, `/api/*` 404, Clean-URLs, Sprachaushandlung, MIME-Typen, Caching und gzip verhalten sich wie vorgesehen. Browser-Test als Gast: 12 Karten vor und nach Reload, keine Fremdanfragen, keine CSP-Fehler, nur die erwartete 404 von `/api/auth/config`. Container und Image wurden wieder entfernt.

## Abweichungen vom Plan

**1. [Rule 3] Externe Anker-Links waren durch bestehende Regeln verboten**
- `tools/check-deps.mjs` und `test/unit/html-rules.test.mjs` lehnten jede `https://`-URL im HTML ab, der Plan verlangt aber Links im Text.
- Ausnahme nur für `<a href="…">` auf genau drei Adressen (Impressum-Verweis, LfDI BW, Schlichtungsstelle), mit Gegenprobe im Test. `src`, `<link href>` und andere Adressen bleiben verboten. Commit 9281451.

**2. Kleine Verschärfungen im Release-Skript**
- `outDir` ist im Projekt nur als `release*` erlaubt (der Plan ließ jeden Ordner im Projekt zu, `--out src` hätte Quellen gelöscht).
- Inline-Skript-Hashes werden über LF-normalisierten Inhalt gebildet, so wie der Browser hasht.
- Die Referenzprüfung deckt zusätzlich CSS `@import`/`url()` ab.

**3. Commits:** je Task einzeln (TDD mit eigenem Test-Commit) statt eines Sammel-Commits, gemäß Auftrag.

## Entscheidungen des Planers

- Barrierefreiheitserklärung im Scope (sonst greift das Platzhalter-Gate).
- Ungebündelte Quellen statt `dist/`.
- Sprachaushandlung in Apache als Näherung ohne q-Werte.
- Keine eigene 404-Seite, kein `ErrorDocument`.

## Offene Punkte

In `.planning/MORNING-CHECKS.md` unter `quick-261229-ku2`: juristische Prüfung (inkl. ob das Impressum auf enver-shala.de die Subdomain abdeckt), Log-Speicherdauer und AV-Vertrag bei All-Inkl, Schlichtungsstelle BGG (Anwendbarkeit, URL), Live-Prüfung der Header nach dem Upload, Bestätigung der gelockerten Testregel.

## Self-Check: PASSED

Die neuen Dateien sind vorhanden und committet, alle fünf Commits liegen auf `worktree-agent-aff30672b527e59f6`. `release/` ist ignoriert und nicht committet. Nichts gepusht, STATE.md und ROADMAP.md unverändert.
