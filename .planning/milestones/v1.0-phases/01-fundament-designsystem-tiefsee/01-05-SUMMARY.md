---
phase: 01-fundament-designsystem-tiefsee
plan: 05
subsystem: infra
tags: [csp, dev-server, playwright, icons, manifest]
requires: [01-01, 01-03]
provides:
  - tools/csp.mjs als Single Source der Policy (CSP, CSP_META, DIRECTIVES)
  - scripts/serve.mjs (createAppServer) mit Allowlist, Sicherheits-Headern, sauberen URLs
  - Playwright-Config (Edge, Port 4173) mit Helfern collectNetwork/gotoClean
  - index.html-Stub, favicon.ico, PNG-Icons, manifest.webmanifest
affects: [01-06, 01-07, 01-08, 01-09, 01-10]
tech-stack:
  added: []
  patterns: [Allowlist gegen normalisierten Pfad, CSP aus einer Quelle, Icons per Headless-Edge]
key-files:
  created: [tools/csp.mjs, scripts/serve.mjs, scripts/build-icons.mjs, playwright.config.js, test/e2e/helpers.js, test/e2e/smoke.spec.js, test/unit/serve.test.mjs, test/unit/csp.test.mjs, index.html, favicon.ico, manifest.webmanifest, public/icons/icon-192.png, public/icons/icon-512.png, public/icons/icon-maskable-512.png, public/icons/apple-touch-icon.png]
  modified: []
key-decisions:
  - "Saubere URLs ohne .html: Server loest /<name> auf <name>.html auf, /<name>.html antwortet 301 auf /<name>"
  - "Allowlist wird gegen den normalisierten Pfad geprueft, nicht gegen den rohen"
requirements-completed: [FND-05, FND-02]
duration: 25min
completed: 2026-12-22
---

# Phase 1 Plan 05: Auslieferungs- und Testinfrastruktur Summary

CSP aus einer Quelle (Header und Meta), Zero-Dep-Dev-Server mit Allowlist und sauberen URLs, Playwright-Setup auf Port 4173 sowie generierte App-Icons und Manifest.

## Tasks

1. CSP und Dev-Server mit Unit-Tests: a5a32b3
2. Saubere URLs (Nutzervorgabe): 4182da3
3. Playwright-Config, Helfer, index.html, CSP-Meta-Test: f5ec1c5
4. Icons, favicon.ico, Manifest: 72d110c

## Deviations from Plan

**1. [Rule 1 - Bug] Allowlist-Umgehung per Traversal**
- **Found during:** Task 1 (Unit-Test `/public/..%2fpackage.json` lieferte 200)
- **Issue:** Allowlist wurde vor der Normalisierung geprueft, `/public/../package.json` passierte.
- **Fix:** Allowlist gegen den normalisierten, relativen Pfad pruefen.
- **Commit:** a5a32b3

**2. [Nutzervorgabe vom Koordinator] Oeffentliche URLs ohne .html**
- Extensionslose Pfade loesen auf `<name>.html` im Root auf (nur Allowlist), `/` liefert index.html, `/<name>.html` und `/index.html` antworten mit 301 (Query bleibt erhalten). Dateien bleiben `<name>.html`; spaeteres Hosting per `try_files $uri $uri.html`. Unit-Tests fuer Aufloesung (temporaeres Root) und Redirect, Smoke-Test prueft `/index.html` -> `/`.
- **Commit:** 4182da3

**3. [Hinweis] Reihenfolge**
- index.html entstand schon in Task 1, damit der `/`-Test laeuft; eingecheckt in Task 3 (Commit f5ec1c5).

## Known Stubs

index.html ist bewusst ein Stub (Ausbau in 01-08), ohne Stylesheet und main.js.

## Issues Encountered

None weiter. `npm run test:fast` gruen (68 Tests), Smoke-Test gruen.

## Self-Check: PASSED
