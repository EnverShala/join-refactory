---
phase: 10-authentifizierung-und-querschnitt-schutz
plan: 12
subsystem: auth
tags: [auth, session-marker, server-mode, probe, gap-closure]
requires:
  - phase: 10-authentifizierung-und-querschnitt-schutz
    provides: AUTH_CODES.NETWORK (10-10), Text auth.error.network
provides:
  - Sitzungsmarker mit optionalem mode 'server'
  - Probe mit transient-Flag (Netzwerkfehler, Timeout, 5xx)
  - Kein stiller Rückfall auf lokal bei Server-Marker
affects: [10-13, phase-11]
tech-stack:
  added: []
  patterns: [Marker als Hinweis auf den Betriebsmodus, ungelesene fetch-Antworten verwerfen]
key-files:
  created: []
  modified:
    - src/app/auth/session.js
    - src/app/auth/server-mode.js
    - src/app/auth/http-gateway.js
    - src/app/boot-page.js
    - test/unit/auth-session.test.mjs
    - test/unit/http-gateway.test.mjs
    - test/unit/budget.test.mjs
key-decisions:
  - "Server-Marker und vorübergehender Probe-Fehler: AuthError NETWORK statt Rückfall auf lokal"
  - "Geschützte Seiten proben nur bei mode 'server'; alte Server-Marker ohne mode führen einmalig zur Neuanmeldung"
requirements-completed: [AUTH-08]
duration: ca. 45min
completed: 2026-12-26
---

# Phase 10 Plan 12: Servermodus im Sitzungsmarker Summary

**Server-Nutzer bleiben bei Timeout, Netzwerkfehler oder 5xx der Modus-Probe angemeldet und sehen "Server nicht erreichbar"; lokale Nutzer und Gäste erzeugen auf geschützten Seiten keine Probe-Anfragen mehr.**

## Performance

- **Dauer:** ca. 45 min, überwiegend E2E-Läufe
- **Tasks:** 2 von 2
- **Geänderte Dateien:** 7

## Accomplishments

- Server-Login und -Signup schreiben `{ accountId, mode: 'server' }`; andere `mode`-Werte werden verworfen (T-10-12-04).
- `detectServerMode` meldet `transient: true` bei Netzwerkfehler, Timeout und 5xx; 404 und Nicht-JSON gelten weiter als statischer Betrieb.
- Bei Server-Marker und vorübergehendem Fehler bleibt der Marker erhalten, die Seite zeigt `auth.error.network` mit `role="alert"` (WR-04).
- Die Probe läuft mit Marker nur noch bei `mode === 'server'` (IN-06).

## Task Commits

1. **Task 1 (RED):** `1cb58da` (test)
2. **Task 1 (GREEN):** `370fa43` (feat)
3. **Task 2:** `e2180a2` (fix)
4. **Abweichung (offener Probe-Request):** `62e3167` (fix)

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Probe-Request blieb bei 404 offen**

- **Gefunden bei:** Task 2, E2E-Lauf (30 Fehlschläge, fast alle `waitForLoadState('networkidle')`)
- **Problem:** `probe()` (aus Plan 10-04) kehrte bei Nicht-ok oder Nicht-JSON zurück, ohne den Antwortkörper zu lesen. Der Request auf `/api/auth/config` blieb offen. Mit dem Quellstand der Basis `c6860ea` scheiterten die vier stichprobenartig geprüften Tests genauso.
- **Fix:** `res.body?.cancel()` vor der Rückkehr, dazu ein Unit-Test.
- **Dateien:** `src/app/auth/server-mode.js`, `test/unit/http-gateway.test.mjs`
- **Commit:** `62e3167`

**Gesamt:** 1 automatisch behoben, keine Ausweitung des Umfangs.

## Budget

Nach der Regel im Plan (nächstes volles KB über dem Messwert):

| Seite | Messwert (gzip, JS) | alt | neu |
|-------|---------------------|-----|-----|
| board.html | 107547 B | 105 KB | 106 KB |
| dashboard.html | 52325 B | 51 KB | 52 KB |
| settings.html | 53410 B | 52 KB | 53 KB |

Gemessen mit CRLF-Zeilenenden (`core.autocrlf=true`).

## Verification

- `npm run test:unit`: 540 von 540 grün.
- `npm run lint`: grün.
- Temporärer Browsertest (danach entfernt): bei 503 und Netzwerkabbruch Meldung und erhaltener Marker; bei 404 Weiterleitung auf `/login`; Gast und lokaler Marker lösen keine Probe aus.
- `auth.spec.js` allein: 14 von 14 grün.
- **`npm run test:e2e` ist nicht grün:** 554 bestanden, 4 fehlgeschlagen, 6 flaky. Das Abnahmekriterium aus Task 2 ist damit nur teilweise erfüllt.
- Die Server-E2E-Tests (`playwright.server.config.js`, benötigen die Datenbank) wurden nicht ausgeführt.

## Issues Encountered

Die verbleibenden Fehlschläge stehen in `deferred-items.md`:

- `layout.spec.js:176` (zwei Viewports): `signup.html` enthält zwei `.auth-card`-Elemente, der Test erwartet eines.
- `network.spec.js:71` und `:90`: Der Browser protokolliert die 404 der Probe auf `/login` und `/signup` als Konsolenfehler. Plan 10-12 sieht die Probe dort weiterhin vor.

## Offen

- Vor Phase 10 angelegte Server-Marker ohne `mode` werden wie lokale behandelt und müssen sich einmal neu anmelden.

## Known Stubs

Keine.

## Self-Check: PASSED

Alle sieben Dateien und die Commits `1cb58da`, `370fa43`, `e2180a2`, `62e3167` sind vorhanden.
